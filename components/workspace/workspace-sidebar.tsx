"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import {
  FileStackIcon,
  Logout01Icon,
  Pen01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useQuery } from "convex/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type React from "react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sidebar,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
} from "@/components/ui/sidebar";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

import { ConversationSidebarList } from "./conversation-sidebar-list";
import { NotebookSwitcher } from "./notebook-switcher";
import type { ConversationSummary, NotebookSummary } from "./types";

interface WorkspaceSidebarProps {
  activeNotebook?: NotebookSummary;
  activeNotebookId?: Id<"notebooks">;
  notebooks: NotebookSummary[] | undefined;
}

export function WorkspaceSidebar({
  activeNotebook,
  activeNotebookId,
  notebooks,
}: WorkspaceSidebarProps): React.ReactElement {
  const pathname = usePathname();
  const router = useRouter();
  const { signOut } = useAuthActions();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const conversations = useQuery(
    api.conversations.list,
    activeNotebookId && !isLoggingOut
      ? { notebookId: activeNotebookId }
      : "skip"
  ) as ConversationSummary[] | undefined;
  const libraryHref = activeNotebookId
    ? `/workspace/${activeNotebookId}/library`
    : "/workspace";
  const isLibraryActive =
    !!activeNotebookId && pathname === `/workspace/${activeNotebookId}/library`;
  let conversationRows: React.ReactNode;

  function handleNewChat() {
    if (!activeNotebookId) {
      return;
    }

    router.push(`/workspace/${activeNotebookId}/chat/new`);
    router.refresh();
  }

  async function handleLogout() {
    if (isLoggingOut) {
      return;
    }

    setIsLoggingOut(true);
    await signOut();
    router.replace("/auth");
    router.refresh();
  }

  if (!activeNotebookId) {
    conversationRows = (
      <li className="px-2 py-3 text-muted-foreground text-xs">
        Create a notebook to start chats.
      </li>
    );
  } else if (conversations === undefined) {
    conversationRows = (
      <>
        <SidebarMenuItem>
          <SidebarMenuSkeleton showIcon />
        </SidebarMenuItem>
        <SidebarMenuItem>
          <SidebarMenuSkeleton showIcon />
        </SidebarMenuItem>
        <SidebarMenuItem>
          <SidebarMenuSkeleton showIcon />
        </SidebarMenuItem>
      </>
    );
  } else if (conversations.length === 0) {
    conversationRows = (
      <li className="rounded-lg px-2 py-3 text-muted-foreground text-xs">
        No chats yet. Start one with New chat.
      </li>
    );
  } else {
    conversationRows = (
      <ConversationSidebarList
        activeNotebookId={activeNotebookId}
        conversations={conversations}
        pathname={pathname}
      />
    );
  }

  return (
    <Sidebar collapsible="offcanvas">
      <div className="flex h-14 shrink-0 items-center border-b px-4">
        <span className="font-mono font-medium text-lg tracking-tight">
          everlm
        </span>
      </div>
      <SidebarHeader className="border-b">
        <NotebookSwitcher
          activeNotebook={activeNotebook}
          notebooks={notebooks}
        />
      </SidebarHeader>
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden">
        <SidebarGroup className="shrink-0">
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  variant="default"
                  disabled={!activeNotebookId}
                  onClick={handleNewChat}
                >
                  <HugeiconsIcon
                    aria-hidden="true"
                    icon={Pen01Icon}
                    strokeWidth={2}
                  />
                  <span>New chat</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  isActive={isLibraryActive}
                  render={<Link href={libraryHref} />}
                >
                  <HugeiconsIcon
                    aria-hidden="true"
                    icon={FileStackIcon}
                    strokeWidth={2}
                  />
                  <span>Sources</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup className="flex min-h-0 flex-1 flex-col">
          <SidebarGroupLabel className="shrink-0">
            Conversations
          </SidebarGroupLabel>
          <ScrollArea className="min-h-0 flex-1" fill scrollFade>
            <SidebarGroupContent>
              <SidebarMenu>{conversationRows}</SidebarMenu>
            </SidebarGroupContent>
          </ScrollArea>
        </SidebarGroup>
      </div>
      <SidebarFooter className="border-t">
        <Button
          className="w-full justify-start text-destructive hover:bg-destructive/10 hover:text-destructive"
          disabled={isLoggingOut}
          onClick={() => void handleLogout()}
          type="button"
          variant="ghost"
        >
          <HugeiconsIcon
            aria-hidden="true"
            icon={Logout01Icon}
            strokeWidth={2}
          />
          Log out
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
}
