"use client";

import type { ChangeEvent, KeyboardEvent } from "react";
import { useEffect, useState } from "react";

import type { ChatComposerSubmitInput } from "./types";

export interface UseChatComposerOptions {
  disabled: boolean;
  isStreaming: boolean;
  isSubmitting: boolean;
  onDraftChange?: (nextDraft: string) => void;
  onSubmit?: (input: ChatComposerSubmitInput) => Promise<void> | void;
  value: string;
}

export interface UseChatComposerResult {
  handleChange: (event: ChangeEvent<HTMLTextAreaElement>) => void;
  handleKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
  handleSubmit: () => Promise<void> | void;
  isInteractionDisabled: boolean;
  isSubmitDisabled: boolean;
  value: string;
}

export function useChatComposer({
  disabled,
  isStreaming,
  isSubmitting,
  onDraftChange,
  onSubmit,
  value: controlledValue,
}: UseChatComposerOptions): UseChatComposerResult {
  const [internalValue, setInternalValue] = useState(controlledValue);

  useEffect(() => {
    setInternalValue(controlledValue);
  }, [controlledValue]);

  const isInteractionDisabled = disabled || isStreaming || isSubmitting;
  const isSubmitDisabled =
    isInteractionDisabled || internalValue.trim().length === 0;

  function handleChange(event: ChangeEvent<HTMLTextAreaElement>) {
    const next = event.target.value;
    setInternalValue(next);
    onDraftChange?.(next);
  }

  async function handleSubmit() {
    if (isSubmitDisabled) {
      return;
    }

    const trimmed = internalValue.trim();
    await onSubmit?.({ text: trimmed });
    setInternalValue("");
    onDraftChange?.("");
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (
      event.key !== "Enter" ||
      event.shiftKey ||
      event.nativeEvent.isComposing
    ) {
      return;
    }

    event.preventDefault();
    void handleSubmit();
  }

  return {
    handleChange,
    handleKeyDown,
    handleSubmit,
    isInteractionDisabled,
    isSubmitDisabled,
    value: internalValue,
  };
}
