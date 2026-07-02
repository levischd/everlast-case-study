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

import type { ConversationSummary } from "./types";

interface DeleteConversationDialogProps {
  conversation: ConversationSummary;
  onDeleted?: () => void;
  onOpenChange?: (open: boolean) => void;
  open?: boolean;
  trigger?: React.ReactElement;
}

export function DeleteConversationDialog({
  conversation,
  onDeleted,
  onOpenChange,
  open,
  trigger,
}: DeleteConversationDialogProps): React.ReactElement {
  const removeConversation = useMutation(api.conversations.remove);
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const title = conversation.title?.trim() || "New chat";

  async function handleDelete() {
    setError(null);
    setIsPending(true);

    try {
      await removeConversation({ threadId: conversation._id });
      onDeleted?.();
      onOpenChange?.(false);
    } catch (mutationError) {
      setError(
        mutationError instanceof Error
          ? mutationError.message
          : "Could not delete chat."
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
          <AlertDialogTitle>Delete chat?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently removes &ldquo;{title}&rdquo; and its messages.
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
            Delete chat
          </Button>
        </AlertDialogFooter>
      </AlertDialogPopup>
    </AlertDialog>
  );
}
