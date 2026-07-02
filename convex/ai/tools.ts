import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";

import { internal } from "../_generated/api";
import { action, query } from "../_generated/server";
import {
  fetchAdjacentChunksHandler,
  fetchChunkRangeHandler,
  listReadySourcesHandler,
  requireNotebookSourceScopeHandler,
} from "../retrieval";
import { retrieveGroundingChunks } from "./retrieval";

export const searchSources = action({
  args: {
    limit: v.optional(v.number()),
    notebookId: v.id("notebooks"),
    queryText: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);

    if (userId === null) {
      throw new Error("Unauthorized");
    }

    await ctx.runQuery(internal.retrieval.requireNotebookSourceScope, {
      notebookId: args.notebookId,
      userId,
    });

    const chunks = await retrieveGroundingChunks(ctx, {
      limit: args.limit,
      notebookId: args.notebookId,
      queryText: args.queryText,
      userId,
    });

    return { chunks };
  },
});

export const getAdjacentChunks = query({
  args: {
    after: v.optional(v.number()),
    before: v.optional(v.number()),
    chunkId: v.id("source_chunks"),
    notebookId: v.id("notebooks"),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);

    if (userId === null) {
      throw new Error("Unauthorized");
    }

    const chunks = await fetchAdjacentChunksHandler(ctx, {
      after: args.after,
      before: args.before,
      chunkId: args.chunkId,
      notebookId: args.notebookId,
      userId,
    });

    return { chunks };
  },
});

export const getChunkRange = query({
  args: {
    endIndex: v.number(),
    notebookId: v.id("notebooks"),
    sourceId: v.id("sources"),
    startIndex: v.number(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);

    if (userId === null) {
      throw new Error("Unauthorized");
    }

    const chunks = await fetchChunkRangeHandler(ctx, {
      endIndex: args.endIndex,
      notebookId: args.notebookId,
      sourceId: args.sourceId,
      startIndex: args.startIndex,
      userId,
    });

    return { chunks };
  },
});

export const listNotebookSources = query({
  args: {
    notebookId: v.id("notebooks"),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);

    if (userId === null) {
      throw new Error("Unauthorized");
    }

    await requireNotebookSourceScopeHandler(ctx, {
      notebookId: args.notebookId,
      userId,
    });

    const sources = await listReadySourcesHandler(ctx, {
      notebookId: args.notebookId,
      userId,
    });

    return { sources };
  },
});
