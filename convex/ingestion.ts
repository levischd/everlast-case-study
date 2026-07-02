import type { OpenAIEmbeddingModelOptions } from "@ai-sdk/openai";
import { embedMany } from "ai";
import { v } from "convex/values";

import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import type { ActionCtx } from "./_generated/server";
import { internalAction, internalMutation } from "./_generated/server";
import { EMBEDDING_DIMENSIONS, embeddingModel } from "./ai/models";
import {
  EMBEDDING_BATCH_SIZE,
  IngestionFailureError,
  extractTextFromSource,
  processClaimedSource,
  toBatches,
} from "./ingestion_core";
import type {
  ProcessSourceResult,
  SourceForIngestion,
  TextChunk,
} from "./ingestion_core";

const CHUNK_INSERT_BATCH_SIZE = 16;
const CHUNK_DELETE_BATCH_SIZE = 100;

const sourceProcessingStatus = v.union(
  v.literal("extracting"),
  v.literal("chunking"),
  v.literal("embedding")
);

const chunkInput = v.object({
  characterEnd: v.number(),
  characterStart: v.number(),
  chunkIndex: v.number(),
  embedding: v.array(v.float64()),
  text: v.string(),
  tokenCount: v.number(),
});

type ChunkWithEmbedding = TextChunk & {
  embedding: number[];
};

async function createEmbeddings(chunks: TextChunk[]): Promise<number[][]> {
  const batchResults = await Promise.all(
    toBatches(chunks, EMBEDDING_BATCH_SIZE).map((batch) =>
      embedMany({
        model: embeddingModel,
        providerOptions: {
          openai: {
            dimensions: EMBEDDING_DIMENSIONS,
          } satisfies OpenAIEmbeddingModelOptions,
        },
        values: batch.map((chunk) => chunk.text),
      })
    )
  );
  const allEmbeddings = batchResults.flatMap((result) => result.embeddings);

  if (allEmbeddings.length !== chunks.length) {
    throw new IngestionFailureError(
      "embedding_provider_failed",
      "Embedding provider failed. Try again later."
    );
  }

  for (const embedding of allEmbeddings) {
    if (embedding.length !== EMBEDDING_DIMENSIONS) {
      throw new IngestionFailureError(
        "embedding_provider_failed",
        "Embedding provider returned an unexpected vector size."
      );
    }
  }

  return allEmbeddings;
}

async function clearAllChunks(
  ctx: ActionCtx,
  sourceId: Id<"sources">
): Promise<void> {
  const { deletedCount } = await ctx.runMutation(
    internal.ingestion.clearChunkBatch,
    {
      sourceId,
    }
  );

  if (deletedCount === CHUNK_DELETE_BATCH_SIZE) {
    await clearAllChunks(ctx, sourceId);
  }
}

async function insertEmbeddedChunks(
  ctx: ActionCtx,
  sourceId: Id<"sources">,
  chunks: ChunkWithEmbedding[]
): Promise<void> {
  const results = await Promise.allSettled(
    toBatches(chunks, CHUNK_INSERT_BATCH_SIZE).map((chunkBatch) =>
      ctx.runMutation(internal.ingestion.insertChunkBatch, {
        chunks: chunkBatch,
        sourceId,
      })
    )
  );
  const failedResult = results.find(
    (result): result is PromiseRejectedResult => result.status === "rejected"
  );

  if (failedResult) {
    throw failedResult.reason;
  }
}

export const processSource = internalAction({
  args: {
    sourceId: v.id("sources"),
  },
  handler: async (ctx, args): Promise<ProcessSourceResult> => {
    const source: SourceForIngestion | null = await ctx.runMutation(
      internal.ingestion.claimSource,
      {
        sourceId: args.sourceId,
      }
    );

    if (source === null) {
      return { skipped: true, sourceId: args.sourceId };
    }

    return await processClaimedSource(source, {
      clearAllChunks: async (sourceId) => await clearAllChunks(ctx, sourceId),
      createEmbeddings,
      extractTextFromSource: async (sourceToExtract) =>
        await extractTextFromSource(sourceToExtract, {
          getStoredBlob: async (storageId) => await ctx.storage.get(storageId),
          parseSourceFile: async (parseArgs) =>
            await ctx.runAction(internal.firecrawl.parseSourceFile, parseArgs),
        }),
      insertEmbeddedChunks: async (sourceId, chunks) =>
        await insertEmbeddedChunks(ctx, sourceId, chunks),
      markSourceFailed: async (failureArgs) => {
        await ctx.runMutation(internal.ingestion.markSourceFailed, failureArgs);
      },
      markSourceReady: async (readyArgs) => {
        await ctx.runMutation(internal.ingestion.markSourceReady, readyArgs);
      },
      updateSourceStatus: async (statusArgs) => {
        await ctx.runMutation(
          internal.ingestion.updateSourceStatus,
          statusArgs
        );
      },
    });
  },
});

export const claimSource = internalMutation({
  args: {
    sourceId: v.id("sources"),
  },
  handler: async (ctx, args): Promise<SourceForIngestion | null> => {
    const source = await ctx.db.get(args.sourceId);

    if (source === null || source.status !== "queued") {
      return null;
    }

    const notebook = await ctx.db.get(source.notebookId);

    if (
      notebook === null ||
      notebook.ownerId !== source.ownerId ||
      notebook.status === "deleted"
    ) {
      return null;
    }

    const now = Date.now();

    await ctx.db.patch(source._id, {
      errorCode: undefined,
      errorMessage: undefined,
      status: "extracting",
      updatedAt: now,
    });
    await ctx.db.patch(source.notebookId, { updatedAt: now });

    return {
      _id: source._id,
      contentType: source.contentType,
      fileName: source.fileName,
      notebookId: source.notebookId,
      ownerId: source.ownerId,
      rawText: source.rawText,
      sourceType: source.sourceType,
      storageId: source.storageId,
      title: source.title,
    };
  },
});

export const updateSourceStatus = internalMutation({
  args: {
    extractedWordCount: v.optional(v.number()),
    sourceId: v.id("sources"),
    status: sourceProcessingStatus,
    textHash: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const source = await ctx.db.get(args.sourceId);

    if (source === null) {
      throw new Error("Source not found");
    }

    const now = Date.now();
    const patch: Partial<Doc<"sources">> = {
      errorCode: undefined,
      errorMessage: undefined,
      status: args.status,
      updatedAt: now,
    };

    if (args.extractedWordCount !== undefined) {
      patch.extractedWordCount = args.extractedWordCount;
    }

    if (args.textHash !== undefined) {
      patch.textHash = args.textHash;
    }

    await ctx.db.patch(source._id, patch);
    await ctx.db.patch(source.notebookId, { updatedAt: now });

    return { sourceId: source._id };
  },
});

export const clearChunkBatch = internalMutation({
  args: {
    sourceId: v.id("sources"),
  },
  handler: async (ctx, args) => {
    const chunks = await ctx.db
      .query("source_chunks")
      .withIndex("by_source", (q) => q.eq("sourceId", args.sourceId))
      .take(CHUNK_DELETE_BATCH_SIZE);

    await Promise.all(chunks.map((chunk) => ctx.db.delete(chunk._id)));

    return { deletedCount: chunks.length };
  },
});

export const cascadeDeleteSourceChunks = internalMutation({
  args: {
    sourceId: v.id("sources"),
  },
  handler: async (ctx, args) => {
    const chunks = await ctx.db
      .query("source_chunks")
      .withIndex("by_source", (q) => q.eq("sourceId", args.sourceId))
      .take(CHUNK_DELETE_BATCH_SIZE);

    await Promise.all(chunks.map((chunk) => ctx.db.delete(chunk._id)));

    if (chunks.length === CHUNK_DELETE_BATCH_SIZE) {
      await ctx.scheduler.runAfter(
        0,
        internal.ingestion.cascadeDeleteSourceChunks,
        {
          sourceId: args.sourceId,
        }
      );
    }

    return { deletedCount: chunks.length };
  },
});

export const insertChunkBatch = internalMutation({
  args: {
    chunks: v.array(chunkInput),
    sourceId: v.id("sources"),
  },
  handler: async (ctx, args) => {
    const source = await ctx.db.get(args.sourceId);

    if (source === null) {
      throw new Error("Source not found");
    }

    const now = Date.now();

    await Promise.all(
      args.chunks.map((chunk) =>
        ctx.db.insert("source_chunks", {
          characterEnd: chunk.characterEnd,
          characterStart: chunk.characterStart,
          chunkIndex: chunk.chunkIndex,
          createdAt: now,
          embedding: chunk.embedding,
          notebookId: source.notebookId,
          ownerId: source.ownerId,
          sourceId: source._id,
          text: chunk.text,
          tokenCount: chunk.tokenCount,
        })
      )
    );

    return { insertedCount: args.chunks.length };
  },
});

export const markSourceReady = internalMutation({
  args: {
    extractedWordCount: v.number(),
    rawText: v.string(),
    sourceId: v.id("sources"),
    textHash: v.string(),
  },
  handler: async (ctx, args) => {
    const source = await ctx.db.get(args.sourceId);

    if (source === null) {
      throw new Error("Source not found");
    }

    const now = Date.now();

    await ctx.db.patch(source._id, {
      errorCode: undefined,
      errorMessage: undefined,
      extractedWordCount: args.extractedWordCount,
      rawText: args.rawText,
      status: "ready",
      textHash: args.textHash,
      updatedAt: now,
    });
    await ctx.db.patch(source.notebookId, { updatedAt: now });

    return { sourceId: source._id };
  },
});

export const markSourceFailed = internalMutation({
  args: {
    errorCode: v.string(),
    errorMessage: v.string(),
    sourceId: v.id("sources"),
  },
  handler: async (ctx, args) => {
    const source = await ctx.db.get(args.sourceId);

    if (source === null) {
      throw new Error("Source not found");
    }

    const now = Date.now();

    await ctx.db.patch(source._id, {
      errorCode: args.errorCode,
      errorMessage: args.errorMessage,
      status: "failed",
      updatedAt: now,
    });
    await ctx.db.patch(source.notebookId, { updatedAt: now });

    return { sourceId: source._id };
  },
});
