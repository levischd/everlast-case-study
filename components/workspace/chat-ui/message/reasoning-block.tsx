"use client";

import { AiBrainIcon, ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useEffect, useState } from "react";

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

export interface ReasoningBlockProps {
  className?: string;
  defaultOpen?: boolean;
  isStreaming?: boolean;
  text: string;
}

export function ReasoningBlock({
  className,
  defaultOpen = false,
  isStreaming = false,
  text,
}: ReasoningBlockProps) {
  const [open, setOpen] = useState(defaultOpen || isStreaming);

  useEffect(() => {
    if (isStreaming) {
      setOpen(true);
    }
  }, [isStreaming]);

  return (
    <Collapsible
      className={cn("flex flex-col rounded-xl border bg-muted/40", className)}
      onOpenChange={setOpen}
      open={open}
    >
      <CollapsibleTrigger
        className={cn(
          "flex items-center justify-between gap-2 px-3 py-2 text-left text-muted-foreground text-sm transition-colors hover:text-foreground",
          open && "text-foreground"
        )}
      >
        <span className="flex items-center gap-2">
          <HugeiconsIcon
            className="size-3.5"
            icon={AiBrainIcon}
            strokeWidth={2}
          />
          <span className="font-medium">
            {isStreaming ? "Thinking..." : "Reasoning"}
          </span>
        </span>
        <HugeiconsIcon
          className={cn(
            "size-3.5 transition-transform",
            open ? "rotate-180" : "rotate-0"
          )}
          icon={ArrowDown01Icon}
          strokeWidth={2}
        />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="border-t px-3 py-2">
          <pre className="whitespace-pre-wrap break-words font-mono text-muted-foreground text-xs leading-relaxed">
            {text}
          </pre>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
