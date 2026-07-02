"use client";

import { Delete02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { flexRender } from "@tanstack/react-table";
import type { Row } from "@tanstack/react-table";
import type React from "react";
import { useRef, useState } from "react";

import {
  ContextMenu,
  ContextMenuItem,
  ContextMenuPopup,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { TableCell, TableRow } from "@/components/ui/table";
import { bindContextMenuAction } from "@/lib/context-menu-action-handlers";
import { cn } from "@/lib/utils";

import { DeleteSourceDialog } from "./delete-source-dialog";
import type { SourceListItem } from "./types";

interface SourceTableRowProps {
  onOpenViewer: (sourceId: SourceListItem["_id"]) => void;
  row: Row<SourceListItem>;
}

export function SourceTableRow({
  onOpenViewer,
  row,
}: SourceTableRowProps): React.ReactElement {
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const suppressRowClickRef = useRef(false);
  const isReady = row.original.status === "ready";

  function suppressRowClickBriefly() {
    suppressRowClickRef.current = true;
    window.setTimeout(() => {
      suppressRowClickRef.current = false;
    }, 100);
  }

  function handleRowClick() {
    if (suppressRowClickRef.current || !isReady) {
      return;
    }

    onOpenViewer(row.original._id);
  }

  return (
    <>
      <ContextMenu>
        <ContextMenuTrigger
          className={cn(isReady && "cursor-pointer hover:bg-muted/40")}
          onClick={handleRowClick}
          render={<TableRow />}
        >
          {row.getVisibleCells().map((cell) => (
            <TableCell
              className={cn(cell.column.id === "size" && "text-end")}
              key={cell.id}
            >
              {flexRender(cell.column.columnDef.cell, cell.getContext())}
            </TableCell>
          ))}
        </ContextMenuTrigger>
        <ContextMenuPopup>
          <ContextMenuItem
            {...bindContextMenuAction(
              () => {
                setIsDeleteOpen(true);
              },
              {
                onBeforeAction: suppressRowClickBriefly,
              }
            )}
            variant="destructive"
          >
            <HugeiconsIcon
              aria-hidden="true"
              icon={Delete02Icon}
              strokeWidth={2}
            />
            Delete source
          </ContextMenuItem>
        </ContextMenuPopup>
      </ContextMenu>
      <DeleteSourceDialog
        onOpenChange={setIsDeleteOpen}
        open={isDeleteOpen}
        source={row.original}
      />
    </>
  );
}
