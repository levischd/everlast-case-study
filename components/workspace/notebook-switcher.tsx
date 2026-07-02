"use client";

import {
  PlusSignIcon,
  PencilEdit02Icon,
  SearchIcon,
  UnfoldMoreIcon,
  Delete02Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useRouter } from "next/navigation";
import type React from "react";
import { useRef, useState } from "react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Combobox,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxPopup,
  ComboboxTrigger,
  ComboboxValue,
} from "@/components/ui/combobox";
import {
  ContextMenu,
  ContextMenuItem,
  ContextMenuPopup,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { bindContextMenuAction } from "@/lib/context-menu-action-handlers";

import { DeleteNotebookDialog, NotebookFormDialog } from "./notebook-dialogs";
import type { NotebookSummary } from "./types";

const AVATAR_HUES = [220, 160, 280, 30, 340, 200, 120, 260];

type NotebookOption = NotebookSummary & {
  label: string;
  value: string;
};

interface NotebookSwitcherProps {
  activeNotebook?: NotebookSummary;
  notebooks: NotebookSummary[] | undefined;
}

function NotebookOptionRow({
  notebook,
}: {
  notebook: NotebookSummary;
}): React.ReactElement {
  let hash = 0;

  for (let index = 0; index < notebook._id.length; index += 1) {
    const codePoint = notebook._id.codePointAt(index) ?? 0;
    hash = Math.trunc(hash * 31 + codePoint);

    if (codePoint > 0xff_ff) {
      index += 1;
    }
  }

  const hue = AVATAR_HUES[Math.abs(hash) % AVATAR_HUES.length];
  const initials =
    notebook.title
      .trim()
      .split(/\s+/u)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "NB";

  return (
    <span className="flex items-center gap-2">
      <Avatar className="size-8">
        <AvatarFallback
          style={{
            backgroundColor: `hsl(${hue} 55% 42%)`,
            color: "white",
          }}
        >
          {initials}
        </AvatarFallback>
      </Avatar>
      <span className="flex min-w-0 flex-col text-left">
        <span className="truncate font-medium">{notebook.title}</span>
        <span className="truncate text-muted-foreground text-xs">
          {notebook.sourceCount} sources · {notebook.threadCount} chats
        </span>
      </span>
    </span>
  );
}

interface NotebookComboboxItemProps {
  notebook: NotebookOption;
  onBeforeMenuAction: () => void;
  onDelete: (notebook: NotebookSummary) => void;
  onRename: (notebook: NotebookSummary) => void;
}

function NotebookComboboxItem({
  notebook,
  onBeforeMenuAction,
  onDelete,
  onRename,
}: NotebookComboboxItemProps): React.ReactElement {
  return (
    <ContextMenu>
      <ComboboxItem className="py-1.5 [&>div]:min-w-0" value={notebook}>
        <ContextMenuTrigger className="min-w-0 w-full">
          <NotebookOptionRow notebook={notebook} />
        </ContextMenuTrigger>
      </ComboboxItem>
      <ContextMenuPopup>
        <ContextMenuItem
          {...bindContextMenuAction(() => onRename(notebook), {
            onBeforeAction: onBeforeMenuAction,
          })}
        >
          <HugeiconsIcon
            aria-hidden="true"
            icon={PencilEdit02Icon}
            strokeWidth={2}
          />
          Rename notebook
        </ContextMenuItem>
        <ContextMenuItem
          {...bindContextMenuAction(() => onDelete(notebook), {
            onBeforeAction: onBeforeMenuAction,
          })}
          variant="destructive"
        >
          <HugeiconsIcon
            aria-hidden="true"
            icon={Delete02Icon}
            strokeWidth={2}
          />
          Delete notebook
        </ContextMenuItem>
      </ContextMenuPopup>
    </ContextMenu>
  );
}

export function NotebookSwitcher({
  activeNotebook,
  notebooks,
}: NotebookSwitcherProps): React.ReactElement {
  const router = useRouter();
  const suppressNotebookSelectRef = useRef(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [actionNotebook, setActionNotebook] = useState<NotebookSummary | null>(
    null
  );
  const [isRenameOpen, setIsRenameOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const notebookOptions: NotebookOption[] = notebooks
    ? notebooks.map((notebook) => ({
        ...notebook,
        label: notebook.title,
        value: notebook._id,
      }))
    : [];

  const selectedNotebook: NotebookOption | null = activeNotebook
    ? (notebookOptions.find(
        (notebook) => notebook._id === activeNotebook._id
      ) ?? null)
    : null;

  function handleRename(notebook: NotebookSummary) {
    setActionNotebook(notebook);
    setIsRenameOpen(true);
  }

  function handleDelete(notebook: NotebookSummary) {
    setActionNotebook(notebook);
    setIsDeleteOpen(true);
  }

  function handleRenameOpenChange(open: boolean) {
    setIsRenameOpen(open);

    if (!open) {
      setActionNotebook(null);
    }
  }

  function handleDeleteOpenChange(open: boolean) {
    setIsDeleteOpen(open);

    if (!open) {
      setActionNotebook(null);
    }
  }

  function suppressNotebookSelectBriefly() {
    suppressNotebookSelectRef.current = true;
    window.setTimeout(() => {
      suppressNotebookSelectRef.current = false;
    }, 100);
  }

  if (notebooks === undefined) {
    return (
      <div className="flex flex-col gap-2">
        <Skeleton className="h-11 rounded-lg" />
      </div>
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Combobox
        isItemEqualToValue={(item, value) => item._id === value._id}
        itemToStringValue={(item) => item._id}
        items={notebookOptions}
        onValueChange={(notebook) => {
          if (suppressNotebookSelectRef.current) {
            return;
          }

          if (notebook && notebook._id !== activeNotebook?._id) {
            router.push(`/workspace/${notebook._id}/library`);
          }
        }}
        value={selectedNotebook}
      >
        <ComboboxTrigger
          render={
            <Button
              className="h-auto min-h-11 min-w-0 w-full justify-between py-1.5 font-normal sm:h-auto"
              variant="ghost"
            />
          }
        >
          <span className="min-w-0 flex-1 truncate text-left">
            <ComboboxValue placeholder="Choose notebook">
              {(item: NotebookOption | null) =>
                item ? <NotebookOptionRow notebook={item} /> : null
              }
            </ComboboxValue>
          </span>
          <HugeiconsIcon
            className="-me-1 shrink-0 opacity-80"
            icon={UnfoldMoreIcon}
            strokeWidth={2}
          />
        </ComboboxTrigger>
        <ComboboxPopup aria-label="Select notebook" className="w-72">
          <div className="border-b p-2">
            <ComboboxInput
              className="rounded-md before:rounded-[calc(var(--radius-md)-1px)]"
              placeholder="Search notebooks..."
              showTrigger={false}
              startAddon={
                <HugeiconsIcon
                  aria-hidden="true"
                  icon={SearchIcon}
                  strokeWidth={2}
                />
              }
            />
          </div>
          <ComboboxEmpty>No notebooks found.</ComboboxEmpty>
          <ComboboxList>
            {(notebook) => (
              <NotebookComboboxItem
                key={notebook._id}
                notebook={notebook}
                onBeforeMenuAction={suppressNotebookSelectBriefly}
                onDelete={handleDelete}
                onRename={handleRename}
              />
            )}
          </ComboboxList>
          <div className="border-t p-2">
            <Button
              className="w-full justify-start"
              onClick={() => setIsCreateOpen(true)}
              type="button"
              variant="ghost"
            >
              <HugeiconsIcon
                aria-hidden="true"
                icon={PlusSignIcon}
                strokeWidth={2}
              />
              New notebook
            </Button>
          </div>
        </ComboboxPopup>
      </Combobox>
      <NotebookFormDialog
        mode="create"
        onCreated={(notebookId) =>
          router.replace(`/workspace/${notebookId}/library`)
        }
        onOpenChange={setIsCreateOpen}
        open={isCreateOpen}
      />
      {actionNotebook ? (
        <>
          <NotebookFormDialog
            mode="rename"
            notebook={actionNotebook}
            onOpenChange={handleRenameOpenChange}
            open={isRenameOpen}
          />
          <DeleteNotebookDialog
            notebook={actionNotebook}
            onDeleted={() => {
              if (actionNotebook._id === activeNotebook?._id) {
                router.replace("/workspace");
              }
            }}
            onOpenChange={handleDeleteOpenChange}
            open={isDeleteOpen}
          />
        </>
      ) : null}
    </div>
  );
}
