"use client";

import { useQuery } from "convex/react";
import type React from "react";

import {
  Sheet,
  SheetDescription,
  SheetHeader,
  SheetPopup,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { SourceRetryButton } from "@/components/workspace/sources/source-retry-button";
import { api } from "@/convex/_generated/api";

import { SourceViewerScrollPanel } from "./source-viewer-body";
import { useSourceViewer } from "./source-viewer-context";
import { SourceViewerHeader } from "./source-viewer-header";

function ViewerSkeleton(): React.ReactElement {
  return (
    <div className="flex flex-col gap-4 px-6 py-4">
      <Skeleton className="h-6 w-2/3" />
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="h-32 w-full" />
    </div>
  );
}

export function SourceViewerSheet(): React.ReactElement {
  const { closeViewer, state } = useSourceViewer();

  const viewer = useQuery(
    api.source_viewer.getViewer,
    state.open && state.sourceId
      ? {
          chunkId: state.chunkId,
          sourceId: state.sourceId,
        }
      : "skip"
  );

  const fullText = viewer?.kind === "ready" ? viewer.fullText : "";
  const copyPassageText =
    viewer?.kind === "ready" && viewer.highlight
      ? fullText.slice(
          viewer.highlight.characterStart,
          viewer.highlight.characterEnd
        )
      : undefined;

  return (
    <Sheet
      onOpenChange={(open) => {
        if (!open) {
          closeViewer();
        }
      }}
      open={state.open}
    >
      <SheetPopup
        className="h-full max-w-2xl self-stretch"
        side="right"
        variant="inset"
      >
        <SheetHeader>
          {viewer ? (
            <SourceViewerHeader
              citationLabel={state.citationLabel}
              source={viewer.source}
            />
          ) : (
            <div className="flex flex-col gap-2 pe-10">
              <SheetTitle>Source viewer</SheetTitle>
              <SheetDescription>Loading source details...</SheetDescription>
            </div>
          )}
        </SheetHeader>

        {viewer === undefined ? <ViewerSkeleton /> : null}

        {viewer?.kind === "processing" ? (
          <div className="px-6 py-8 text-muted-foreground text-sm">
            Source is still processing. Try again once ingestion finishes.
          </div>
        ) : null}

        {viewer?.kind === "failed" ? (
          <div className="flex flex-col gap-4 px-6 py-8">
            <p className="text-destructive-foreground text-sm">
              {viewer.errorMessage ??
                "This source failed during processing and cannot be viewed."}
            </p>
            {state.sourceId ? (
              <SourceRetryButton sourceId={state.sourceId} />
            ) : null}
          </div>
        ) : null}

        {viewer?.kind === "ready" ? (
          <SourceViewerScrollPanel
            copyPassageText={copyPassageText}
            fullText={viewer.fullText}
            highlight={viewer.highlight}
          />
        ) : null}
      </SheetPopup>
    </Sheet>
  );
}
