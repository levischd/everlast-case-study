"use client";

import { useMutation } from "convex/react";
import type React from "react";
import { useState } from "react";

import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";

import type { SourceListItem } from "./types";

interface DeleteSourceDialogProps {
  onDeleted?: () => void;
  onOpenChange?: (open: boolean) => void;
  open?: boolean;
  source: SourceListItem;
  trigger?: React.ReactElement;
}

export function DeleteSourceDialog({
  onDeleted,
  onOpenChange,
  open,
  source,
  trigger,
}: DeleteSourceDialogProps): React.ReactElement {
  const removeSource = useMutation(api.sources.remove);
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  async function handleDelete() {
    setError(null);
    setIsPending(true);

    try {
      await removeSource({ sourceId: source._id });
      onDeleted?.();
      onOpenChange?.(false);
    } catch (mutationError) {
      setError(
        mutationError instanceof Error
          ? mutationError.message
          : "Could not delete source."
      );
    } finally {
      setIsPending(false);
    }
  }

  return (
    <AlertDialog onOpenChange={onOpenChange} open={open}>
      {trigger ? <AlertDialogTrigger render={trigger} /> : null}
      <AlertDialogPopup>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete source?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently removes &ldquo;{source.title}&rdquo;, its file,
            chunks, and embeddings from this notebook.
          </AlertDialogDescription>
          {error ? (
            <p className="text-destructive-foreground text-sm">{error}</p>
          ) : null}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogClose render={<Button variant="ghost" />}>
            Cancel
          </AlertDialogClose>
          <Button
            loading={isPending}
            onClick={handleDelete}
            type="button"
            variant="destructive"
          >
            Delete source
          </Button>
        </AlertDialogFooter>
      </AlertDialogPopup>
    </AlertDialog>
  );
}
