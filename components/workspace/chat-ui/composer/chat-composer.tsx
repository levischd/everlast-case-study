"use client";

import { Frame } from "@/components/ui/frame";
import { cn } from "@/lib/utils";

import { ChatComposerInput } from "./chat-composer-input";
import type { ChatComposerSubmitInput } from "./types";
import { useChatComposer } from "./use-chat-composer";

export interface ChatComposerProps {
  canStop?: boolean;
  className?: string;
  disabled?: boolean;
  isStreaming?: boolean;
  isSubmitting?: boolean;
  onDraftChange?: (nextDraft: string) => void;
  onStop?: () => Promise<void> | void;
  onSubmit?: (input: ChatComposerSubmitInput) => Promise<void> | void;
  placeholder?: string;
  value?: string;
}

export type { ChatComposerSubmitInput } from "./types";

export function ChatComposer({
  canStop = false,
  className,
  disabled = false,
  isStreaming = false,
  isSubmitting = false,
  onDraftChange,
  onStop,
  onSubmit,
  placeholder = "Ask a question about this notebook...",
  value = "",
}: ChatComposerProps) {
  const composer = useChatComposer({
    disabled,
    isStreaming,
    isSubmitting,
    onDraftChange,
    onSubmit,
    value,
  });

  return (
    <Frame className={cn("w-full rounded-2xl", className)}>
      <ChatComposerInput
        canStop={canStop}
        disabled={composer.isInteractionDisabled}
        isSubmitDisabled={composer.isSubmitDisabled}
        onChange={composer.handleChange}
        onKeyDown={composer.handleKeyDown}
        onStop={onStop}
        onSubmit={composer.handleSubmit}
        placeholder={placeholder}
        value={composer.value}
      />
    </Frame>
  );
}
