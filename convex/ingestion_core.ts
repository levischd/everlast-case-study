import { chunkdown, defaultNodeRules } from "chunkdown";

import type { Doc, Id } from "./_generated/dataModel";
import { cleanSourceTitle, FILE_SOURCE_CONFIG } from "./source_policy";

const WORD_REGEX = /\S+/gu;
const LETTER_REGEX = /\p{L}/u;
const CHUNK_OVERFLOW_RATIO = 1.35;

function isLetter(char: string | undefined): boolean {
  return char !== undefined && LETTER_REGEX.test(char);
}

export function normalizeText(value: string): string {
  return value
    .replaceAll("\u0000", "")
    .replaceAll(/\r\n?/gu, "\n")
    .replaceAll("\u00AD", "")
    .replaceAll(
      /(?<before>\p{L})-\s*\n\s*(?<after>\p{L})/gu,
      "$<before>$<after>"
    )
    .replaceAll(/[ \t]+/gu, " ")
    .replaceAll(/\n{3,}/gu, "\n\n")
    .trim();
}

function hashText(value: string): string {
  const modulus = 2_147_483_647;
  let hash = 0;

  for (const char of value) {
    hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % modulus;
  }

  return hash.toString(16);
}

function countWords(value: string): number {
  WORD_REGEX.lastIndex = 0;
  let count = 0;

  while (WORD_REGEX.exec(value) !== null) {
    count += 1;
  }

  return count;
}

export const CHUNK_TARGET_CHARS = 4000;
export const CHUNK_MAX_RAW_CHARS = 24_000;
export const EMBEDDING_BATCH_SIZE = 64;

export type SourceForIngestion = Pick<
  Doc<"sources">,
  | "_id"
  | "notebookId"
  | "ownerId"
  | "contentType"
  | "fileName"
  | "rawText"
  | "sourceType"
  | "storageId"
  | "title"
>;

export interface TextChunk {
  characterEnd: number;
  characterStart: number;
  chunkIndex: number;
  text: string;
  tokenCount: number;
}

export type EmbeddedChunk = TextChunk & {
  embedding: number[];
};

export type ProcessSourceResult =
  | {
      skipped: true;
      sourceId: Id<"sources">;
    }
  | {
      chunkCount: number;
      skipped: false;
      sourceId: Id<"sources">;
    }
  | {
      errorCode: string;
      skipped: false;
      sourceId: Id<"sources">;
    };

export type SourceProcessingStatus = "chunking" | "embedding";

export class IngestionFailureError extends Error {
  readonly code: string;
  readonly userMessage: string;

  constructor(code: string, userMessage: string) {
    super(userMessage);
    this.name = "IngestionFailureError";
    this.code = code;
    this.userMessage = userMessage;
  }
}

export interface StoredTextBlob {
  text: () => Promise<string>;
}

export interface SourceExtractionRuntime {
  getStoredBlob: (storageId: Id<"_storage">) => Promise<StoredTextBlob | null>;
  parseSourceFile: (args: {
    contentType?: string;
    fileName: string;
    storageId: Id<"_storage">;
  }) => Promise<
    | { ok: true; text: string }
    | { errorCode: string; errorMessage: string; ok: false }
  >;
}

export interface SourceProcessingRuntime {
  clearAllChunks: (sourceId: Id<"sources">) => Promise<void>;
  createEmbeddings: (chunks: TextChunk[]) => Promise<number[][]>;
  extractTextFromSource: (source: SourceForIngestion) => Promise<string>;
  insertEmbeddedChunks: (
    sourceId: Id<"sources">,
    chunks: EmbeddedChunk[]
  ) => Promise<void>;
  markSourceFailed: (args: {
    errorCode: string;
    errorMessage: string;
    sourceId: Id<"sources">;
  }) => Promise<void>;
  markSourceReady: (args: {
    extractedWordCount: number;
    rawText: string;
    sourceId: Id<"sources">;
    textHash: string;
  }) => Promise<void>;
  updateSourceStatus: (args: {
    extractedWordCount?: number;
    sourceId: Id<"sources">;
    status: SourceProcessingStatus;
    textHash?: string;
  }) => Promise<void>;
}

export function estimateTokenCount(value: string): number {
  return Math.max(1, Math.ceil(value.length / 4));
}

export function toBatches<T>(items: T[], size: number): T[][] {
  const batches: T[][] = [];

  for (let index = 0; index < items.length; index += size) {
    batches.push(items.slice(index, index + size));
  }

  return batches;
}

export function buildFirecrawlFileName(source: SourceForIngestion): string {
  const fileName = source.fileName?.trim();

  if (fileName) {
    return fileName;
  }

  if (source.sourceType === "pasted_text") {
    return `${cleanSourceTitle(source.title)}.txt`;
  }

  return `${cleanSourceTitle(source.title)}.${
    FILE_SOURCE_CONFIG[source.sourceType].titleExtension
  }`;
}

export function snapRangeToWordBoundaries(
  text: string,
  start: number,
  end: number
): { end: number; start: number } {
  let snappedStart = start;
  let snappedEnd = end;

  if (
    snappedStart > 0 &&
    isLetter(text[snappedStart]) &&
    isLetter(text[snappedStart - 1])
  ) {
    while (snappedStart > 0 && isLetter(text[snappedStart - 1])) {
      snappedStart -= 1;
    }
  }

  if (
    snappedEnd < text.length &&
    snappedEnd > 0 &&
    isLetter(text[snappedEnd - 1]) &&
    isLetter(text[snappedEnd])
  ) {
    while (snappedEnd < text.length && isLetter(text[snappedEnd])) {
      snappedEnd += 1;
    }
  }

  return { end: snappedEnd, start: snappedStart };
}

function findChunkLocation(
  sourceText: string,
  chunkContent: string,
  searchStart: number
): { end: number; start: number } {
  const exactStart = sourceText.indexOf(chunkContent, searchStart);

  if (exactStart !== -1) {
    return snapRangeToWordBoundaries(
      sourceText,
      exactStart,
      exactStart + chunkContent.length
    );
  }

  const fallbackStart = sourceText.indexOf(chunkContent);

  if (fallbackStart !== -1) {
    return snapRangeToWordBoundaries(
      sourceText,
      fallbackStart,
      fallbackStart + chunkContent.length
    );
  }

  const estimatedEnd = Math.min(
    sourceText.length,
    searchStart + chunkContent.length
  );

  return snapRangeToWordBoundaries(sourceText, searchStart, estimatedEnd);
}

function trimRangeWhitespace(
  sourceText: string,
  range: { end: number; start: number }
): { end: number; start: number } {
  let { end, start } = range;

  while (start < end && /\s/u.test(sourceText[start] ?? "")) {
    start += 1;
  }

  while (end > start && /\s/u.test(sourceText[end - 1] ?? "")) {
    end -= 1;
  }

  return { end, start };
}

function createTextSplitter() {
  return chunkdown({
    chunkSize: CHUNK_TARGET_CHARS,
    maxOverflowRatio: CHUNK_OVERFLOW_RATIO,
    maxRawSize: CHUNK_MAX_RAW_CHARS,
    rules: {
      ...defaultNodeRules,
      word: { split: "never-split" },
    },
  });
}

export function chunkText(text: string): TextChunk[] {
  const splitter = createTextSplitter();
  const { chunks } = splitter.split(text);
  const textChunks: TextChunk[] = [];
  let searchStart = 0;

  for (const chunk of chunks) {
    const chunkContent = chunk.text.trim();

    if (chunkContent.length === 0) {
      continue;
    }

    const location = findChunkLocation(text, chunkContent, searchStart);
    const trimmedLocation = trimRangeWhitespace(text, location);
    const sourceChunkText = text.slice(
      trimmedLocation.start,
      trimmedLocation.end
    );
    searchStart = trimmedLocation.end;

    textChunks.push({
      characterEnd: trimmedLocation.end,
      characterStart: trimmedLocation.start,
      chunkIndex: textChunks.length,
      text: sourceChunkText,
      tokenCount: estimateTokenCount(sourceChunkText),
    });
  }

  return textChunks;
}

export async function extractTextFromSource(
  source: SourceForIngestion,
  runtime: SourceExtractionRuntime
): Promise<string> {
  if (source.sourceType === "pasted_text") {
    if (!source.rawText) {
      throw new IngestionFailureError(
        "empty_source",
        "Source text is empty or unreadable."
      );
    }

    return source.rawText;
  }

  if (!source.storageId) {
    throw new IngestionFailureError(
      "storage_upload_failed",
      "Uploaded file could not be found."
    );
  }

  if (FILE_SOURCE_CONFIG[source.sourceType].firecrawl) {
    const result = await runtime.parseSourceFile({
      contentType:
        source.contentType ??
        FILE_SOURCE_CONFIG[source.sourceType].mimeTypes[0],
      fileName: buildFirecrawlFileName(source),
      storageId: source.storageId,
    });

    if (!result.ok) {
      throw new IngestionFailureError(result.errorCode, result.errorMessage);
    }

    return result.text;
  }

  const blob = await runtime.getStoredBlob(source.storageId);

  if (blob === null) {
    throw new IngestionFailureError(
      "storage_upload_failed",
      "Uploaded file could not be found."
    );
  }

  switch (source.sourceType) {
    case "markdown":
    case "txt": {
      return await blob.text();
    }
    case "docx":
    case "pdf": {
      throw new IngestionFailureError(
        "firecrawl_parse_failed",
        "Firecrawl could not parse this source. Try again later."
      );
    }
    default: {
      source.sourceType satisfies never;
      throw new IngestionFailureError(
        "unsupported_file_type",
        "This source type is not supported by the current ingestion pipeline."
      );
    }
  }
}

export function attachEmbeddings(
  chunks: TextChunk[],
  embeddings: number[][]
): EmbeddedChunk[] {
  if (embeddings.length !== chunks.length) {
    throw new IngestionFailureError(
      "embedding_provider_failed",
      "Embedding provider failed. Try again later."
    );
  }

  return chunks.map((chunk, index) => ({
    ...chunk,
    embedding: embeddings[index] ?? [],
  }));
}

export async function processClaimedSource(
  source: SourceForIngestion,
  runtime: SourceProcessingRuntime
): Promise<ProcessSourceResult> {
  try {
    await runtime.clearAllChunks(source._id);

    const extractedText = await runtime.extractTextFromSource(source);
    const normalizedText = normalizeText(extractedText);

    if (normalizedText.length === 0) {
      throw new IngestionFailureError(
        "empty_source",
        "Source text is empty or unreadable."
      );
    }

    const extractedWordCount = countWords(normalizedText);
    const textHash = hashText(normalizedText);

    await runtime.updateSourceStatus({
      extractedWordCount,
      sourceId: source._id,
      status: "chunking",
      textHash,
    });

    const chunks = chunkText(normalizedText);

    if (chunks.length === 0) {
      throw new IngestionFailureError(
        "empty_source",
        "Source text is empty or unreadable."
      );
    }

    await runtime.updateSourceStatus({
      sourceId: source._id,
      status: "embedding",
    });

    let embeddings: number[][];

    try {
      embeddings = await runtime.createEmbeddings(chunks);
    } catch (error) {
      if (error instanceof IngestionFailureError) {
        throw error;
      }

      throw new IngestionFailureError(
        "embedding_provider_failed",
        "Embedding provider failed. Try again later."
      );
    }

    const embeddedChunks = attachEmbeddings(chunks, embeddings);

    await runtime.insertEmbeddedChunks(source._id, embeddedChunks);

    await runtime.markSourceReady({
      extractedWordCount,
      rawText: normalizedText,
      sourceId: source._id,
      textHash,
    });

    return {
      chunkCount: chunks.length,
      skipped: false,
      sourceId: source._id,
    };
  } catch (error) {
    const failure =
      error instanceof IngestionFailureError
        ? error
        : new IngestionFailureError(
            "source_processing_failed",
            "Source processing failed. Try again."
          );

    await runtime.markSourceFailed({
      errorCode: failure.code,
      errorMessage: failure.userMessage,
      sourceId: source._id,
    });
    await runtime.clearAllChunks(source._id);

    return {
      errorCode: failure.code,
      skipped: false,
      sourceId: source._id,
    };
  }
}
