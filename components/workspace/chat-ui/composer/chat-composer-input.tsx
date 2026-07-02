"use client";

import { ArrowUpIcon, StopCircleIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ChangeEvent, KeyboardEvent } from "react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipPopup, TooltipTrigger } from "@/components/ui/tooltip";

interface ChatComposerInputProps {
  canStop: boolean;
  disabled: boolean;
  isSubmitDisabled: boolean;
  onChange: (event: ChangeEvent<HTMLTextAreaElement>) => void;
  onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
  onStop?: () => Promise<void> | void;
  onSubmit: () => Promise<void> | void;
  placeholder: string;
  value: string;
}

export function ChatComposerInput({
  canStop,
  disabled,
  isSubmitDisabled,
  onChange,
  onKeyDown,
  onStop,
  onSubmit,
  placeholder,
  value,
}: ChatComposerInputProps) {
  const sendOrStopLabel = canStop ? "Stop" : "Send";

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-input bg-background shadow-xs/5 transition-shadow focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/24 focus-within:shadow-none">
      <Textarea
        aria-label="Message"
        className="w-full py-1 font-normal text-base sm:text-sm [&>textarea]:text-base sm:[&>textarea]:text-sm [&>textarea:disabled]:opacity-64 [&>textarea]:max-h-40 [&>textarea]:min-h-13 [&>textarea]:border-0 [&>textarea]:bg-transparent [&>textarea]:shadow-none [&>textarea]:ring-0 [&>textarea]:[&::-webkit-resizer]:appearance-none"
        disabled={disabled}
        onChange={onChange}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        rows={1}
        unstyled
        value={value}
      />

      <div className="flex items-center justify-end p-2">
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                aria-label={sendOrStopLabel}
                disabled={canStop ? !onStop : isSubmitDisabled}
                onClick={() => {
                  if (canStop) {
                    onStop?.();
                    return;
                  }

                  void onSubmit();
                }}
                size="icon-sm"
                type="button"
              >
                <SendButtonIcon canStop={canStop} />
                <span className="sr-only">{sendOrStopLabel}</span>
              </Button>
            }
          />
          <TooltipPopup>{sendOrStopLabel}</TooltipPopup>
        </Tooltip>
      </div>
    </div>
  );
}

interface SendButtonIconProps {
  canStop: boolean;
}

function SendButtonIcon({ canStop }: SendButtonIconProps) {
  if (canStop) {
    return (
      <HugeiconsIcon className="size-4" icon={StopCircleIcon} strokeWidth={2} />
    );
  }

  return (
    <HugeiconsIcon className="size-4" icon={ArrowUpIcon} strokeWidth={2} />
  );
}
