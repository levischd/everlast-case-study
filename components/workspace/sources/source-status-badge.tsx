import {
  Alert02Icon,
  Clock01Icon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type React from "react";

import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";

import type { SourceStatus } from "./types";

type BadgeVariant = React.ComponentProps<typeof Badge>["variant"];

const STATUS_LABEL: Record<SourceStatus, string> = {
  chunking: "Chunking",
  embedding: "Embedding",
  extracting: "Extracting",
  failed: "Failed",
  queued: "Queued",
  ready: "Ready",
};

const STATUS_VARIANT: Record<SourceStatus, BadgeVariant> = {
  chunking: "info",
  embedding: "info",
  extracting: "info",
  failed: "error",
  queued: "secondary",
  ready: "success",
};

function StatusIcon({
  status,
}: {
  status: SourceStatus;
}): React.ReactElement | null {
  switch (status) {
    case "queued": {
      return (
        <HugeiconsIcon aria-hidden="true" icon={Clock01Icon} strokeWidth={2} />
      );
    }
    case "extracting":
    case "chunking":
    case "embedding": {
      return <Spinner />;
    }
    case "ready": {
      return (
        <HugeiconsIcon aria-hidden="true" icon={Tick02Icon} strokeWidth={2} />
      );
    }
    case "failed": {
      return (
        <HugeiconsIcon aria-hidden="true" icon={Alert02Icon} strokeWidth={2} />
      );
    }
    default: {
      status satisfies never;
      return null;
    }
  }
}

export function SourceStatusBadge({
  status,
}: {
  status: SourceStatus;
}): React.ReactElement {
  return (
    <Badge variant={STATUS_VARIANT[status]}>
      <StatusIcon status={status} />
      {STATUS_LABEL[status]}
    </Badge>
  );
}
