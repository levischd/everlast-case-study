"use client";

import type { UIMessage } from "ai";

import { cn } from "@/lib/utils";

import { MessageActions } from "./message-actions";

export interface UserMessageProps {
  className?: string;
  message: UIMessage;
}

export function getTextContent(message: Pick<UIMessage, "parts">): string {
  return message.parts
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join("\n\n");
}

export function UserMessage({ className, message }: UserMessageProps) {
  const textContent = getTextContent(message);

  return (
    <div className={cn("group flex w-full justify-end", className)}>
      <div className="flex max-w-[80%] flex-col items-end gap-1">
        {textContent ? (
          <div className="rounded-2xl bg-muted px-4 py-2.5 text-foreground text-sm">
            <p className="whitespace-pre-wrap break-words">{textContent}</p>
          </div>
        ) : null}

        {textContent ? (
          <MessageActions
            className="opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100"
            text={textContent}
          />
        ) : null}
      </div>
    </div>
  );
}
