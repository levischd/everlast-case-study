"use client";

import { FileIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useQuery } from "convex/react";
import type React from "react";

import { Badge } from "@/components/ui/badge";
import {
  PreviewCard,
  PreviewCardPopup,
  PreviewCardTrigger,
} from "@/components/ui/preview-card";
import { useSourceViewer } from "@/components/workspace/sources/viewer";
import { api } from "@/convex/_generated/api";
import type { CitationMetadata } from "@/lib/ai/messages";
import { formatFileSize } from "@/lib/sources/format";
import { cn } from "@/lib/utils";

import { SourceIcon } from "./source-icon";

interface SourceCitationBadgeProps {
  citation: CitationMetadata;
  className?: string;
}

const SOURCE_TYPE_LABELS: Record<string, string> = {
  file: "File",
  pasted_text: "Pasted text",
};

export function SourceCitationBadge({
  citation,
  className,
}: SourceCitationBadgeProps): React.ReactElement {
  const { openViewer } = useSourceViewer();
  const source = useQuery(api.sources.get, {
    sourceId: citation.sourceId,
  });

  function handleOpenViewer(event: React.MouseEvent | React.KeyboardEvent) {
    event.preventDefault();
    event.stopPropagation();
    openViewer({
      chunkId: citation.chunkId,
      citationLabel: citation.label,
      sourceId: citation.sourceId,
    });
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Enter" || event.key === " ") {
      handleOpenViewer(event);
    }
  }

  let sourceSize: string | null = null;

  if (source) {
    if (typeof source.fileSizeBytes === "number") {
      sourceSize = formatFileSize(source.fileSizeBytes);
    } else if (typeof source.extractedWordCount === "number") {
      sourceSize = `${new Intl.NumberFormat("en-US").format(
        source.extractedWordCount
      )} ${source.extractedWordCount === 1 ? "word" : "words"}`;
    }
  }

  return (
    <PreviewCard>
      <PreviewCardTrigger
        render={
          <Badge
            className={cn(
              "inline-flex max-w-full cursor-pointer align-baseline rounded-full px-2 py-0.5 text-[0.72rem] leading-none transition-[text-decoration] hover:underline",
              className
            )}
            onClick={handleOpenViewer}
            onKeyDown={handleKeyDown}
            render={
              <button
                aria-label={`Open source ${citation.label}`}
                type="button"
              />
            }
            variant="secondary"
          />
        }
      >
        {citation.label}
      </PreviewCardTrigger>
      <PreviewCardPopup align="start" className="overflow-hidden">
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1 overflow-hidden">
              <button
                className="cursor-pointer break-words text-left font-medium text-sm leading-snug transition-[text-decoration] hover:underline"
                onClick={handleOpenViewer}
                onKeyDown={handleKeyDown}
                type="button"
              >
                {source?.title ?? citation.label}
              </button>
            </div>
            {source ? (
              <SourceIcon
                className="size-8 shrink-0 rounded-md"
                sourceType={source.sourceType}
              />
            ) : (
              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-border/60 bg-muted/40 text-muted-foreground">
                <HugeiconsIcon
                  aria-hidden="true"
                  className="size-4"
                  icon={FileIcon}
                  strokeWidth={2}
                />
              </span>
            )}
          </div>
          <p className="line-clamp-3 overflow-hidden break-words text-muted-foreground text-xs leading-relaxed">
            &ldquo;{citation.quotePreview}&rdquo;
          </p>
          <div className="flex min-w-0 flex-wrap items-center gap-3 text-muted-foreground text-xs">
            <div className="flex items-center gap-1">
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-blue-500"
              />
              <span>
                {source
                  ? (SOURCE_TYPE_LABELS[source.sourceType] ?? source.sourceType)
                  : "..."}
              </span>
            </div>
            {sourceSize ? <span>{sourceSize}</span> : null}
          </div>
        </div>
      </PreviewCardPopup>
    </PreviewCard>
  );
}
