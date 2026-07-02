"use client";

import { useConvexAuth } from "@convex-dev/auth/react";
import { useQuery } from "convex/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type React from "react";
import { useEffect } from "react";

import { ThemeToggle } from "@/components/theme-toggle";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";

import { SourceViewerProvider, SourceViewerSheet } from "./sources/viewer";
import type { NotebookSummary } from "./types";
import { WorkspaceSidebar } from "./workspace-sidebar";

interface WorkspaceShellProps {
  children: React.ReactNode;
}

function getBreadcrumbTail(
  pathname: string,
  threadTitle: string
): string | undefined {
  if (pathname.includes("/chat/")) {
    return threadTitle || "New chat";
  }

  if (pathname.endsWith("/library")) {
    return "Sources";
  }

  return undefined;
}

function parseWorkspacePath(pathname: string): {
  activeNotebookId?: Id<"notebooks">;
  threadId?: Id<"chat_threads">;
} {
  const segments = pathname.split("/").filter(Boolean);
  if (segments[0] !== "workspace") {
    return {};
  }

  const activeNotebookId = segments[1]
    ? (segments[1] as Id<"notebooks">)
    : undefined;
  const threadId =
    segments[2] === "chat" && segments[3] && segments[3] !== "new"
      ? (segments[3] as Id<"chat_threads">)
      : undefined;

  return { activeNotebookId, threadId };
}

export function WorkspaceShell({
  children,
}: WorkspaceShellProps): React.ReactElement {
  const pathname = usePathname();
  const router = useRouter();
  const { isAuthenticated, isLoading } = useConvexAuth();
  const canQueryWorkspace = !isLoading && isAuthenticated;
  const notebooks = useQuery(
    api.notebooks.list,
    canQueryWorkspace ? { status: "active" } : "skip"
  ) as NotebookSummary[] | undefined;
  const { activeNotebookId, threadId } = parseWorkspacePath(pathname);
  const activeNotebook = notebooks?.find(
    (notebook) => notebook._id === activeNotebookId
  );
  const usableNotebookId = activeNotebook?._id;
  const thread = useQuery(
    api.conversations.get,
    canQueryWorkspace && threadId ? { threadId } : "skip"
  ) as Doc<"chat_threads"> | undefined;
  const threadTitle = thread?.title?.trim() ?? "";
  const breadcrumbTail = getBreadcrumbTail(pathname, threadTitle);

  const notebookTitle = activeNotebook?.title ?? "Workspace";
  const libraryHref = usableNotebookId
    ? `/workspace/${usableNotebookId}/library`
    : "/workspace";

  useEffect(() => {
    if (isLoading || isAuthenticated) {
      return;
    }

    router.replace("/auth");
    router.refresh();
  }, [isAuthenticated, isLoading, router]);

  useEffect(() => {
    if (
      !canQueryWorkspace ||
      pathname !== "/workspace" ||
      !notebooks ||
      notebooks.length === 0
    ) {
      return;
    }

    router.replace(`/workspace/${notebooks[0]._id}/library`);
  }, [canQueryWorkspace, notebooks, pathname, router]);

  if (!canQueryWorkspace) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-background p-6 text-muted-foreground text-sm">
        Opening authentication...
      </div>
    );
  }

  const isFirstNotebookOnboarding =
    pathname === "/workspace" && (!notebooks || notebooks.length === 0);

  if (isFirstNotebookOnboarding) {
    return (
      <SourceViewerProvider>
        <div className="flex min-h-svh flex-col bg-background">
          <div className="flex min-h-0 flex-1 flex-col">{children}</div>
        </div>
        <SourceViewerSheet />
      </SourceViewerProvider>
    );
  }

  return (
    <SourceViewerProvider>
      <SidebarProvider className="min-h-svh bg-background">
        <WorkspaceSidebar
          activeNotebook={activeNotebook}
          activeNotebookId={usableNotebookId}
          notebooks={notebooks}
        />
        <SidebarInset className="min-w-0">
          <header className="flex h-14 shrink-0 items-center gap-3 border-b px-4">
            <SidebarTrigger className="md:hidden" />
            <Breadcrumb className="min-w-0 flex-1">
              <BreadcrumbList className="flex-nowrap overflow-hidden">
                <BreadcrumbItem className="shrink-0">
                  {breadcrumbTail ? (
                    <BreadcrumbLink render={<Link href={libraryHref} />}>
                      {notebookTitle}
                    </BreadcrumbLink>
                  ) : (
                    <BreadcrumbPage>{notebookTitle}</BreadcrumbPage>
                  )}
                </BreadcrumbItem>
                {breadcrumbTail ? (
                  <>
                    <BreadcrumbSeparator className="shrink-0" />
                    <BreadcrumbItem className="min-w-0 flex-1 overflow-hidden">
                      <BreadcrumbPage className="block truncate">
                        {breadcrumbTail}
                      </BreadcrumbPage>
                    </BreadcrumbItem>
                  </>
                ) : null}
              </BreadcrumbList>
            </Breadcrumb>
            <ThemeToggle />
          </header>
          <div className="min-h-0 flex-1">{children}</div>
        </SidebarInset>
      </SidebarProvider>
      <SourceViewerSheet />
    </SourceViewerProvider>
  );
}
