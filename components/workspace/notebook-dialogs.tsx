"use client";

import { useMutation } from "convex/react";
import type React from "react";
import { useEffect, useState } from "react";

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
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { api } from "@/convex/_generated/api";

import type { NotebookSummary } from "./types";

interface NotebookFormDialogProps {
  mode: "create" | "rename";
  notebook?: NotebookSummary;
  onCreated?: (notebookId: NotebookSummary["_id"]) => void;
  onOpenChange?: (open: boolean) => void;
  open?: boolean;
  trigger?: React.ReactElement;
}

export function NotebookFormDialog({
  mode,
  notebook,
  onCreated,
  onOpenChange,
  open,
  trigger,
}: NotebookFormDialogProps): React.ReactElement {
  const createNotebook = useMutation(api.notebooks.create);
  const updateNotebook = useMutation(api.notebooks.update);
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const isRename = mode === "rename";

  useEffect(() => {
    if (open === false) {
      return;
    }

    setTitle(isRename ? (notebook?.title ?? "") : "");
    setError(null);
  }, [isRename, notebook?.title, open]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsPending(true);

    try {
      if (isRename) {
        if (!notebook) {
          throw new Error("Notebook not found.");
        }

        await updateNotebook({
          notebookId: notebook._id,
          title,
        });
      } else {
        const result = await createNotebook({
          title: title.trim() || undefined,
        });
        onCreated?.(result.notebookId);
      }

      onOpenChange?.(false);
    } catch (mutationError) {
      setError(
        mutationError instanceof Error
          ? mutationError.message
          : "Could not save notebook."
      );
    } finally {
      setIsPending(false);
    }
  }

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      {trigger ? <DialogTrigger render={trigger} /> : null}
      <DialogPopup>
        <DialogHeader>
          <DialogTitle>
            {isRename ? "Rename notebook" : "Create notebook"}
          </DialogTitle>
          <DialogDescription>
            {isRename
              ? "Give this research space a clear working title."
              : "Start a focused workspace for one topic or source set."}
          </DialogDescription>
        </DialogHeader>
        <form className="contents" onSubmit={handleSubmit}>
          <DialogPanel>
            <Field invalid={!!error} name="notebook-title">
              <FieldLabel htmlFor="notebook-title">Notebook title</FieldLabel>
              <Input
                autoFocus
                id="notebook-title"
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Untitled notebook"
                value={title}
              />
              <FieldError match={!!error}>{error}</FieldError>
            </Field>
          </DialogPanel>
          <DialogFooter>
            <DialogClose render={<Button variant="ghost" />}>
              Cancel
            </DialogClose>
            <Button loading={isPending} type="submit">
              {isRename ? "Save name" : "Create notebook"}
            </Button>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  );
}

interface DeleteNotebookDialogProps {
  notebook: NotebookSummary;
  onDeleted?: () => void;
  onOpenChange?: (open: boolean) => void;
  open?: boolean;
  trigger?: React.ReactElement;
}

export function DeleteNotebookDialog({
  notebook,
  onDeleted,
  onOpenChange,
  open,
  trigger,
}: DeleteNotebookDialogProps): React.ReactElement {
  const removeNotebook = useMutation(api.notebooks.remove);
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  async function handleDelete() {
    setError(null);
    setIsPending(true);

    try {
      await removeNotebook({ notebookId: notebook._id });
      onDeleted?.();
      onOpenChange?.(false);
    } catch (mutationError) {
      setError(
        mutationError instanceof Error
          ? mutationError.message
          : "Could not delete notebook."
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
          <AlertDialogTitle>Delete notebook?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently removes &ldquo;{notebook.title}&rdquo; and all of
            its sources, chats, and notes.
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
            Delete notebook
          </Button>
        </AlertDialogFooter>
      </AlertDialogPopup>
    </AlertDialog>
  );
}
