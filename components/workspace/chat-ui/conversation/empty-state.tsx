"use client";

import {
  BookOpenTextIcon,
  FileSearchIcon,
  ListChecks,
  MessageQuestionIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { IconSvgElement } from "@hugeicons/react";

import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export interface PromptSuggestion {
  description: string;
  icon: IconSvgElement;
  id: string;
  prompt: string;
  title: string;
}

const DEFAULT_SUGGESTIONS: PromptSuggestion[] = [
  {
    description: "Pull the main arguments out of the current notebook.",
    icon: BookOpenTextIcon,
    id: "summarize",
    prompt: "Summarize the most important points from this notebook.",
    title: "Summarize sources",
  },
  {
    description: "Find where the sources support or conflict with an idea.",
    icon: FileSearchIcon,
    id: "evidence",
    prompt: "What evidence in these sources supports the central claim?",
    title: "Find evidence",
  },
  {
    description: "Turn the material into concise review questions.",
    icon: ListChecks,
    id: "study",
    prompt: "Create a short study checklist from this notebook.",
    title: "Make a checklist",
  },
  {
    description: "Ask a grounded question and cite the relevant excerpts.",
    icon: MessageQuestionIcon,
    id: "question",
    prompt: "Answer a question using only the notebook sources: ",
    title: "Ask with citations",
  },
];

export interface EmptyStateProps {
  className?: string;
  greeting?: string;
  onSuggestionSelect?: (suggestion: PromptSuggestion) => void;
  subtitle?: string;
  suggestions?: PromptSuggestion[];
}

export function EmptyState({
  className,
  greeting = "Start a source-grounded chat",
  onSuggestionSelect,
  subtitle = "Ask about your notebook sources. Answers stream through the AI SDK and stay UIMessage-compatible in Convex.",
  suggestions = DEFAULT_SUGGESTIONS,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex w-full flex-col items-center justify-center gap-8 px-4 py-16",
        className
      )}
    >
      <div className="flex max-w-xl flex-col items-center gap-2 text-center">
        <h1 className="font-semibold text-3xl text-foreground tracking-tight sm:text-4xl">
          {greeting}
        </h1>
        {subtitle ? (
          <p className="text-muted-foreground text-sm leading-relaxed">
            {subtitle}
          </p>
        ) : null}
      </div>

      <div className="grid w-full max-w-2xl grid-cols-1 gap-2 sm:grid-cols-2">
        {suggestions.map((suggestion) => (
          <SuggestionCard
            key={suggestion.id}
            onSelect={onSuggestionSelect}
            suggestion={suggestion}
          />
        ))}
      </div>
    </div>
  );
}

interface SuggestionCardProps {
  onSelect?: (suggestion: PromptSuggestion) => void;
  suggestion: PromptSuggestion;
}

function SuggestionCard({ onSelect, suggestion }: SuggestionCardProps) {
  return (
    <Card
      className="cursor-pointer rounded-xl transition-colors hover:bg-accent/50"
      render={
        <button
          aria-label={suggestion.title}
          onClick={() => onSelect?.(suggestion)}
          type="button"
        />
      }
    >
      <CardContent className="flex items-start gap-3 p-4">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-foreground">
          <HugeiconsIcon
            className="size-4"
            icon={suggestion.icon}
            strokeWidth={2}
          />
        </span>
        <div className="flex min-w-0 flex-col">
          <span className="font-medium text-sm leading-tight">
            {suggestion.title}
          </span>
          <span className="text-muted-foreground text-xs leading-snug">
            {suggestion.description}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
