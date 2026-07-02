"use client";

import { Delete02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import Link from "next/link";
import type React from "react";
import { useRef, useState } from "react";

import {
  ContextMenu,
  ContextMenuItem,
  ContextMenuPopup,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar";
import type { Id } from "@/convex/_generated/dataModel";
import { bindContextMenuAction } from "@/lib/context-menu-action-handlers";

import { DeleteConversationDialog } from "./delete-conversation-dialog";
import type { ConversationSummary } from "./types";

interface ConversationSidebarItemProps {
  activeNotebookId: Id<"notebooks">;
  conversation: ConversationSummary;
  isActive: boolean;
  onDeletedActive?: () => void;
}

export function ConversationSidebarItem({
  activeNotebookId,
  conversation,
  isActive,
  onDeletedActive,
}: ConversationSidebarItemProps): React.ReactElement {
  const href = `/workspace/${activeNotebookId}/chat/${conversation._id}`;
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const suppressNavigationRef = useRef(false);
  const title = conversation.title || "New chat";

  function suppressNavigationBriefly() {
    suppressNavigationRef.current = true;
    window.setTimeout(() => {
      suppressNavigationRef.current = false;
    }, 100);
  }

  function handleDeleted() {
    if (isActive) {
      onDeletedActive?.();
    }
  }

  return (
    <>
      <SidebarMenuSubItem>
        <ContextMenu>
          <ContextMenuTrigger className="w-full">
            <SidebarMenuSubButton
              className="h-8 w-full sm:h-8"
              isActive={isActive}
              render={
                <Link
                  href={href}
                  onClick={(event) => {
                    if (suppressNavigationRef.current) {
                      event.preventDefault();
                    }
                  }}
                />
              }
            >
              <span className="truncate">{title}</span>
            </SidebarMenuSubButton>
          </ContextMenuTrigger>
          <ContextMenuPopup>
            <ContextMenuItem
              {...bindContextMenuAction(
                () => {
                  setIsDeleteOpen(true);
                },
                {
                  onBeforeAction: suppressNavigationBriefly,
                }
              )}
              variant="destructive"
            >
              <HugeiconsIcon
                aria-hidden="true"
                icon={Delete02Icon}
                strokeWidth={2}
              />
              Delete chat
            </ContextMenuItem>
          </ContextMenuPopup>
        </ContextMenu>
      </SidebarMenuSubItem>
      <DeleteConversationDialog
        conversation={conversation}
        onDeleted={handleDeleted}
        onOpenChange={setIsDeleteOpen}
        open={isDeleteOpen}
      />
    </>
  );
}
