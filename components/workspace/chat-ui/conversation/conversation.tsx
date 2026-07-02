"use client";

import { ArrowDown02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ChatStatus } from "ai";
import { useEffect, useRef } from "react";
import { useStickToBottom } from "use-stick-to-bottom";

import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { MyUIMessage } from "@/lib/ai/messages";
import { cn } from "@/lib/utils";

import { AssistantMessage } from "../message/assistant-message";
import { UserMessage } from "../message/user-message";
import { EmptyState } from "./empty-state";
import type { PromptSuggestion } from "./empty-state";

const ACTIVE_ASSISTANT_KEY = "active-assistant-response";

export interface ConversationProps {
  className?: string;
  messages: MyUIMessage[];
  onSuggestionSelect?: (suggestion: PromptSuggestion) => void;
  status?: ChatStatus;
}

export function Conversation({
  className,
  messages,
  onSuggestionSelect,
  status = "ready",
}: ConversationProps) {
  const { scrollRef, contentRef, isAtBottom, scrollToBottom } =
    useStickToBottom({
      initial: "smooth",
      resize: "smooth",
    });

  const lastMessage = messages.at(-1);
  const lastMessageId = lastMessage?.id;
  const isEmpty = messages.length === 0;
  const showPendingAssistant =
    status === "submitted" && lastMessage?.role === "user";
  const previousMessageCountRef = useRef(messages.length);

  useEffect(() => {
    const previousCount = previousMessageCountRef.current;
    previousMessageCountRef.current = messages.length;

    if (messages.length > previousCount && lastMessage?.role === "user") {
      scrollToBottom("smooth");
    }
  }, [lastMessage?.role, messages.length, scrollToBottom]);

  return (
    <div className={cn("relative min-h-0 flex-1 overflow-hidden", className)}>
      <ScrollArea
        className="h-full w-full"
        scrollFade
        scrollbarGutter
        viewportRef={scrollRef}
      >
        <div
          className="mx-auto flex min-h-full w-full max-w-3xl flex-col gap-6 px-4 pt-6"
          ref={contentRef}
        >
          {isEmpty ? (
            <div className="flex min-h-full flex-1 items-center justify-center">
              <EmptyState onSuggestionSelect={onSuggestionSelect} />
            </div>
          ) : (
            <>
              {messages.map((message) => {
                const isLast = message.id === lastMessageId;
                const isActive =
                  isLast &&
                  (status === "streaming" || status === "submitted") &&
                  message.role === "assistant";
                const messageKey =
                  isActive && message.role === "assistant"
                    ? ACTIVE_ASSISTANT_KEY
                    : message.id;

                if (message.role === "user") {
                  return <UserMessage key={message.id} message={message} />;
                }

                if (message.role === "assistant") {
                  return (
                    <AssistantMessage
                      className={cn(isLast && "pb-3")}
                      isActive={isActive}
                      key={messageKey}
                      message={message}
                    />
                  );
                }

                return null;
              })}
              {showPendingAssistant ? (
                <AssistantMessage
                  className="pb-3"
                  isActive
                  key={ACTIVE_ASSISTANT_KEY}
                  message={{
                    id: ACTIVE_ASSISTANT_KEY,
                    parts: [],
                    role: "assistant",
                  }}
                />
              ) : null}
            </>
          )}
        </div>
      </ScrollArea>

      {isEmpty ? null : (
        <Button
          aria-label="Scroll to bottom"
          className={cn(
            "absolute bottom-4 left-1/2 z-10 -translate-x-1/2 rounded-full transition-opacity duration-200",
            isAtBottom ? "pointer-events-none opacity-0" : "opacity-100"
          )}
          onClick={() => scrollToBottom()}
          size="icon-sm"
          type="button"
          variant="default"
        >
          <HugeiconsIcon
            className="size-4"
            icon={ArrowDown02Icon}
            strokeWidth={2}
          />
        </Button>
      )}
    </div>
  );
}
