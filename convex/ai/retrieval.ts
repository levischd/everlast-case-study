import type { OpenAIEmbeddingModelOptions } from "@ai-sdk/openai";
import { embed } from "ai";

import { internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import type { ActionCtx } from "../_generated/server";
import { clampSearchLimit, DEFAULT_SEARCH_LIMIT } from "../retrieval_core";
import { EMBEDDING_DIMENSIONS, embeddingModel } from "./models";

export interface RetrievedChunk {
  characterEnd?: number;
  characterStart?: number;
  chunkId: Id<"source_chunks">;
  chunkIndex: number;
  heading?: string;
  pageNumber?: number;
  quotePreview: string;
  score: number;
  sourceId: Id<"sources">;
  sourceTitle: string;
  text: string;
}

interface RetrieveGroundingArgs {
  limit?: number;
  notebookId: Id<"notebooks">;
  queryText: string;
  userId: Id<"users">;
}

interface ChunkMatch {
  chunkId: Id<"source_chunks">;
  score: number;
}

export async function retrieveGroundingChunks(
  ctx: ActionCtx,
  args: RetrieveGroundingArgs
): Promise<RetrievedChunk[]> {
  const retrievalLimit = clampSearchLimit(args.limit ?? DEFAULT_SEARCH_LIMIT);

  const { embedding: vector } = await embed({
    model: embeddingModel,
    providerOptions: {
      openai: {
        dimensions: EMBEDDING_DIMENSIONS,
      } satisfies OpenAIEmbeddingModelOptions,
    },
    value: args.queryText,
  });

  if (vector.length !== EMBEDDING_DIMENSIONS) {
    throw new Error("Embedding provider returned an unexpected vector size.");
  }

  const results = await ctx.vectorSearch("source_chunks", "by_embedding", {
    filter: (q) => q.eq("notebookId", args.notebookId),
    limit: retrievalLimit,
    vector,
  });

  const seenChunkIds = new Set<string>();
  const topMatches: ChunkMatch[] = [];

  for (const result of results.toSorted(
    (left, right) => right._score - left._score
  )) {
    if (seenChunkIds.has(result._id)) {
      continue;
    }

    seenChunkIds.add(result._id);
    topMatches.push({
      chunkId: result._id,
      score: result._score,
    });

    if (topMatches.length >= retrievalLimit) {
      break;
    }
  }

  if (topMatches.length === 0) {
    return [];
  }

  return await ctx.runQuery(internal.retrieval.fetchChunkMatches, {
    matches: topMatches,
    notebookId: args.notebookId,
    userId: args.userId,
  });
}
