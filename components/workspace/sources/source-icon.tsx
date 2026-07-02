import { ClipboardIcon, FileIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type React from "react";

import { cn } from "@/lib/utils";

import type { SourceType } from "./types";

export function SourceIcon({
  className,
  sourceType,
}: {
  className?: string;
  sourceType: SourceType;
}): React.ReactElement {
  const icon = sourceType === "pasted_text" ? ClipboardIcon : FileIcon;

  return (
    <span
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground",
        className
      )}
    >
      <HugeiconsIcon
        aria-hidden="true"
        className="size-4"
        icon={icon}
        strokeWidth={2}
      />
    </span>
  );
}
