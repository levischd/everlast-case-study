"use client";

import { TextAnimate } from "@/components/ui/text-animate";
import { cn } from "@/lib/utils";

import { StreamingIndicator } from "./streaming-indicator";

export interface ReasoningStatusProps {
  className?: string;
  heading?: string | null;
}

export function ReasoningStatus({ className, heading }: ReasoningStatusProps) {
  return (
    <div className={cn("flex items-center gap-4", className)}>
      <StreamingIndicator />
      {heading ? (
        <TextAnimate
          accessible={false}
          animation="blurInUp"
          as="span"
          by="word"
          className="text-muted-foreground text-sm leading-snug"
          duration={0.35}
          startOnView={false}
        >
          {heading}
        </TextAnimate>
      ) : null}
    </div>
  );
}
