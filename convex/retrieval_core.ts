import type { Id } from "./_generated/dataModel";

export const MAX_CHUNK_RANGE_SPAN = 8;
export const DEFAULT_SEARCH_LIMIT = 6;
export const MAX_SEARCH_LIMIT = 12;
export const MAX_ADJACENT_OFFSET = 3;

export interface ChunkPayload {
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

interface ChunkRecord {
  _id: Id<"source_chunks">;
  characterEnd?: number;
  characterStart?: number;
  chunkIndex: number;
  heading?: string;
  pageNumber?: number;
  text: string;
}

interface SourceRecord {
  _id: Id<"sources">;
  title: string;
}

export function buildQuotePreview(text: string): string {
  const normalizedText = text.replaceAll(/\s+/gu, " ").trim();

  return normalizedText.length <= 260
    ? normalizedText
    : `${normalizedText.slice(0, 260).trim()}...`;
}

export function buildChunkPayload(
  chunk: ChunkRecord,
  source: SourceRecord,
  options: { score?: number } = {}
): ChunkPayload {
  return {
    ...(typeof chunk.characterEnd === "number"
      ? { characterEnd: chunk.characterEnd }
      : {}),
    ...(typeof chunk.characterStart === "number"
      ? { characterStart: chunk.characterStart }
      : {}),
    ...(typeof chunk.heading === "string" ? { heading: chunk.heading } : {}),
    ...(typeof chunk.pageNumber === "number"
      ? { pageNumber: chunk.pageNumber }
      : {}),
    chunkId: chunk._id,
    chunkIndex: chunk.chunkIndex,
    quotePreview: buildQuotePreview(chunk.text),
    score: options.score ?? 0,
    sourceId: source._id,
    sourceTitle: source.title,
    text: chunk.text,
  };
}

export function clampAdjacentOffsets(
  before: number,
  after: number
): { after: number; before: number } {
  return {
    after: Math.min(Math.max(0, after), MAX_ADJACENT_OFFSET),
    before: Math.min(Math.max(0, before), MAX_ADJACENT_OFFSET),
  };
}

export function computeAdjacentIndexes(
  chunkIndex: number,
  before: number,
  after: number
): number[] {
  const { before: clampedBefore, after: clampedAfter } = clampAdjacentOffsets(
    before,
    after
  );
  const indexes: number[] = [];

  for (
    let index = chunkIndex - clampedBefore;
    index <= chunkIndex + clampedAfter;
    index += 1
  ) {
    if (index >= 0) {
      indexes.push(index);
    }
  }

  return indexes;
}

export function clampChunkRange(
  startIndex: number,
  endIndex: number,
  maxSpan: number = MAX_CHUNK_RANGE_SPAN
): { endIndex: number; startIndex: number } {
  const normalizedStart = Math.max(0, Math.min(startIndex, endIndex));
  const normalizedEnd = Math.max(startIndex, endIndex);

  if (normalizedEnd - normalizedStart + 1 <= maxSpan) {
    return { endIndex: normalizedEnd, startIndex: normalizedStart };
  }

  return {
    endIndex: normalizedStart + maxSpan - 1,
    startIndex: normalizedStart,
  };
}

export function clampSearchLimit(limit?: number): number {
  if (limit === undefined) {
    return DEFAULT_SEARCH_LIMIT;
  }

  return Math.min(Math.max(1, Math.floor(limit)), MAX_SEARCH_LIMIT);
}
