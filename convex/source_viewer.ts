import { v } from "convex/values";

import { query } from "./_generated/server";
import { requireSourceOwner } from "./source_lifecycle";
import { resolveViewerPayload } from "./source_viewer_core";

const viewerSourceFields = {
  contentType: v.optional(v.string()),
  extractedWordCount: v.optional(v.number()),
  fileName: v.optional(v.string()),
  fileSizeBytes: v.optional(v.number()),
  sourceType: v.union(
    v.literal("pdf"),
    v.literal("txt"),
    v.literal("markdown"),
    v.literal("docx"),
    v.literal("pasted_text")
  ),
  status: v.union(
    v.literal("queued"),
    v.literal("extracting"),
    v.literal("chunking"),
    v.literal("embedding"),
    v.literal("ready"),
    v.literal("failed")
  ),
  title: v.string(),
};

const viewerSource = v.object(viewerSourceFields);

const viewerChunk = v.object({
  characterEnd: v.optional(v.number()),
  characterStart: v.optional(v.number()),
  chunkId: v.id("source_chunks"),
  chunkIndex: v.number(),
  label: v.string(),
  preview: v.string(),
});

const viewerHighlight = v.object({
  characterEnd: v.number(),
  characterStart: v.number(),
  chunkId: v.id("source_chunks"),
  label: v.string(),
  quotePreview: v.optional(v.string()),
});

export const getViewer = query({
  args: {
    chunkId: v.optional(v.id("source_chunks")),
    sourceId: v.id("sources"),
  },
  handler: async (ctx, args) => {
    const source = await requireSourceOwner(ctx, args.sourceId);

    const sourceSummary = {
      contentType: source.contentType,
      extractedWordCount: source.extractedWordCount,
      fileName: source.fileName,
      fileSizeBytes: source.fileSizeBytes,
      sourceType: source.sourceType,
      status: source.status,
      title: source.title,
    };

    if (source.status === "failed") {
      return {
        errorMessage: source.errorMessage,
        kind: "failed" as const,
        source: sourceSummary,
      };
    }

    if (source.status !== "ready") {
      return {
        kind: "processing" as const,
        source: sourceSummary,
      };
    }

    const chunks = await ctx.db
      .query("source_chunks")
      .withIndex("by_source", (q) => q.eq("sourceId", source._id))
      .collect();

    let highlightChunkId = args.chunkId;

    if (highlightChunkId !== undefined) {
      const targetChunk = chunks.find(
        (chunk) => chunk._id === highlightChunkId
      );

      if (
        targetChunk === undefined ||
        targetChunk.sourceId !== source._id ||
        targetChunk.ownerId !== source.ownerId
      ) {
        highlightChunkId = undefined;
      }
    }

    const payload = resolveViewerPayload({
      chunkId: highlightChunkId,
      chunks: chunks.map((chunk) => ({
        _id: chunk._id,
        characterEnd: chunk.characterEnd,
        characterStart: chunk.characterStart,
        chunkIndex: chunk.chunkIndex,
        text: chunk.text,
      })),
      rawText: source.rawText,
    });

    return {
      chunks: payload.chunks,
      fullText: payload.fullText,
      highlight: payload.highlight,
      kind: "ready" as const,
      source: sourceSummary,
    };
  },
});

// Export validators for documentation / future use
export const viewerReturnValidators = {
  viewerChunk,
  viewerHighlight,
  viewerSource,
};
