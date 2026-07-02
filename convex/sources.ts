import { v } from "convex/values";

import { internal } from "./_generated/api";
import { mutation, query } from "./_generated/server";
import {
  createQueuedPastedTextSource,
  requireNotebookOwner,
  requireSourceOwner,
  retrySourceProcessing,
} from "./source_lifecycle";

export const list = query({
  args: {
    notebookId: v.id("notebooks"),
  },
  handler: async (ctx, args) => {
    await requireNotebookOwner(ctx, args.notebookId);

    const sources = await ctx.db
      .query("sources")
      .withIndex("by_notebook", (q) => q.eq("notebookId", args.notebookId))
      .collect();

    return sources
      .toSorted((left, right) => right.updatedAt - left.updatedAt)
      .map((source) => ({
        _creationTime: source._creationTime,
        _id: source._id,
        contentType: source.contentType,
        createdAt: source.createdAt,
        errorCode: source.errorCode,
        errorMessage: source.errorMessage,
        extractedWordCount: source.extractedWordCount,
        fileName: source.fileName,
        fileSizeBytes: source.fileSizeBytes,
        notebookId: source.notebookId,
        sourceType: source.sourceType,
        status: source.status,
        title: source.title,
        updatedAt: source.updatedAt,
      }));
  },
});

export const get = query({
  args: {
    sourceId: v.id("sources"),
  },
  handler: async (ctx, args) => await requireSourceOwner(ctx, args.sourceId),
});

export const createPastedText = mutation({
  args: {
    notebookId: v.id("notebooks"),
    text: v.string(),
    title: v.string(),
  },
  handler: async (ctx, args) => {
    const sourceId = await createQueuedPastedTextSource(ctx, {
      notebookId: args.notebookId,
      text: args.text,
      title: args.title,
    });

    return { sourceId };
  },
});

export const retry = mutation({
  args: {
    sourceId: v.id("sources"),
  },
  handler: async (ctx, args) => {
    const sourceId = await retrySourceProcessing(ctx, args.sourceId);

    return { sourceId };
  },
});

export const remove = mutation({
  args: {
    sourceId: v.id("sources"),
  },
  handler: async (ctx, args) => {
    const source = await requireSourceOwner(ctx, args.sourceId);
    const now = Date.now();
    const citations = await ctx.db
      .query("citations")
      .withIndex("by_source", (q) => q.eq("sourceId", source._id))
      .collect();

    await Promise.all(citations.map((citation) => ctx.db.delete(citation._id)));

    if (source.storageId !== undefined) {
      await ctx.storage.delete(source.storageId);
    }

    await ctx.db.delete(source._id);
    await ctx.db.patch(source.notebookId, { updatedAt: now });
    await ctx.scheduler.runAfter(
      0,
      internal.ingestion.cascadeDeleteSourceChunks,
      {
        sourceId: source._id,
      }
    );

    return { sourceId: source._id };
  },
});
