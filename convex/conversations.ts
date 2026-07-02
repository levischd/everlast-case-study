import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { internalQuery, mutation, query } from "./_generated/server";

const messageStatus = v.union(
  v.literal("submitted"),
  v.literal("streaming"),
  v.literal("complete"),
  v.literal("failed"),
  v.literal("cancelled")
);

const citationMetadata = v.object({
  chunkId: v.id("source_chunks"),
  label: v.string(),
  quotePreview: v.string(),
  sourceId: v.id("sources"),
});

const messageMetadata = v.object({
  citations: v.optional(v.array(citationMetadata)),
  model: v.optional(v.string()),
  notebookId: v.id("notebooks"),
  retrieval: v.optional(
    v.object({
      chunkIds: v.array(v.id("source_chunks")),
      scores: v.optional(v.record(v.string(), v.number())),
    })
  ),
  selectedSourceIds: v.optional(v.array(v.id("sources"))),
  status: v.optional(messageStatus),
  threadId: v.optional(v.id("chat_threads")),
  totalTokens: v.optional(v.number()),
});

const persistedChatMessage = v.object({
  id: v.string(),
  metadata: v.optional(messageMetadata),
  parts: v.array(v.any()),
  role: v.union(v.literal("assistant"), v.literal("system"), v.literal("user")),
});

type ReadCtx = QueryCtx | MutationCtx;
type ChatMessage = Doc<"chat_threads">["messages"][number];

async function requireUserId(ctx: ReadCtx): Promise<Id<"users">> {
  const userId = await getAuthUserId(ctx);

  if (userId === null) {
    throw new Error("Unauthorized");
  }

  return userId;
}

async function requireNotebookOwner(
  ctx: ReadCtx,
  notebookId: Id<"notebooks">
): Promise<Doc<"notebooks">> {
  const userId = await requireUserId(ctx);
  const notebook = await ctx.db.get(notebookId);

  if (
    notebook === null ||
    notebook.ownerId !== userId ||
    notebook.status === "deleted"
  ) {
    throw new Error("Notebook not found");
  }

  return notebook;
}

async function requireThreadOwner(
  ctx: ReadCtx,
  threadId: Id<"chat_threads">
): Promise<Doc<"chat_threads">> {
  const userId = await requireUserId(ctx);
  const thread = await ctx.db.get(threadId);

  if (thread === null || thread.ownerId !== userId) {
    throw new Error("Thread not found");
  }

  const notebook = await ctx.db.get(thread.notebookId);

  if (
    notebook === null ||
    notebook.ownerId !== userId ||
    notebook.status === "deleted"
  ) {
    throw new Error("Thread not found");
  }

  return thread;
}

export const list = query({
  args: {
    notebookId: v.id("notebooks"),
  },
  handler: async (ctx, args) => {
    await requireNotebookOwner(ctx, args.notebookId);

    const threads = await ctx.db
      .query("chat_threads")
      .withIndex("by_notebook_updatedAt", (q) =>
        q.eq("notebookId", args.notebookId)
      )
      .order("desc")
      .take(100);

    return threads.map((thread) => ({
      _creationTime: thread._creationTime,
      _id: thread._id,
      createdAt: thread.createdAt,
      notebookId: thread.notebookId,
      title: thread.title,
      updatedAt: thread.updatedAt,
    }));
  },
});

export const get = query({
  args: {
    threadId: v.id("chat_threads"),
  },
  handler: async (ctx, args) => await requireThreadOwner(ctx, args.threadId),
});

export const create = mutation({
  args: {
    notebookId: v.id("notebooks"),
    title: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const notebook = await requireNotebookOwner(ctx, args.notebookId);
    const now = Date.now();
    const threadId = await ctx.db.insert("chat_threads", {
      createdAt: now,
      messages: [],
      notebookId: notebook._id,
      ownerId: notebook.ownerId,
      title: args.title?.trim() || "New chat",
      updatedAt: now,
    });

    await ctx.db.patch(notebook._id, { updatedAt: now });

    return { threadId };
  },
});

export const updateTitle = mutation({
  args: {
    threadId: v.id("chat_threads"),
    title: v.string(),
  },
  handler: async (ctx, args) => {
    const thread = await requireThreadOwner(ctx, args.threadId);
    const now = Date.now();

    await ctx.db.patch(thread._id, {
      title: args.title.trim() || "New chat",
      updatedAt: now,
    });

    await ctx.db.patch(thread.notebookId, { updatedAt: now });

    return { threadId: thread._id };
  },
});

export const saveMessages = mutation({
  args: {
    messages: v.array(persistedChatMessage),
    threadId: v.id("chat_threads"),
    title: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const thread = await requireThreadOwner(ctx, args.threadId);
    const now = Date.now();

    const needsTitle =
      thread.title === undefined || thread.title === "New chat";
    let autoTitle: string | undefined;

    if (needsTitle) {
      const firstUserMessage = (args.messages as ChatMessage[]).find(
        (m) => m.role === "user"
      );
      const extracted = firstUserMessage
        ? firstUserMessage.parts
            .filter(
              (p: unknown): p is { text: string; type: string } =>
                p !== null && typeof p === "object" && "type" in (p as object)
            )
            .filter((p) => p.type === "text" && typeof p.text === "string")
            .map((p) => p.text)
            .join("\n")
            .replaceAll(/\s+/gu, " ")
            .trim()
        : undefined;

      if (extracted) {
        autoTitle =
          extracted.length <= 72
            ? extracted
            : `${extracted.slice(0, 72).trim()}...`;
      } else {
        autoTitle = args.title?.trim() || "New chat";
      }
    }

    await ctx.db.patch(thread._id, {
      messages: args.messages,
      title: needsTitle ? autoTitle : thread.title,
      updatedAt: now,
    });
    await ctx.db.patch(thread.notebookId, { updatedAt: now });

    const existingCitations = await ctx.db
      .query("citations")
      .withIndex("by_thread", (q) => q.eq("threadId", thread._id))
      .collect();

    await Promise.all(
      existingCitations.map((citation) => ctx.db.delete(citation._id))
    );

    const citationWrites = args.messages.flatMap((message) =>
      (message.metadata?.citations ?? []).map((citation) =>
        ctx.db.insert("citations", {
          chunkId: citation.chunkId,
          createdAt: now,
          label: citation.label,
          messageId: message.id,
          quotePreview: citation.quotePreview,
          sourceId: citation.sourceId,
          threadId: thread._id,
        })
      )
    );

    await Promise.all(citationWrites);

    return { threadId: thread._id };
  },
});

export const getForAction = internalQuery({
  args: {
    threadId: v.id("chat_threads"),
    userId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const thread = await ctx.db.get(args.threadId);

    if (thread === null || thread.ownerId !== args.userId) {
      throw new Error("Thread not found");
    }

    const notebook = await ctx.db.get(thread.notebookId);

    if (
      notebook === null ||
      notebook.ownerId !== args.userId ||
      notebook.status === "deleted"
    ) {
      throw new Error("Thread not found");
    }

    return thread;
  },
});

export const remove = mutation({
  args: {
    threadId: v.id("chat_threads"),
  },
  handler: async (ctx, args) => {
    const thread = await requireThreadOwner(ctx, args.threadId);
    const now = Date.now();
    const citations = await ctx.db
      .query("citations")
      .withIndex("by_thread", (q) => q.eq("threadId", thread._id))
      .collect();

    await Promise.all(citations.map((citation) => ctx.db.delete(citation._id)));
    await ctx.db.delete(thread._id);
    await ctx.db.patch(thread.notebookId, { updatedAt: now });

    return { threadId: thread._id };
  },
});
