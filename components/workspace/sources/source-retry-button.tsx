"use client";

import { ReloadIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useMutation } from "convex/react";
import type React from "react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

export function SourceRetryButton({
  className,
  sourceId,
}: {
  className?: string;
  sourceId: Id<"sources">;
}): React.ReactElement {
  const retrySource = useMutation(api.sources.retry);
  const [isRetrying, setIsRetrying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleRetry(event: React.MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    setError(null);
    setIsRetrying(true);

    try {
      await retrySource({ sourceId });
    } catch (mutationError) {
      setError(
        mutationError instanceof Error
          ? mutationError.message
          : "Could not retry source."
      );
    } finally {
      setIsRetrying(false);
    }
  }

  return (
    <Button
      className={className}
      loading={isRetrying}
      onClick={handleRetry}
      size="xs"
      title={error ?? undefined}
      type="button"
      variant="outline"
    >
      <HugeiconsIcon aria-hidden="true" icon={ReloadIcon} strokeWidth={2} />
      Retry
    </Button>
  );
}
