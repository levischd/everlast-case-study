import { tool } from "ai";
import type { UIMessageStreamWriter } from "ai";
import { fetchAction, fetchQuery } from "convex/nextjs";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { MyUIMessage } from "@/lib/ai/messages";
import {
  expandChunkInputSchema,
  listSourcesInputSchema,
  readChunkRangeInputSchema,
  searchInputSchema,
} from "@/lib/ai/retrieval-tools-schema";
import type { ToolChunkResult } from "@/lib/ai/retrieval-tools-schema";

const MAX_TOOL_TEXT_CHARS = 3000;

interface RawChunkPayload {
  characterEnd?: number;
  characterStart?: number;
  chunkId: Id<"source_chunks">;
  chunkIndex: number;
  heading?: string;
  pageNumber?: number;
  quotePreview: string;
  score?: number;
  sourceId: Id<"sources">;
  sourceTitle: string;
  text: string;
}

interface SourceLabelerState {
  chunkId: Id<"source_chunks">;
  label: string;
  quotePreview: string;
  score?: number;
  sourceId: Id<"sources">;
}

export class SourceLabeler {
  private readonly byChunkId = new Map<string, SourceLabelerState>();
  private nextLabelIndex = 1;

  registerAndEmit(
    chunks: RawChunkPayload[],
    writer: UIMessageStreamWriter<MyUIMessage>
  ): ToolChunkResult[] {
    return chunks.map((chunk) => {
      const existing = this.byChunkId.get(chunk.chunkId);

      if (existing) {
        return {
          ...chunk,
          label: existing.label,
          text: truncateToolText(chunk.text),
        };
      }

      const label = `S${this.nextLabelIndex}`;
      this.nextLabelIndex += 1;

      const state: SourceLabelerState = {
        chunkId: chunk.chunkId,
        label,
        quotePreview: chunk.quotePreview,
        score: chunk.score,
        sourceId: chunk.sourceId,
      };

      this.byChunkId.set(chunk.chunkId, state);
      emitSourceDocument(writer, { ...chunk, label });

      return {
        ...chunk,
        label,
        text: truncateToolText(chunk.text),
      };
    });
  }

  getCitations() {
    return [...this.byChunkId.values()].map((entry) => ({
      chunkId: entry.chunkId,
      label: entry.label,
      quotePreview: entry.quotePreview,
      sourceId: entry.sourceId,
    }));
  }

  getRetrievalMetadata() {
    const entries = [...this.byChunkId.values()];

    return {
      chunkIds: entries.map((entry) => entry.chunkId),
      scores: Object.fromEntries(
        entries
          .filter((entry) => typeof entry.score === "number")
          .map((entry) => [entry.chunkId, entry.score as number])
      ),
    };
  }
}

function truncateToolText(text: string): string {
  const trimmed = text.trim();

  if (trimmed.length <= MAX_TOOL_TEXT_CHARS) {
    return trimmed;
  }

  return `${trimmed.slice(0, MAX_TOOL_TEXT_CHARS).trim()}...`;
}

function emitSourceDocument(
  writer: UIMessageStreamWriter<MyUIMessage>,
  chunk: RawChunkPayload & { label: string }
): void {
  const location = [
    typeof chunk.pageNumber === "number" ? `page-${chunk.pageNumber}` : null,
    chunk.heading,
  ]
    .filter(Boolean)
    .join("-")
    .replaceAll(/\s+/gu, "-")
    .toLowerCase();

  writer.write({
    filename: location
      ? `${chunk.label.toLowerCase()}-${location}.txt`
      : `${chunk.label.toLowerCase()}.txt`,
    mediaType: "text/plain",
    sourceId: String(chunk.chunkId),
    title: `[${chunk.label}] ${chunk.sourceTitle}`,
    type: "source-document",
  });
}

interface BuildRetrievalToolsArgs {
  labeler: SourceLabeler;
  notebookId: Id<"notebooks">;
  token: string;
  writer: UIMessageStreamWriter<MyUIMessage>;
}

export function buildRetrievalTools({
  labeler,
  notebookId,
  token,
  writer,
}: BuildRetrievalToolsArgs) {
  return {
    expandChunk: tool({
      description:
        "Read chunks immediately before and/or after a known chunk in the same source. Use when search results need more surrounding context.",
      execute: async ({ chunkId, before, after }) => {
        const { chunks } = await fetchQuery(
          api.ai.tools.getAdjacentChunks,
          {
            after,
            before,
            chunkId: chunkId as Id<"source_chunks">,
            notebookId,
          },
          { token }
        );

        const labeledChunks = labeler.registerAndEmit(chunks, writer);

        return {
          anchorChunkId: chunkId as Id<"source_chunks">,
          chunks: labeledChunks,
          resultCount: labeledChunks.length,
        };
      },
      inputSchema: expandChunkInputSchema,
    }),
    listSources: tool({
      description:
        "List all ready sources in this notebook with titles, types, and chunk counts. Use before targeted searches to understand what material is available.",
      execute: async () => {
        const { sources } = await fetchQuery(
          api.ai.tools.listNotebookSources,
          { notebookId },
          { token }
        );

        return {
          resultCount: sources.length,
          sources,
        };
      },
      inputSchema: listSourcesInputSchema,
    }),
    readChunkRange: tool({
      description:
        "Read a contiguous span of chunks from one source by chunk index. Use for full sections when you know the source and index range.",
      execute: async ({ sourceId, startIndex, endIndex }) => {
        const { chunks } = await fetchQuery(
          api.ai.tools.getChunkRange,
          {
            endIndex,
            notebookId,
            sourceId: sourceId as Id<"sources">,
            startIndex,
          },
          { token }
        );

        const labeledChunks = labeler.registerAndEmit(chunks, writer);
        const actualStart = labeledChunks.at(0)?.chunkIndex ?? startIndex;
        const actualEnd =
          labeledChunks.at(-1)?.chunkIndex ?? Math.min(startIndex, endIndex);

        return {
          chunks: labeledChunks,
          endIndex: actualEnd,
          resultCount: labeledChunks.length,
          sourceId: sourceId as Id<"sources">,
          startIndex: actualStart,
        };
      },
      inputSchema: readChunkRangeInputSchema,
    }),
    search: tool({
      description:
        "Semantic search over this notebook's sources. Returns similar chunks with citation labels. Use for source-grounded factual questions.",
      execute: async ({ query, limit }) => {
        const { chunks } = await fetchAction(
          api.ai.tools.searchSources,
          {
            limit,
            notebookId,
            queryText: query,
          },
          { token }
        );

        const labeledChunks = labeler.registerAndEmit(chunks, writer);

        return {
          chunks: labeledChunks,
          resultCount: labeledChunks.length,
        };
      },
      inputSchema: searchInputSchema,
    }),
  };
}
