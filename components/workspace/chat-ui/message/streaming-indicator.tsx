"use client";

import { Grid } from "ldrs/react";

import "ldrs/react/Grid.css";

import { cn } from "@/lib/utils";

export interface StreamingIndicatorProps {
  className?: string;
}

export function StreamingIndicator({ className }: StreamingIndicatorProps) {
  return (
    <output
      aria-label="Generating response"
      className={cn("flex items-center py-1 text-foreground", className)}
    >
      <Grid color="currentColor" size="32" speed="1.5" />
    </output>
  );
}
