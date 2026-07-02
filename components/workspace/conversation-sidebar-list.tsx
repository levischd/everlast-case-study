"use client";

import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useRouter } from "next/navigation";
import type React from "react";

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
} from "@/components/ui/sidebar";
import type { Id } from "@/convex/_generated/dataModel";
import { groupConversationsByDate } from "@/lib/conversations/group-by-date";
import type { ConversationDateGroupLabel } from "@/lib/conversations/group-by-date";

import { ConversationSidebarItem } from "./conversation-sidebar-item";
import type { ConversationSummary } from "./types";

interface ConversationSidebarListProps {
  activeNotebookId: Id<"notebooks">;
  conversations: ConversationSummary[];
  pathname: string;
}

function isGroupDefaultOpen(
  label: ConversationDateGroupLabel,
  conversations: ConversationSummary[],
  activeNotebookId: Id<"notebooks">,
  pathname: string
): boolean {
  if (label === "Today") {
    return true;
  }

  return conversations.some((conversation) => {
    const href = `/workspace/${activeNotebookId}/chat/${conversation._id}`;
    return pathname === href;
  });
}

export function ConversationSidebarList({
  activeNotebookId,
  conversations,
  pathname,
}: ConversationSidebarListProps): React.ReactElement {
  const router = useRouter();
  const groups = groupConversationsByDate(conversations);

  function handleDeletedActive() {
    router.replace(`/workspace/${activeNotebookId}/chat/new`);
  }

  return (
    <>
      {groups.map((group) => (
        <Collapsible
          defaultOpen={isGroupDefaultOpen(
            group.label,
            group.conversations,
            activeNotebookId,
            pathname
          )}
          key={group.label}
        >
          <SidebarMenuItem>
            <CollapsibleTrigger
              render={
                <SidebarMenuButton className="h-8 data-panel-open:*:data-[slot=collapsible-indicator]:rotate-90" />
              }
            >
              <span className="truncate">{group.label}</span>
              <HugeiconsIcon
                aria-hidden="true"
                className="ms-auto shrink-0 opacity-80 transition-transform duration-200"
                data-slot="collapsible-indicator"
                icon={ArrowRight01Icon}
                strokeWidth={2}
              />
            </CollapsibleTrigger>
            <CollapsibleContent>
              <SidebarMenuSub className="me-0 pe-0">
                {group.conversations.map((conversation) => {
                  const href = `/workspace/${activeNotebookId}/chat/${conversation._id}`;

                  return (
                    <ConversationSidebarItem
                      activeNotebookId={activeNotebookId}
                      conversation={conversation}
                      isActive={pathname === href}
                      key={conversation._id}
                      onDeletedActive={handleDeletedActive}
                    />
                  );
                })}
              </SidebarMenuSub>
            </CollapsibleContent>
          </SidebarMenuItem>
        </Collapsible>
      ))}
    </>
  );
}
