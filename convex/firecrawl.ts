"use node";

import { v } from "convex/values";
import { Firecrawl } from "firecrawl";

import { internalAction } from "./_generated/server";
import { parseStoredSourceFile } from "./firecrawl_parse";

export const parseSourceFile = internalAction({
  args: {
    contentType: v.optional(v.string()),
    fileName: v.string(),
    storageId: v.id("_storage"),
  },
  handler: async (ctx, args) =>
    await parseStoredSourceFile(args, {
      apiKey: process.env.FIRECRAWL_API_KEY,
      createParser: (apiKey) => new Firecrawl({ apiKey }),
      getStoredBlob: async (storageId) => await ctx.storage.get(storageId),
    }),
});
