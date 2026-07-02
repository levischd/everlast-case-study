"use client";

import { ChevronDownIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import type { MyUIMessage } from "@/lib/ai/messages";
import { cn } from "@/lib/utils";

type RetrievalToolPart = Extract<
  MyUIMessage["parts"][number],
  {
    type:
      | "tool-search"
      | "tool-expandChunk"
      | "tool-listSources"
      | "tool-readChunkRange";
  }
>;

export interface RetrievalActivityProps {
  className?: string;
  parts: RetrievalToolPart[];
}

function summarizeSearchPart(
  part: Extract<RetrievalToolPart, { type: "tool-search" }>
): string {
  if (part.state === "output-available") {
    return `Searched sources — ${part.output.resultCount} result${part.output.resultCount === 1 ? "" : "s"}`;
  }

  if (part.state === "output-error") {
    return `Search failed: ${part.errorText}`;
  }

  if (part.state === "output-denied") {
    return "Search was denied.";
  }

  if (part.state === "input-available" && part.input?.query) {
    return `Searching sources for "${part.input.query}"...`;
  }

  return "Searching sources...";
}

function summarizeExpandChunkPart(
  part: Extract<RetrievalToolPart, { type: "tool-expandChunk" }>
): string {
  if (part.state === "output-available") {
    return `Read nearby context — ${part.output.resultCount} chunk${part.output.resultCount === 1 ? "" : "s"}`;
  }

  if (part.state === "output-error") {
    return `Context expansion failed: ${part.errorText}`;
  }

  if (part.state === "output-denied") {
    return "Context expansion was denied.";
  }

  return "Reading nearby context...";
}

function summarizeListSourcesPart(
  part: Extract<RetrievalToolPart, { type: "tool-listSources" }>
): string {
  if (part.state === "output-available") {
    return `Listed sources — ${part.output.resultCount} ready`;
  }

  if (part.state === "output-error") {
    return `Listing sources failed: ${part.errorText}`;
  }

  if (part.state === "output-denied") {
    return "Listing sources was denied.";
  }

  return "Listing notebook sources...";
}

function summarizeReadChunkRangePart(
  part: Extract<RetrievalToolPart, { type: "tool-readChunkRange" }>
): string {
  if (part.state === "output-available") {
    return `Read section — ${part.output.resultCount} chunk${part.output.resultCount === 1 ? "" : "s"} (${part.output.startIndex}–${part.output.endIndex})`;
  }

  if (part.state === "output-error") {
    return `Section read failed: ${part.errorText}`;
  }

  if (part.state === "output-denied") {
    return "Section read was denied.";
  }

  return "Reading source section...";
}

function summarizeToolPart(part: RetrievalToolPart): string {
  switch (part.type) {
    case "tool-search": {
      return summarizeSearchPart(part);
    }
    case "tool-expandChunk": {
      return summarizeExpandChunkPart(part);
    }
    case "tool-listSources": {
      return summarizeListSourcesPart(part);
    }
    case "tool-readChunkRange": {
      return summarizeReadChunkRangePart(part);
    }
    default: {
      return "Retrieving sources...";
    }
  }
}

function isRetrievalToolPart(
  part: MyUIMessage["parts"][number]
): part is RetrievalToolPart {
  return (
    part.type === "tool-search" ||
    part.type === "tool-expandChunk" ||
    part.type === "tool-listSources" ||
    part.type === "tool-readChunkRange"
  );
}

export function collectRetrievalToolParts(
  message: MyUIMessage
): RetrievalToolPart[] {
  return message.parts.filter(isRetrievalToolPart);
}

export function RetrievalActivity({
  className,
  parts,
}: RetrievalActivityProps) {
  if (parts.length === 0) {
    return null;
  }

  return (
    <Collapsible className={cn("rounded-lg border bg-muted/40", className)}>
      <CollapsibleTrigger className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-muted-foreground text-xs transition-colors hover:text-foreground">
        <span>Source retrieval ({parts.length})</span>
        <HugeiconsIcon
          className="size-3.5 shrink-0 transition-transform in-data-panel-open:rotate-180"
          icon={ChevronDownIcon}
          strokeWidth={2}
        />
      </CollapsibleTrigger>
      <CollapsiblePanel>
        <ul className="space-y-1 border-t px-3 py-2 text-muted-foreground text-xs">
          {parts.map((part) => (
            <li key={part.toolCallId}>{summarizeToolPart(part)}</li>
          ))}
        </ul>
      </CollapsiblePanel>
    </Collapsible>
  );
}
