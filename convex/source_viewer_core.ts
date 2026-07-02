import type { Id } from "./_generated/dataModel";

const CHUNK_SEPARATOR = "\n\n";
const PREVIEW_MAX_LENGTH = 120;
const LETTER_REGEX = /\p{L}/u;

function snapHighlightToWordBoundaries(
  fullText: string,
  range: { characterEnd: number; characterStart: number }
): { characterEnd: number; characterStart: number } {
  let { characterEnd, characterStart } = range;

  if (
    characterStart > 0 &&
    LETTER_REGEX.test(fullText[characterStart] ?? "") &&
    LETTER_REGEX.test(fullText[characterStart - 1] ?? "")
  ) {
    while (
      characterStart > 0 &&
      LETTER_REGEX.test(fullText[characterStart - 1] ?? "")
    ) {
      characterStart -= 1;
    }
  }

  if (
    characterEnd < fullText.length &&
    LETTER_REGEX.test(fullText[characterEnd - 1] ?? "") &&
    LETTER_REGEX.test(fullText[characterEnd] ?? "")
  ) {
    while (
      characterEnd < fullText.length &&
      LETTER_REGEX.test(fullText[characterEnd] ?? "")
    ) {
      characterEnd += 1;
    }
  }

  return { characterEnd, characterStart };
}

export interface ViewerChunkInput {
  _id: Id<"source_chunks">;
  characterEnd?: number;
  characterStart?: number;
  chunkIndex: number;
  text: string;
}

export interface ViewerChunkOutput {
  characterEnd?: number;
  characterStart?: number;
  chunkId: Id<"source_chunks">;
  chunkIndex: number;
  label: string;
  preview: string;
}

export interface ViewerHighlight {
  characterEnd: number;
  characterStart: number;
  chunkId: Id<"source_chunks">;
  label: string;
  quotePreview?: string;
}

export interface ResolveViewerPayloadArgs {
  chunkId?: Id<"source_chunks">;
  chunks: ViewerChunkInput[];
  rawText?: string;
}

export interface ResolveViewerPayloadResult {
  chunks: ViewerChunkOutput[];
  fullText: string;
  highlight?: ViewerHighlight;
}

export function formatPassageLabel(chunkIndex: number): string {
  return `Passage ${chunkIndex + 1}`;
}

function clampRange(
  start: number | undefined,
  end: number | undefined,
  fullTextLength: number
): { characterEnd: number; characterStart: number } | null {
  if (typeof start !== "number" || typeof end !== "number") {
    return null;
  }

  const characterStart = Math.max(0, Math.min(start, fullTextLength));
  const characterEnd = Math.max(characterStart, Math.min(end, fullTextLength));

  if (characterEnd <= characterStart) {
    return null;
  }

  return { characterEnd, characterStart };
}

function findTextRange(
  fullText: string,
  chunkText: string,
  searchStart = 0
): { characterEnd: number; characterStart: number } | null {
  const exactStart = fullText.indexOf(chunkText, searchStart);

  if (exactStart !== -1) {
    return {
      characterEnd: exactStart + chunkText.length,
      characterStart: exactStart,
    };
  }

  const fallbackStart = fullText.indexOf(chunkText);

  if (fallbackStart !== -1) {
    return {
      characterEnd: fallbackStart + chunkText.length,
      characterStart: fallbackStart,
    };
  }

  return null;
}

function rangeMatchesText(
  fullText: string,
  range: { characterEnd: number; characterStart: number },
  text: string
): boolean {
  return fullText.slice(range.characterStart, range.characterEnd) === text;
}

function resolveTextBackedRange(
  fullText: string,
  text: string,
  range: { characterEnd: number; characterStart: number } | null,
  searchStart = 0
): { characterEnd: number; characterStart: number } | null {
  if (range && rangeMatchesText(fullText, range, text)) {
    return range;
  }

  const fromText = findTextRange(
    fullText,
    text,
    range?.characterStart ?? searchStart
  );

  if (fromText) {
    return fromText;
  }

  return range;
}

function buildPreview(text: string): string {
  const normalized = text.replaceAll(/\s+/gu, " ").trim();

  if (normalized.length <= PREVIEW_MAX_LENGTH) {
    return normalized;
  }

  return `${normalized.slice(0, PREVIEW_MAX_LENGTH).trim()}...`;
}

function sortChunks(chunks: ViewerChunkInput[]): ViewerChunkInput[] {
  return chunks.toSorted((left, right) => left.chunkIndex - right.chunkIndex);
}

function buildFromRawText(
  rawText: string,
  chunks: ViewerChunkInput[]
): {
  chunks: ViewerChunkOutput[];
  fullText: string;
} {
  const sortedChunks = sortChunks(chunks);
  let searchStart = 0;

  return {
    chunks: sortedChunks.map((chunk) => {
      const clamped = clampRange(
        chunk.characterStart,
        chunk.characterEnd,
        rawText.length
      );
      const resolvedRange = resolveTextBackedRange(
        rawText,
        chunk.text,
        clamped,
        searchStart
      );

      if (
        resolvedRange &&
        rangeMatchesText(rawText, resolvedRange, chunk.text)
      ) {
        searchStart = resolvedRange.characterEnd;
      }

      return {
        ...(resolvedRange
          ? {
              characterEnd: resolvedRange.characterEnd,
              characterStart: resolvedRange.characterStart,
            }
          : {}),
        chunkId: chunk._id,
        chunkIndex: chunk.chunkIndex,
        label: formatPassageLabel(chunk.chunkIndex),
        preview: buildPreview(chunk.text),
      };
    }),
    fullText: rawText,
  };
}

function buildFromChunkReconstruction(chunks: ViewerChunkInput[]): {
  chunks: ViewerChunkOutput[];
  fullText: string;
} {
  const sortedChunks = sortChunks(chunks);
  const parts: string[] = [];
  const outputChunks: ViewerChunkOutput[] = [];
  let cursor = 0;

  for (const chunk of sortedChunks) {
    if (parts.length > 0) {
      parts.push(CHUNK_SEPARATOR);
      cursor += CHUNK_SEPARATOR.length;
    }

    const characterStart = cursor;
    parts.push(chunk.text);
    cursor += chunk.text.length;

    outputChunks.push({
      characterEnd: cursor,
      characterStart,
      chunkId: chunk._id,
      chunkIndex: chunk.chunkIndex,
      label: formatPassageLabel(chunk.chunkIndex),
      preview: buildPreview(chunk.text),
    });
  }

  return {
    chunks: outputChunks,
    fullText: parts.join(""),
  };
}

function resolveHighlightRange(
  fullText: string,
  chunk: ViewerChunkInput,
  outputChunk?: ViewerChunkOutput
): { characterEnd: number; characterStart: number } | null {
  const fromOutputRange = outputChunk
    ? clampRange(
        outputChunk.characterStart,
        outputChunk.characterEnd,
        fullText.length
      )
    : null;
  const fromStoredRange = clampRange(
    chunk.characterStart,
    chunk.characterEnd,
    fullText.length
  );
  const resolvedRange = resolveTextBackedRange(
    fullText,
    chunk.text,
    fromOutputRange ?? fromStoredRange
  );

  if (resolvedRange) {
    return snapHighlightToWordBoundaries(fullText, resolvedRange);
  }

  return null;
}

export function resolveViewerPayload(
  args: ResolveViewerPayloadArgs
): ResolveViewerPayloadResult {
  const built =
    args.rawText !== undefined && args.rawText.length > 0
      ? buildFromRawText(args.rawText, args.chunks)
      : buildFromChunkReconstruction(args.chunks);

  if (args.chunkId === undefined) {
    return built;
  }

  const targetChunk = args.chunks.find((chunk) => chunk._id === args.chunkId);

  if (targetChunk === undefined || targetChunk._id !== args.chunkId) {
    return built;
  }

  const outputChunk = built.chunks.find(
    (chunk) => chunk.chunkId === args.chunkId
  );
  const range = resolveHighlightRange(built.fullText, targetChunk, outputChunk);

  if (range === null) {
    return built;
  }

  return {
    ...built,
    highlight: {
      characterEnd: range.characterEnd,
      characterStart: range.characterStart,
      chunkId: targetChunk._id,
      label: formatPassageLabel(targetChunk.chunkIndex),
      quotePreview: buildPreview(targetChunk.text),
    },
  };
}
