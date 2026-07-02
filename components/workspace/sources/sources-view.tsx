"use client";

import {
  FileStackIcon,
  PlusSignIcon,
  SearchIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useQuery } from "convex/react";
import type React from "react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTab } from "@/components/ui/tabs";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

import { AddSourceDialog } from "./add-source-dialog";
import { SourceTable } from "./source-table";
import type { SourceListItem } from "./types";

type SourceFilter = "all" | "files" | "pasted";

interface SourcesViewProps {
  notebookId: string;
}

const FILTER_TABS: { label: string; value: SourceFilter }[] = [
  { label: "All", value: "all" },
  { label: "Files", value: "files" },
  { label: "Pasted text", value: "pasted" },
];

function SourcesSkeleton(): React.ReactElement {
  return (
    <div className="flex flex-col gap-3">
      {[0, 1, 2, 3].map((key) => (
        <div
          className="flex items-center gap-3 rounded-xl border bg-card p-3"
          key={key}
        >
          <Skeleton className="size-8 rounded-md" />
          <Skeleton className="h-4 w-56 rounded-sm" />
          <Skeleton className="ms-auto h-5.5 w-20 rounded-sm" />
        </div>
      ))}
    </div>
  );
}

function EmptySources({ onAdd }: { onAdd: () => void }): React.ReactElement {
  return (
    <Empty className="rounded-2xl border bg-card">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <HugeiconsIcon
            aria-hidden="true"
            icon={FileStackIcon}
            strokeWidth={2}
          />
        </EmptyMedia>
        <EmptyTitle>Add your first source</EmptyTitle>
        <EmptyDescription>
          Upload a PDF, TXT, Markdown, or DOCX file, or paste text. Sources are
          processed before you can ask questions about them.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button onClick={onAdd} type="button">
          <HugeiconsIcon
            aria-hidden="true"
            icon={PlusSignIcon}
            strokeWidth={2}
          />
          Add source
        </Button>
      </EmptyContent>
    </Empty>
  );
}

function SourcesBrowser({
  filter,
  items,
  onFilterChange,
}: {
  filter: SourceFilter;
  items: SourceListItem[];
  onFilterChange: (filter: SourceFilter) => void;
}): React.ReactElement {
  return (
    <section className="flex flex-col gap-4">
      <Tabs
        onValueChange={(value) => onFilterChange(value as SourceFilter)}
        value={filter}
      >
        <TabsList className="bg-transparent p-0" variant="underline">
          {FILTER_TABS.map((tab) => (
            <TabsTab key={tab.value} value={tab.value}>
              {tab.label}
            </TabsTab>
          ))}
        </TabsList>
      </Tabs>

      <SourceTable items={items} />
    </section>
  );
}

export function SourcesView({
  notebookId,
}: SourcesViewProps): React.ReactElement {
  const id = notebookId as Id<"notebooks">;
  const sources = useQuery(api.sources.list, { notebookId: id });
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<SourceFilter>("all");
  const [isAddOpen, setIsAddOpen] = useState(false);

  const normalizedQuery = query.trim().toLowerCase();
  const items = sources
    ? sources.filter((source) => {
        if (filter === "files" && source.sourceType === "pasted_text") {
          return false;
        }

        if (filter === "pasted" && source.sourceType !== "pasted_text") {
          return false;
        }

        return (
          normalizedQuery.length === 0 ||
          source.title.toLowerCase().includes(normalizedQuery)
        );
      })
    : [];

  return (
    <main className="flex h-full flex-col px-4 py-8 md:px-8">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-8">
        <header className="flex items-center justify-between gap-4">
          <h1 className="font-medium text-xl tracking-tight">Sources</h1>
          <div className="flex items-center justify-end gap-2">
            <InputGroup className="hidden w-44 sm:inline-flex md:w-52">
              <InputGroupAddon align="inline-start">
                <HugeiconsIcon
                  aria-hidden="true"
                  icon={SearchIcon}
                  strokeWidth={2}
                />
              </InputGroupAddon>
              <InputGroupInput
                aria-label="Search sources"
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search"
                value={query}
              />
            </InputGroup>
            <Button onClick={() => setIsAddOpen(true)} type="button">
              <HugeiconsIcon
                aria-hidden="true"
                icon={PlusSignIcon}
                strokeWidth={2}
              />
              Add source
            </Button>
          </div>
        </header>

        <InputGroup className="sm:hidden">
          <InputGroupAddon align="inline-start">
            <HugeiconsIcon
              aria-hidden="true"
              icon={SearchIcon}
              strokeWidth={2}
            />
          </InputGroupAddon>
          <InputGroupInput
            aria-label="Search sources"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search"
            value={query}
          />
        </InputGroup>

        {sources === undefined && <SourcesSkeleton />}
        {sources !== undefined && sources.length === 0 && (
          <EmptySources onAdd={() => setIsAddOpen(true)} />
        )}
        {sources !== undefined && sources.length > 0 && (
          <SourcesBrowser
            filter={filter}
            items={items}
            onFilterChange={setFilter}
          />
        )}
      </div>

      <AddSourceDialog
        notebookId={id}
        onOpenChange={setIsAddOpen}
        open={isAddOpen}
      />
    </main>
  );
}
