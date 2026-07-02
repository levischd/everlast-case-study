import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";

import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { internalMutation, mutation, query } from "./_generated/server";

type ReadCtx = QueryCtx | MutationCtx;

const notebookStatus = v.union(v.literal("active"), v.literal("archived"));

const CASCADE_DELETE_BATCH_SIZE = 100;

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

export const list = query({
  args: {
    q: v.optional(v.string()),
    status: v.optional(notebookStatus),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const status = args.status ?? "active";
    const search = args.q?.trim().toLowerCase();
    const notebooks = await ctx.db
      .query("notebooks")
      .withIndex("by_owner_status_updatedAt", (q) =>
        q.eq("ownerId", userId).eq("status", status)
      )
      .order("desc")
      .take(100);

    const filteredNotebooks =
      search && search.length > 0
        ? notebooks.filter((notebook) => {
            const title = notebook.title.toLowerCase();
            const description = notebook.description?.toLowerCase() ?? "";

            return title.includes(search) || description.includes(search);
          })
        : notebooks;

    return await Promise.all(
      filteredNotebooks.map(async (notebook) => {
        const [sources, notes, threads] = await Promise.all([
          ctx.db
            .query("sources")
            .withIndex("by_notebook", (q) => q.eq("notebookId", notebook._id))
            .collect(),
          ctx.db
            .query("notes")
            .withIndex("by_notebook_updatedAt", (q) =>
              q.eq("notebookId", notebook._id)
            )
            .collect(),
          ctx.db
            .query("chat_threads")
            .withIndex("by_notebook_updatedAt", (q) =>
              q.eq("notebookId", notebook._id)
            )
            .collect(),
        ]);

        return {
          ...notebook,
          noteCount: notes.length,
          sourceCount: sources.length,
          threadCount: threads.length,
        };
      })
    );
  },
});

export const get = query({
  args: {
    notebookId: v.id("notebooks"),
  },
  handler: async (ctx, args) => {
    const notebook = await requireNotebookOwner(ctx, args.notebookId);
    const [sources, notes, threads] = await Promise.all([
      ctx.db
        .query("sources")
        .withIndex("by_notebook", (q) => q.eq("notebookId", notebook._id))
        .collect(),
      ctx.db
        .query("notes")
        .withIndex("by_notebook_updatedAt", (q) =>
          q.eq("notebookId", notebook._id)
        )
        .collect(),
      ctx.db
        .query("chat_threads")
        .withIndex("by_notebook_updatedAt", (q) =>
          q.eq("notebookId", notebook._id)
        )
        .collect(),
    ]);

    return {
      ...notebook,
      noteCount: notes.length,
      sourceCount: sources.length,
      threadCount: threads.length,
    };
  },
});

export const create = mutation({
  args: {
    description: v.optional(v.string()),
    title: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const now = Date.now();
    const description =
      args.description === undefined
        ? undefined
        : args.description.trim() || undefined;
    const title = args.title?.trim() || "Untitled notebook";
    const notebookId = await ctx.db.insert("notebooks", {
      ...(description ? { description } : {}),
      createdAt: now,
      ownerId: userId,
      status: "active",
      title,
      updatedAt: now,
    });

    return { notebookId };
  },
});

export const update = mutation({
  args: {
    description: v.optional(v.string()),
    notebookId: v.id("notebooks"),
    status: v.optional(notebookStatus),
    title: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireNotebookOwner(ctx, args.notebookId);

    const patch: Partial<Doc<"notebooks">> = {
      updatedAt: Date.now(),
    };

    if (args.title !== undefined) {
      patch.title = args.title.trim() || "Untitled notebook";
    }

    if (args.description !== undefined) {
      patch.description =
        args.description.trim().length > 0
          ? args.description.trim()
          : undefined;
    }

    if (args.status !== undefined) {
      patch.status = args.status;
    }

    await ctx.db.patch(args.notebookId, patch);

    return { notebookId: args.notebookId };
  },
});

export const softDelete = mutation({
  args: {
    notebookId: v.id("notebooks"),
  },
  handler: async (ctx, args) => {
    await requireNotebookOwner(ctx, args.notebookId);

    await ctx.db.patch(args.notebookId, {
      status: "deleted",
      updatedAt: Date.now(),
    });

    return { notebookId: args.notebookId };
  },
});

export const remove = mutation({
  args: {
    notebookId: v.id("notebooks"),
  },
  handler: async (ctx, args) => {
    await requireNotebookOwner(ctx, args.notebookId);

    await ctx.db.patch(args.notebookId, {
      status: "deleted",
      updatedAt: Date.now(),
    });
    await ctx.scheduler.runAfter(0, internal.notebooks.cascadeDeleteNotebook, {
      notebookId: args.notebookId,
    });

    return { notebookId: args.notebookId };
  },
});

export const cascadeDeleteNotebook = internalMutation({
  args: {
    notebookId: v.id("notebooks"),
  },
  handler: async (ctx, args) => {
    const notebook = await ctx.db.get(args.notebookId);

    if (notebook === null) {
      return { done: true };
    }

    const chunks = await ctx.db
      .query("source_chunks")
      .withIndex("by_notebook", (q) => q.eq("notebookId", args.notebookId))
      .take(CASCADE_DELETE_BATCH_SIZE);

    if (chunks.length > 0) {
      await Promise.all(chunks.map((chunk) => ctx.db.delete(chunk._id)));
      await ctx.scheduler.runAfter(
        0,
        internal.notebooks.cascadeDeleteNotebook,
        {
          notebookId: args.notebookId,
        }
      );

      return { done: false };
    }

    const sources = await ctx.db
      .query("sources")
      .withIndex("by_notebook", (q) => q.eq("notebookId", args.notebookId))
      .take(CASCADE_DELETE_BATCH_SIZE);

    if (sources.length > 0) {
      await Promise.all(
        sources.map(async (source) => {
          const citations = await ctx.db
            .query("citations")
            .withIndex("by_source", (q) => q.eq("sourceId", source._id))
            .collect();

          await Promise.all(
            citations.map((citation) => ctx.db.delete(citation._id))
          );

          if (source.storageId !== undefined) {
            await ctx.storage.delete(source.storageId);
          }

          await ctx.db.delete(source._id);
        })
      );

      await ctx.scheduler.runAfter(
        0,
        internal.notebooks.cascadeDeleteNotebook,
        {
          notebookId: args.notebookId,
        }
      );

      return { done: false };
    }

    const threads = await ctx.db
      .query("chat_threads")
      .withIndex("by_notebook_updatedAt", (q) =>
        q.eq("notebookId", args.notebookId)
      )
      .take(CASCADE_DELETE_BATCH_SIZE);

    if (threads.length > 0) {
      await Promise.all(
        threads.map(async (thread) => {
          const citations = await ctx.db
            .query("citations")
            .withIndex("by_thread", (q) => q.eq("threadId", thread._id))
            .collect();

          await Promise.all(
            citations.map((citation) => ctx.db.delete(citation._id))
          );
          await ctx.db.delete(thread._id);
        })
      );

      await ctx.scheduler.runAfter(
        0,
        internal.notebooks.cascadeDeleteNotebook,
        {
          notebookId: args.notebookId,
        }
      );

      return { done: false };
    }

    const notes = await ctx.db
      .query("notes")
      .withIndex("by_notebook_updatedAt", (q) =>
        q.eq("notebookId", args.notebookId)
      )
      .take(CASCADE_DELETE_BATCH_SIZE);

    if (notes.length > 0) {
      await Promise.all(notes.map((note) => ctx.db.delete(note._id)));
      await ctx.scheduler.runAfter(
        0,
        internal.notebooks.cascadeDeleteNotebook,
        {
          notebookId: args.notebookId,
        }
      );

      return { done: false };
    }

    const artifacts = await ctx.db
      .query("artifacts")
      .withIndex("by_notebook", (q) => q.eq("notebookId", args.notebookId))
      .take(CASCADE_DELETE_BATCH_SIZE);

    if (artifacts.length > 0) {
      await Promise.all(
        artifacts.map((artifact) => ctx.db.delete(artifact._id))
      );
      await ctx.scheduler.runAfter(
        0,
        internal.notebooks.cascadeDeleteNotebook,
        {
          notebookId: args.notebookId,
        }
      );

      return { done: false };
    }

    await ctx.db.delete(args.notebookId);

    return { done: true };
  },
});
