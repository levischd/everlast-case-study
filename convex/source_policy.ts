import { z } from "zod";

export const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024;
export const MAX_PASTED_TEXT_CHARS = 100_000;
export const MAX_SOURCES_PER_NOTEBOOK = 20;

export type FileSourceType = "pdf" | "txt" | "markdown" | "docx";
export type SourceType = FileSourceType | "pasted_text";

export const fileUploadSchema = z
  .object({
    contentType: z.string().optional(),
    fileName: z.string(),
    size: z.number(),
  })
  .refine((input) => input.size > 0, { message: "This file is empty." })
  .refine((input) => input.size <= MAX_FILE_SIZE_BYTES, {
    message: "File is larger than the 25 MB limit.",
  });

export type FileValidationResult =
  | { ok: true; sourceType: FileSourceType }
  | { message: string; ok: false };

interface FileSourceConfig {
  extensions: string[];
  firecrawl: boolean;
  label: string;
  mimeTypes: string[];
  titleExtension: string;
}

export const SOURCE_TYPE_LABEL: Record<SourceType, string> = {
  docx: "DOCX",
  markdown: "Markdown",
  pasted_text: "Pasted text",
  pdf: "PDF",
  txt: "TXT",
};

export const FILE_SOURCE_CONFIG: Record<FileSourceType, FileSourceConfig> = {
  docx: {
    extensions: ["docx"],
    firecrawl: true,
    label: "DOCX",
    mimeTypes: [
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ],
    titleExtension: "docx",
  },
  markdown: {
    extensions: ["md", "markdown"],
    firecrawl: false,
    label: "Markdown",
    mimeTypes: ["text/markdown", "text/x-markdown"],
    titleExtension: "md",
  },
  pdf: {
    extensions: ["pdf"],
    firecrawl: true,
    label: "PDF",
    mimeTypes: ["application/pdf"],
    titleExtension: "pdf",
  },
  txt: {
    extensions: ["txt"],
    firecrawl: false,
    label: "TXT",
    mimeTypes: ["text/plain"],
    titleExtension: "txt",
  },
};

export const FILE_UPLOAD_ACCEPT = Object.values(FILE_SOURCE_CONFIG)
  .flatMap((config) => [
    ...config.extensions.map((extension) => `.${extension}`),
    ...config.mimeTypes,
  ])
  .join(",");

export function cleanSourceTitle(
  value: string | undefined,
  fallbackFileName?: string
): string {
  const trimmed = value?.trim() ?? "";

  if (trimmed.length > 0) {
    return trimmed;
  }

  if (fallbackFileName) {
    const trimmedName = fallbackFileName.trim();
    const dotIndex = trimmedName.lastIndexOf(".");
    const base = dotIndex > 0 ? trimmedName.slice(0, dotIndex) : trimmedName;
    return base.trim() || trimmedName || "Untitled source";
  }

  return "Untitled source";
}

export function validateFileSource(input: {
  contentType?: string;
  fileName: string;
  size: number;
}): FileValidationResult {
  const parseResult = fileUploadSchema.safeParse(input);

  if (!parseResult.success) {
    const [firstIssue] = parseResult.error.issues;

    return {
      message: firstIssue?.message ?? "Invalid file.",
      ok: false,
    };
  }

  const dotIndex = input.fileName.lastIndexOf(".");
  const extension =
    dotIndex === -1 ? "" : input.fileName.slice(dotIndex + 1).toLowerCase();
  const contentType =
    input.contentType?.split(";")[0]?.trim().toLowerCase() ?? "";
  let sourceType: FileSourceType | null = null;

  for (const [candidateSourceType, config] of Object.entries(
    FILE_SOURCE_CONFIG
  )) {
    if (
      config.extensions.includes(extension) ||
      config.mimeTypes.includes(contentType)
    ) {
      sourceType = candidateSourceType as FileSourceType;
      break;
    }
  }

  if (sourceType === null) {
    return {
      message: "Unsupported file type. Upload a PDF, TXT, Markdown, or DOCX.",
      ok: false,
    };
  }

  return { ok: true, sourceType };
}
