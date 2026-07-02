"use client";

import { ArrowDown01Icon, ArrowUp01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import type {
  ColumnDef,
  PaginationState,
  SortingState,
} from "@tanstack/react-table";
import type React from "react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Frame, FrameFooter } from "@/components/ui/frame";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatFileSize, formatRelativeTime } from "@/lib/sources/format";
import { cn } from "@/lib/utils";

import { SourceIcon } from "./source-icon";
import { SourceRetryButton } from "./source-retry-button";
import { SourceStatusBadge } from "./source-status-badge";
import { SourceTableRow } from "./source-table-row";
import type { SourceListItem } from "./types";
import { useSourceViewer } from "./viewer";

const PAGE_SIZE = 10;

function createColumns(): ColumnDef<SourceListItem>[] {
  return [
    {
      accessorKey: "title",
      cell: ({ row }) => (
        <div className="flex min-w-0 items-center gap-3">
          <SourceIcon sourceType={row.original.sourceType} />
          <span className="truncate font-medium">{row.original.title}</span>
        </div>
      ),
      header: "Name",
      size: 300,
    },
    {
      accessorKey: "status",
      cell: ({ row }) => (
        <div
          className="flex items-center gap-2"
          title={
            row.original.status === "failed"
              ? row.original.errorMessage
              : undefined
          }
        >
          <SourceStatusBadge status={row.original.status} />
          {row.original.status === "failed" ? (
            <SourceRetryButton sourceId={row.original._id} />
          ) : null}
        </div>
      ),
      enableSorting: false,
      header: "Status",
      size: 180,
    },
    {
      accessorFn: (row) => row.updatedAt,
      cell: ({ row }) => (
        <div className="text-muted-foreground">
          {formatRelativeTime(row.original.updatedAt)}
        </div>
      ),
      header: "Modified",
      id: "updatedAt",
      size: 130,
    },
    {
      cell: ({ row }) => {
        let sourceSize = "—";

        if (typeof row.original.fileSizeBytes === "number") {
          sourceSize = formatFileSize(row.original.fileSizeBytes);
        } else if (typeof row.original.extractedWordCount === "number") {
          sourceSize = `${new Intl.NumberFormat("en-US").format(
            row.original.extractedWordCount
          )} ${row.original.extractedWordCount === 1 ? "word" : "words"}`;
        }

        return (
          <div className="text-end text-muted-foreground tabular-nums">
            {sourceSize}
          </div>
        );
      },
      enableSorting: false,
      header: () => <span className="block w-full text-end">Size</span>,
      id: "size",
      size: 110,
    },
  ];
}

const SOURCE_TABLE_COLUMNS = createColumns();

interface SourceTableProps {
  items: SourceListItem[];
}

export function SourceTable({ items }: SourceTableProps): React.ReactElement {
  const { openViewer } = useSourceViewer();
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: PAGE_SIZE,
  });

  const [sorting, setSorting] = useState<SortingState>([
    {
      desc: true,
      id: "updatedAt",
    },
  ]);

  const table = useReactTable({
    columns: SOURCE_TABLE_COLUMNS,
    data: items,
    enableSortingRemoval: false,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    onPaginationChange: setPagination,
    onSortingChange: setSorting,
    state: {
      pagination,
      sorting,
    },
  });

  const pageCount = table.getPageCount();
  const pageOptions = Array.from({ length: pageCount }, (_, index) => {
    const start = index * table.getState().pagination.pageSize + 1;
    const end = Math.min(
      (index + 1) * table.getState().pagination.pageSize,
      table.getRowCount()
    );
    const pageNum = index + 1;

    return { end, label: `${start}-${end}`, pageNum, start };
  });

  if (items.length === 0) {
    return (
      <p className="py-16 text-center text-muted-foreground text-sm">
        No sources match your search.
      </p>
    );
  }

  return (
    <Frame className="w-full">
      <Table className="table-fixed" variant="card">
        <TableHeader>
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow className="hover:bg-transparent" key={headerGroup.id}>
              {headerGroup.headers.map((header) => {
                const columnSize = header.column.getSize();
                let headerContent: React.ReactNode = null;

                if (!header.isPlaceholder && header.column.getCanSort()) {
                  headerContent = (
                    <button
                      className={cn(
                        "flex h-full w-full cursor-pointer select-none items-center justify-between gap-2 border-0 bg-transparent p-0 font-inherit text-inherit",
                        header.column.id === "size" && "justify-end"
                      )}
                      onClick={header.column.getToggleSortingHandler()}
                      type="button"
                    >
                      {flexRender(
                        header.column.columnDef.header,
                        header.getContext()
                      )}
                      {header.column.getIsSorted() === "asc" ? (
                        <HugeiconsIcon
                          aria-hidden="true"
                          className="size-4 shrink-0 opacity-80"
                          icon={ArrowUp01Icon}
                          strokeWidth={2}
                        />
                      ) : null}
                      {header.column.getIsSorted() === "desc" ? (
                        <HugeiconsIcon
                          aria-hidden="true"
                          className="size-4 shrink-0 opacity-80"
                          icon={ArrowDown01Icon}
                          strokeWidth={2}
                        />
                      ) : null}
                    </button>
                  );
                } else if (!header.isPlaceholder) {
                  headerContent = flexRender(
                    header.column.columnDef.header,
                    header.getContext()
                  );
                }

                return (
                  <TableHead
                    key={header.id}
                    style={
                      columnSize ? { width: `${columnSize}px` } : undefined
                    }
                  >
                    {headerContent}
                  </TableHead>
                );
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows.length ? (
            table.getRowModel().rows.map((row) => (
              <SourceTableRow
                key={row.id}
                onOpenViewer={(sourceId) => {
                  openViewer({ sourceId });
                }}
                row={row}
              />
            ))
          ) : (
            <TableRow>
              <TableCell
                className="h-24 text-center"
                colSpan={SOURCE_TABLE_COLUMNS.length}
              >
                No sources match your search.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
      <FrameFooter className="p-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 whitespace-nowrap">
            <p className="text-muted-foreground text-sm">Viewing</p>
            <Select
              items={pageOptions.map((option) => ({
                label: option.label,
                value: option.pageNum,
              }))}
              onValueChange={(value) => {
                table.setPageIndex((value as number) - 1);
              }}
              value={table.getState().pagination.pageIndex + 1}
            >
              <SelectTrigger
                aria-label="Select result range"
                className="w-fit min-w-none"
                size="sm"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectPopup>
                {pageOptions.map((option) => (
                  <SelectItem key={option.pageNum} value={option.pageNum}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectPopup>
            </Select>
            <p className="text-muted-foreground text-sm">
              of{" "}
              <strong className="font-medium text-foreground">
                {table.getRowCount()}
              </strong>{" "}
              results
            </p>
          </div>

          <Pagination className="justify-end">
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  className="sm:*:[svg]:hidden"
                  render={
                    <Button
                      disabled={!table.getCanPreviousPage()}
                      onClick={() => table.previousPage()}
                      size="sm"
                      variant="outline"
                    />
                  }
                />
              </PaginationItem>
              <PaginationItem>
                <PaginationNext
                  className="sm:*:[svg]:hidden"
                  render={
                    <Button
                      disabled={!table.getCanNextPage()}
                      onClick={() => table.nextPage()}
                      size="sm"
                      variant="outline"
                    />
                  }
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      </FrameFooter>
    </Frame>
  );
}
