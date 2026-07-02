"use client";

import { BookOpen02Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useQuery } from "convex/react";
import { useRouter } from "next/navigation";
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
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/convex/_generated/api";

import { NotebookFormDialog } from "./notebook-dialogs";
import type { NotebookSummary } from "./types";

export function WorkspaceHome(): React.ReactElement {
  const router = useRouter();
  const notebooks = useQuery(api.notebooks.list, {
    status: "active",
  }) as NotebookSummary[] | undefined;
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  if (notebooks === undefined) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <div className="flex w-full max-w-md flex-col gap-4">
          <Skeleton className="h-9 w-48 rounded-lg" />
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-9 w-36 rounded-lg" />
        </div>
      </div>
    );
  }

  if (notebooks.length > 0) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-muted-foreground text-sm">
        Opening latest notebook...
      </div>
    );
  }

  return (
    <div className="flex h-full items-center justify-center p-6">
      <Empty className="max-w-xl">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <HugeiconsIcon
              aria-hidden="true"
              icon={BookOpen02Icon}
              strokeWidth={2}
            />
          </EmptyMedia>
          <EmptyTitle>Create your first notebook</EmptyTitle>
          <EmptyDescription>
            Start with one research topic. Sources, chats, and notes will stay
            inside that notebook.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button onClick={() => setIsCreateOpen(true)} type="button">
            <HugeiconsIcon
              aria-hidden="true"
              icon={PlusSignIcon}
              strokeWidth={2}
            />
            Create notebook
          </Button>
        </EmptyContent>
      </Empty>
      <NotebookFormDialog
        mode="create"
        onCreated={(notebookId) =>
          router.replace(`/workspace/${notebookId}/library`)
        }
        onOpenChange={setIsCreateOpen}
        open={isCreateOpen}
      />
    </div>
  );
}
