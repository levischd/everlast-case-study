"use client";

import type { FunctionReturnType } from "convex/server";
import type React from "react";

import { SourceStatusBadge } from "@/components/workspace/sources/source-status-badge";
import type { api } from "@/convex/_generated/api";
import { formatFileSize } from "@/lib/sources/format";

import { SourceIcon } from "../source-icon";

type ViewerPayload = FunctionReturnType<typeof api.source_viewer.getViewer>;

const SOURCE_TYPE_LABELS: Record<string, string> = {
  docx: "DOCX",
  markdown: "Markdown",
  pasted_text: "Pasted text",
  pdf: "PDF",
  txt: "TXT",
};

interface SourceViewerHeaderProps {
  citationLabel?: string;
  source: ViewerPayload["source"];
}

export function SourceViewerHeader({
  citationLabel,
  source,
}: SourceViewerHeaderProps): React.ReactElement {
  let sizeLabel: string | null = null;

  if (typeof source.fileSizeBytes === "number") {
    sizeLabel = formatFileSize(source.fileSizeBytes);
  } else if (typeof source.extractedWordCount === "number") {
    sizeLabel = `${new Intl.NumberFormat("en-US").format(
      source.extractedWordCount
    )} ${source.extractedWordCount === 1 ? "word" : "words"}`;
  }

  return (
    <div className="flex min-w-0 flex-col gap-3 pe-10">
      <div className="flex items-start gap-3">
        <SourceIcon className="size-9" sourceType={source.sourceType} />
        <div className="min-w-0 flex-1">
          <h2 className="break-words font-semibold text-base leading-snug">
            {source.title}
          </h2>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-muted-foreground text-xs">
            <span>
              {SOURCE_TYPE_LABELS[source.sourceType] ?? source.sourceType}
            </span>
            {sizeLabel ? <span>{sizeLabel}</span> : null}
            <SourceStatusBadge status={source.status} />
          </div>
        </div>
      </div>
      {citationLabel ? (
        <p className="text-muted-foreground text-xs">
          Referenced as{" "}
          <span className="font-medium text-foreground">{citationLabel}</span>
        </p>
      ) : null}
    </div>
  );
}
