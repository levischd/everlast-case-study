import { v } from "convex/values";

import { mutation } from "./_generated/server";
import { createQueuedFileSource, requireUserId } from "./source_lifecycle";

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireUserId(ctx);

    return await ctx.storage.generateUploadUrl();
  },
});

export const createFileSource = mutation({
  args: {
    fileName: v.string(),
    notebookId: v.id("notebooks"),
    storageId: v.id("_storage"),
    title: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const sourceId = await createQueuedFileSource(ctx, {
      fileName: args.fileName,
      notebookId: args.notebookId,
      storageId: args.storageId,
      title: args.title,
    });

    return { sourceId };
  },
});
