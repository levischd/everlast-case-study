import type { UIMessage } from "ai";

import type { Id } from "@/convex/_generated/dataModel";
import type { RetrievalUITools } from "@/lib/ai/retrieval-tools-schema";

export type MessageStatus =
  | "submitted"
  | "streaming"
  | "complete"
  | "failed"
  | "cancelled";

export interface CitationMetadata {
  chunkId: Id<"source_chunks">;
  label: string;
  quotePreview: string;
  sourceId: Id<"sources">;
}

export interface RetrievalMetadata {
  chunkIds: Id<"source_chunks">[];
  scores?: Record<string, number>;
}

export interface MessageMetadata {
  citations?: CitationMetadata[];
  model?: string;
  notebookId: Id<"notebooks">;
  retrieval?: RetrievalMetadata;
  selectedSourceIds?: Id<"sources">[];
  status?: MessageStatus;
  threadId?: Id<"chat_threads">;
  totalTokens?: number;
}

export type MyUIMessage = UIMessage<
  MessageMetadata,
  Record<string, never>,
  RetrievalUITools
>;

export interface RetrievedSourceChunk {
  characterEnd?: number;
  characterStart?: number;
  chunkId: Id<"source_chunks">;
  chunkIndex: number;
  heading?: string;
  label: string;
  pageNumber?: number;
  quotePreview: string;
  score: number;
  sourceId: Id<"sources">;
  sourceTitle: string;
  text: string;
}

export const DEFAULT_CHAT_MODEL_ID = "gpt-5.4-mini";
