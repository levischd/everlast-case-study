import { getAuthUserId } from "@convex-dev/auth/server";

import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import {
  cleanSourceTitle,
  MAX_PASTED_TEXT_CHARS,
  MAX_SOURCES_PER_NOTEBOOK,
  validateFileSource,
} from "./source_policy";

type ReadCtx = QueryCtx | MutationCtx;

export async function requireUserId(ctx: ReadCtx): Promise<Id<"users">> {
  const userId = await getAuthUserId(ctx);

  if (userId === null) {
    throw new Error("Unauthorized");
  }

  return userId;
}

export async function requireNotebookOwner(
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

export async function requireSourceOwner(
  ctx: ReadCtx,
  sourceId: Id<"sources">
): Promise<Doc<"sources">> {
  const userId = await requireUserId(ctx);
  const source = await ctx.db.get(sourceId);

  if (source === null || source.ownerId !== userId) {
    throw new Error("Source not found");
  }

  const notebook = await ctx.db.get(source.notebookId);

  if (
    notebook === null ||
    notebook.ownerId !== userId ||
    notebook.status === "deleted"
  ) {
    throw new Error("Source not found");
  }

  return source;
}

async function ensureNotebookSourceCapacity(
  ctx: MutationCtx,
  notebookId: Id<"notebooks">
): Promise<void> {
  const existingSources = await ctx.db
    .query("sources")
    .withIndex("by_notebook", (q) => q.eq("notebookId", notebookId))
    .take(MAX_SOURCES_PER_NOTEBOOK + 1);

  if (existingSources.length >= MAX_SOURCES_PER_NOTEBOOK) {
    throw new Error("This notebook already has the maximum number of sources.");
  }
}

async function queueSourceProcessing(
  ctx: MutationCtx,
  args: {
    notebookId: Id<"notebooks">;
    now: number;
    sourceId: Id<"sources">;
  }
): Promise<void> {
  await ctx.db.patch(args.notebookId, { updatedAt: args.now });
  await ctx.scheduler.runAfter(0, internal.ingestion.processSource, {
    sourceId: args.sourceId,
  });
}

export async function createQueuedFileSource(
  ctx: MutationCtx,
  args: {
    fileName: string;
    notebookId: Id<"notebooks">;
    storageId: Id<"_storage">;
    title?: string;
  }
): Promise<Id<"sources">> {
  const notebook = await requireNotebookOwner(ctx, args.notebookId);

  await ensureNotebookSourceCapacity(ctx, notebook._id);

  const metadata = await ctx.db.system.get("_storage", args.storageId);

  if (metadata === null) {
    throw new Error("Uploaded file not found.");
  }

  const validation = validateFileSource({
    contentType: metadata.contentType,
    fileName: args.fileName,
    size: metadata.size,
  });

  if (!validation.ok) {
    throw new Error(validation.message);
  }

  const now = Date.now();
  const sourceId = await ctx.db.insert("sources", {
    contentType: metadata.contentType,
    createdAt: now,
    fileName: args.fileName,
    fileSizeBytes: metadata.size,
    notebookId: notebook._id,
    ownerId: notebook.ownerId,
    sourceType: validation.sourceType,
    status: "queued",
    storageId: args.storageId,
    title: cleanSourceTitle(args.title, args.fileName),
    updatedAt: now,
  });

  await queueSourceProcessing(ctx, {
    notebookId: notebook._id,
    now,
    sourceId,
  });

  return sourceId;
}

export async function createQueuedPastedTextSource(
  ctx: MutationCtx,
  args: {
    notebookId: Id<"notebooks">;
    text: string;
    title?: string;
  }
): Promise<Id<"sources">> {
  const notebook = await requireNotebookOwner(ctx, args.notebookId);
  const text = args.text.trim();

  if (text.length === 0) {
    throw new Error("Pasted text is empty.");
  }

  if (text.length > MAX_PASTED_TEXT_CHARS) {
    throw new Error("Pasted text is longer than the 100,000 character limit.");
  }

  await ensureNotebookSourceCapacity(ctx, notebook._id);

  const now = Date.now();
  const sourceId = await ctx.db.insert("sources", {
    createdAt: now,
    notebookId: notebook._id,
    ownerId: notebook.ownerId,
    rawText: text,
    sourceType: "pasted_text",
    status: "queued",
    title: cleanSourceTitle(args.title),
    updatedAt: now,
  });

  await queueSourceProcessing(ctx, {
    notebookId: notebook._id,
    now,
    sourceId,
  });

  return sourceId;
}

export async function retrySourceProcessing(
  ctx: MutationCtx,
  sourceId: Id<"sources">
): Promise<Id<"sources">> {
  const source = await requireSourceOwner(ctx, sourceId);

  if (source.status !== "failed") {
    throw new Error("Only failed sources can be retried.");
  }

  const now = Date.now();

  await ctx.db.patch(source._id, {
    errorCode: undefined,
    errorMessage: undefined,
    status: "queued",
    updatedAt: now,
  });
  await queueSourceProcessing(ctx, {
    notebookId: source.notebookId,
    now,
    sourceId: source._id,
  });

  return source._id;
}
