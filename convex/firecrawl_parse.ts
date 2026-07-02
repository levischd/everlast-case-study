import { z } from "zod";

import type { Id } from "./_generated/dataModel";

const firecrawlResponseSchema = z.object({
  markdown: z.string(),
});

export type FirecrawlParseResult =
  | { ok: true; text: string }
  | { errorCode: string; errorMessage: string; ok: false };

export interface StoredFileBlob {
  arrayBuffer: () => Promise<ArrayBuffer>;
}

export interface FirecrawlDocumentParser {
  parse: (
    file: {
      contentType?: string;
      data: Uint8Array;
      filename: string;
    },
    options: {
      formats: ["markdown"];
    }
  ) => Promise<{
    markdown?: unknown;
  }>;
}

export interface FirecrawlParseRuntime {
  apiKey?: string;
  createParser: (apiKey: string) => FirecrawlDocumentParser;
  getStoredBlob: (storageId: Id<"_storage">) => Promise<StoredFileBlob | null>;
}

export async function parseStoredSourceFile(
  args: {
    contentType?: string;
    fileName: string;
    storageId: Id<"_storage">;
  },
  runtime: FirecrawlParseRuntime
): Promise<FirecrawlParseResult> {
  try {
    const blob = await runtime.getStoredBlob(args.storageId);

    if (blob === null) {
      return {
        errorCode: "storage_upload_failed",
        errorMessage: "Uploaded file could not be found.",
        ok: false,
      };
    }

    if (!runtime.apiKey) {
      return {
        errorCode: "firecrawl_not_configured",
        errorMessage: "Firecrawl is not configured for document parsing.",
        ok: false,
      };
    }

    const parser = runtime.createParser(runtime.apiKey);
    const document = await parser.parse(
      {
        contentType: args.contentType,
        data: new Uint8Array(await blob.arrayBuffer()),
        filename: args.fileName,
      },
      {
        formats: ["markdown"],
      }
    );

    const response = firecrawlResponseSchema.safeParse(document);

    if (!response.success) {
      return {
        errorCode: "firecrawl_parse_failed",
        errorMessage: "Firecrawl did not return parsed text for this source.",
        ok: false,
      };
    }

    return {
      ok: true,
      text: response.data.markdown,
    };
  } catch {
    return {
      errorCode: "firecrawl_parse_failed",
      errorMessage: "Firecrawl could not parse this source. Try again later.",
      ok: false,
    };
  }
}
