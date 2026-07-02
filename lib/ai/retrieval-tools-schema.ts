import { tool } from "ai";
import type { InferUITools } from "ai";
import { z } from "zod";

import type { Id } from "@/convex/_generated/dataModel";

export const searchInputSchema = z.object({
  limit: z
    .number()
    .int()
    .min(1)
    .max(12)
    .optional()
    .describe("Maximum number of chunks to return (default 6)."),
  query: z.string().describe("The search query for semantic retrieval."),
});

export const expandChunkInputSchema = z.object({
  after: z
    .number()
    .int()
    .min(0)
    .max(3)
    .optional()
    .describe("Number of following chunks to include (default 1)."),
  before: z
    .number()
    .int()
    .min(0)
    .max(3)
    .optional()
    .describe("Number of preceding chunks to include (default 1)."),
  chunkId: z.string().describe("The chunk ID to expand around."),
});

export const listSourcesInputSchema = z.object({});

export const readChunkRangeInputSchema = z.object({
  endIndex: z
    .number()
    .int()
    .min(0)
    .describe("The ending chunk index (inclusive)."),
  sourceId: z.string().describe("The source ID to read from."),
  startIndex: z
    .number()
    .int()
    .min(0)
    .describe("The starting chunk index (inclusive)."),
});

export interface ToolChunkResult {
  characterEnd?: number;
  characterStart?: number;
  chunkId: Id<"source_chunks">;
  chunkIndex: number;
  heading?: string;
  label: string;
  pageNumber?: number;
  quotePreview: string;
  score?: number;
  sourceId: Id<"sources">;
  sourceTitle: string;
  text: string;
}

export interface SearchToolOutput {
  chunks: ToolChunkResult[];
  resultCount: number;
}

export interface ExpandChunkToolOutput {
  anchorChunkId: Id<"source_chunks">;
  chunks: ToolChunkResult[];
  resultCount: number;
}

export interface ListSourcesToolOutput {
  resultCount: number;
  sources: {
    chunkCount: number;
    sourceId: Id<"sources">;
    sourceTitle: string;
    sourceType: string;
  }[];
}

export interface ReadChunkRangeToolOutput {
  chunks: ToolChunkResult[];
  endIndex: number;
  resultCount: number;
  sourceId: Id<"sources">;
  startIndex: number;
}

function typeOnlyToolExecute(): never {
  throw new Error("Type-only retrieval tool definition");
}

const retrievalToolDefinitions = {
  expandChunk: tool({
    description:
      "Read chunks immediately before and/or after a known chunk in the same source.",
    execute: (
      _input: z.infer<typeof expandChunkInputSchema>
    ): Promise<ExpandChunkToolOutput> => typeOnlyToolExecute(),
    inputSchema: expandChunkInputSchema,
  }),
  listSources: tool({
    description: "List all ready sources in this notebook.",
    execute: (
      _input: z.infer<typeof listSourcesInputSchema>
    ): Promise<ListSourcesToolOutput> => typeOnlyToolExecute(),
    inputSchema: listSourcesInputSchema,
  }),
  readChunkRange: tool({
    description:
      "Read a contiguous span of chunks from one source by chunk index.",
    execute: (
      _input: z.infer<typeof readChunkRangeInputSchema>
    ): Promise<ReadChunkRangeToolOutput> => typeOnlyToolExecute(),
    inputSchema: readChunkRangeInputSchema,
  }),
  search: tool({
    description: "Semantic search over this notebook's sources.",
    execute: (
      _input: z.infer<typeof searchInputSchema>
    ): Promise<SearchToolOutput> => typeOnlyToolExecute(),
    inputSchema: searchInputSchema,
  }),
} as const;

export type RetrievalUITools = InferUITools<typeof retrievalToolDefinitions>;
