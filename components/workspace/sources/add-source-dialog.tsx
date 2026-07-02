"use client";

import {
  Cancel01Icon,
  ClipboardIcon,
  CloudUploadIcon,
  File01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useMutation } from "convex/react";
import type React from "react";
import { useEffect, useRef, useState } from "react";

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
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  FILE_UPLOAD_ACCEPT,
  MAX_PASTED_TEXT_CHARS,
  validateFileSource,
} from "@/convex/source_policy";
import { formatFileSize } from "@/lib/sources/format";
import { cn } from "@/lib/utils";

type AddSourceTab = "upload" | "paste";

interface AddSourceDialogProps {
  initialTab?: AddSourceTab;
  notebookId: Id<"notebooks">;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}

const numberFormatter = new Intl.NumberFormat("en-US");

function fileKey(file: File): string {
  return `${file.name}-${file.size}-${file.lastModified}`;
}

function isSameFile(a: File, b: File): boolean {
  return fileKey(a) === fileKey(b);
}

function SelectedFileRow({
  file,
  onClear,
}: {
  file: File;
  onClear: () => void;
}): React.ReactElement {
  return (
    <div className="flex items-center gap-3 rounded-xl border bg-muted/30 px-3 py-2.5">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-md border bg-background text-muted-foreground">
        <HugeiconsIcon aria-hidden="true" icon={File01Icon} strokeWidth={2} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium text-sm">{file.name}</p>
        <p className="text-muted-foreground text-xs">
          {formatFileSize(file.size)}
        </p>
      </div>
      <Button
        aria-label="Remove file"
        onClick={onClear}
        size="icon-sm"
        type="button"
        variant="ghost"
      >
        <HugeiconsIcon aria-hidden="true" icon={Cancel01Icon} strokeWidth={2} />
      </Button>
    </div>
  );
}

export function AddSourceDialog({
  initialTab = "upload",
  notebookId,
  onOpenChange,
  open,
}: AddSourceDialogProps): React.ReactElement {
  const generateUploadUrl = useMutation(api.files.generateUploadUrl);
  const createFileSource = useMutation(api.files.createFileSource);
  const createPastedText = useMutation(api.sources.createPastedText);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<AddSourceTab>("upload");
  const [files, setFiles] = useState<File[]>([]);
  const [pasteTitle, setPasteTitle] = useState("");
  const [text, setText] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }

    setTab(initialTab);
    setFiles([]);
    setPasteTitle("");
    setText("");
    setIsDragging(false);
    setError(null);
    setIsPending(false);
  }, [initialTab, open]);

  function addFiles(incoming: FileList | File[] | null | undefined) {
    if (!incoming || incoming.length === 0) {
      return;
    }

    const candidates = [...incoming];
    const valid: File[] = [];
    let firstError: string | null = null;

    for (const candidate of candidates) {
      const result = validateFileSource({
        contentType: candidate.type,
        fileName: candidate.name,
        size: candidate.size,
      });

      if (!result.ok) {
        if (firstError === null) {
          firstError = `${candidate.name}: ${result.message}`;
        }
        continue;
      }

      valid.push(candidate);
    }

    setFiles((current) => {
      const next = [...current];

      for (const candidate of valid) {
        if (next.some((existing) => isSameFile(existing, candidate))) {
          continue;
        }

        next.push(candidate);
      }

      return next;
    });

    if (firstError !== null) {
      setError(firstError);
      return;
    }

    setError(null);
  }

  function removeFile(fileToRemove: File) {
    setFiles((current) =>
      current.filter((item) => !isSameFile(item, fileToRemove))
    );
  }

  function handleDrop(event: React.DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    setIsDragging(false);
    addFiles(event.dataTransfer.files);
  }

  async function uploadFile(file: File): Promise<void> {
    const uploadUrl = await generateUploadUrl();
    const response = await fetch(uploadUrl, {
      body: file,
      headers: { "Content-Type": file.type || "application/octet-stream" },
      method: "POST",
    });

    if (!response.ok) {
      throw new Error("Upload failed. Please try again.");
    }

    const { storageId } = (await response.json()) as {
      storageId: Id<"_storage">;
    };

    await createFileSource({
      fileName: file.name,
      notebookId,
      storageId,
    });
  }

  async function handleUploadSubmit() {
    if (files.length === 0) {
      setError("Choose a file to upload.");
      return;
    }

    setError(null);
    setIsPending(true);

    const failedFiles: File[] = [];
    const failureMessages: string[] = [];
    const validFiles: File[] = [];

    try {
      for (const file of files) {
        const result = validateFileSource({
          contentType: file.type,
          fileName: file.name,
          size: file.size,
        });

        if (!result.ok) {
          failedFiles.push(file);
          failureMessages.push(`${file.name}: ${result.message}`);
          continue;
        }

        validFiles.push(file);
      }

      const uploadResults = await Promise.allSettled(
        validFiles.map((file) => uploadFile(file))
      );

      for (let index = 0; index < uploadResults.length; index += 1) {
        const uploadResult = uploadResults[index];
        if (uploadResult.status === "fulfilled") {
          continue;
        }

        const file = validFiles[index];
        const submitError = uploadResult.reason;
        failedFiles.push(file);
        failureMessages.push(
          submitError instanceof Error
            ? `${file.name}: ${submitError.message}`
            : `${file.name}: Could not add source.`
        );
      }

      if (failedFiles.length === 0) {
        onOpenChange(false);
        return;
      }

      setFiles(failedFiles);
      setError(failureMessages.join(" "));
    } finally {
      setIsPending(false);
    }
  }

  async function handlePasteSubmit() {
    const trimmed = text.trim();

    if (trimmed.length === 0) {
      setError("Paste some text to add a source.");
      return;
    }

    if (trimmed.length > MAX_PASTED_TEXT_CHARS) {
      setError("Pasted text is longer than the 100,000 character limit.");
      return;
    }

    setError(null);
    setIsPending(true);

    try {
      await createPastedText({
        notebookId,
        text: trimmed,
        title: pasteTitle,
      });

      onOpenChange(false);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Could not add source."
      );
    } finally {
      setIsPending(false);
    }
  }

  const canSubmit =
    tab === "upload" ? files.length > 0 : text.trim().length > 0;
  const submitLabel =
    tab === "upload" && files.length > 1
      ? `Add ${numberFormatter.format(files.length)} sources`
      : "Add source";

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogPopup className="max-h-[calc(100dvh-2rem)] max-w-xl overflow-hidden max-sm:max-h-[calc(100dvh-3rem)]">
        <DialogHeader>
          <DialogTitle>Add source</DialogTitle>
          <DialogDescription>
            Upload a document or paste text. Sources are processed before they
            can be used in chat.
          </DialogDescription>
        </DialogHeader>
        <Tabs
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
          onValueChange={(value) => {
            setTab(value as AddSourceTab);
            setError(null);
          }}
          value={tab}
        >
          <DialogPanel className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden">
            <TabsList className="w-full">
              <TabsTab value="upload">
                <HugeiconsIcon
                  aria-hidden="true"
                  icon={CloudUploadIcon}
                  strokeWidth={2}
                />
                Upload file
              </TabsTab>
              <TabsTab value="paste">
                <HugeiconsIcon
                  aria-hidden="true"
                  icon={ClipboardIcon}
                  strokeWidth={2}
                />
                Paste text
              </TabsTab>
            </TabsList>

            <TabsPanel className="flex flex-col gap-4" value="upload">
              {files.length > 0 ? (
                <div className="flex max-h-[min(40vh,16rem)] flex-col gap-2 overflow-y-auto">
                  {files.map((file) => (
                    <SelectedFileRow
                      file={file}
                      key={fileKey(file)}
                      onClear={() => removeFile(file)}
                    />
                  ))}
                </div>
              ) : null}
              <button
                className={cn(
                  "flex flex-col items-center justify-center gap-2 rounded-xl border border-border border-dashed px-6 py-10 text-center transition-colors hover:bg-accent/40",
                  isDragging && "border-primary bg-accent/40",
                  files.length > 0 && "py-6"
                )}
                onClick={() => fileInputRef.current?.click()}
                onDragLeave={(event) => {
                  event.preventDefault();
                  setIsDragging(false);
                }}
                onDragOver={(event) => {
                  event.preventDefault();
                  setIsDragging(true);
                }}
                onDrop={handleDrop}
                type="button"
              >
                <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <HugeiconsIcon
                    aria-hidden="true"
                    icon={CloudUploadIcon}
                    strokeWidth={2}
                  />
                </span>
                <span className="font-medium text-sm">
                  {files.length > 0
                    ? "Add more files"
                    : "Drag and drop or click to choose"}
                </span>
                <span className="text-muted-foreground text-xs">
                  PDF, TXT, Markdown, or DOCX up to 25 MB
                </span>
              </button>
              <input
                accept={FILE_UPLOAD_ACCEPT}
                className="sr-only"
                multiple
                onChange={(event) => {
                  addFiles(event.target.files);

                  if (fileInputRef.current) {
                    fileInputRef.current.value = "";
                  }
                }}
                ref={fileInputRef}
                tabIndex={-1}
                type="file"
              />
            </TabsPanel>

            <TabsPanel className="flex flex-col gap-4" value="paste">
              <Field name="paste-title">
                <FieldLabel htmlFor="paste-title">Title</FieldLabel>
                <Input
                  id="paste-title"
                  onChange={(event) => setPasteTitle(event.target.value)}
                  placeholder="Untitled source"
                  value={pasteTitle}
                />
              </Field>
              <Field name="paste-text">
                <FieldLabel htmlFor="paste-text">Text</FieldLabel>
                <Textarea
                  className="**:data-[slot=textarea]:max-h-[min(40vh,20rem)] **:data-[slot=textarea]:overflow-y-auto"
                  id="paste-text"
                  onChange={(event) => setText(event.target.value)}
                  placeholder="Paste the text you want to use as a source..."
                  rows={8}
                  value={text}
                />
                <FieldDescription>
                  {numberFormatter.format(text.length)} /{" "}
                  {numberFormatter.format(MAX_PASTED_TEXT_CHARS)} characters
                </FieldDescription>
              </Field>
            </TabsPanel>

            {error ? (
              <p className="text-destructive-foreground text-sm">{error}</p>
            ) : null}
          </DialogPanel>
          <DialogFooter>
            <DialogClose render={<Button variant="ghost" />}>
              Cancel
            </DialogClose>
            <Button
              disabled={!canSubmit}
              loading={isPending}
              onClick={
                tab === "upload" ? handleUploadSubmit : handlePasteSubmit
              }
              type="button"
            >
              {submitLabel}
            </Button>
          </DialogFooter>
        </Tabs>
      </DialogPopup>
    </Dialog>
  );
}
