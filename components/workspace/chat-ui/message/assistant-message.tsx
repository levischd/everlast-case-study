"use client";

import type { ComponentProps } from "react";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import { defaultRehypePlugins } from "streamdown";
import type { PluggableList } from "unified";

import { SourceCitationBadge } from "@/components/workspace/sources/source-citation-badge";
import type { MyUIMessage } from "@/lib/ai/messages";
import { getActiveReasoningHeading } from "@/lib/ai/reasoning";
import { cn } from "@/lib/utils";

import { Markdown } from "../content/markdown";
import { MessageActions } from "./message-actions";
import { ReasoningStatus } from "./reasoning-status";
import { getTextContent } from "./user-message";

const CITATION_LINK_PREFIX = "everlastlm-citation:";
const CITATION_PROTOCOL = "everlastlm-citation";

const citationRehypePlugins: PluggableList = [
  defaultRehypePlugins.raw,
  [
    rehypeSanitize,
    {
      ...defaultSchema,
      attributes: {
        ...defaultSchema.attributes,
        code: [...(defaultSchema.attributes?.code ?? []), "metastring"],
      },
      protocols: {
        ...defaultSchema.protocols,
        href: [
          ...(defaultSchema.protocols?.href ?? []),
          "tel",
          CITATION_PROTOCOL,
        ],
      },
    },
  ],
  defaultRehypePlugins.harden,
];

type MarkdownComponents = NonNullable<
  ComponentProps<typeof Markdown>["components"]
>;

export interface AssistantMessageProps {
  className?: string;
  isActive?: boolean;
  message: MyUIMessage;
}

function renderTextWithCitationLinks(text: string, message: MyUIMessage) {
  const citations = message.metadata?.citations ?? [];

  if (citations.length === 0) {
    return text;
  }

  const citationLabels = new Set(citations.map((citation) => citation.label));
  let renderedText = "";
  let cursor = 0;

  while (cursor < text.length) {
    const openingBracketIndex = text.indexOf("[", cursor);

    if (openingBracketIndex === -1) {
      renderedText += text.slice(cursor);
      break;
    }

    const closingBracketIndex = text.indexOf("]", openingBracketIndex + 1);

    if (closingBracketIndex === -1) {
      renderedText += text.slice(cursor);
      break;
    }

    const label = text.slice(openingBracketIndex + 1, closingBracketIndex);
    const citationText = text.slice(
      openingBracketIndex,
      closingBracketIndex + 1
    );

    renderedText += text.slice(cursor, openingBracketIndex);
    renderedText += citationLabels.has(label)
      ? `[${label}](${CITATION_LINK_PREFIX}${encodeURIComponent(label)})`
      : citationText;
    cursor = closingBracketIndex + 1;
  }

  return renderedText;
}

function createCitationComponents(
  message: MyUIMessage
): MarkdownComponents | undefined {
  const citations = message.metadata?.citations ?? [];

  if (citations.length === 0) {
    return;
  }

  const citationsByLabel = new Map(
    citations.map((citation) => [citation.label, citation])
  );

  return {
    a: ({ href, children, ...props }) => {
      if (typeof href !== "string" || !href.startsWith(CITATION_LINK_PREFIX)) {
        return (
          <a href={href} {...props}>
            {children}
          </a>
        );
      }

      const label = decodeURIComponent(href.slice(CITATION_LINK_PREFIX.length));
      const citation = citationsByLabel.get(label);

      if (!citation) {
        return <>{children}</>;
      }

      return (
        <SourceCitationBadge
          citation={citation}
          className="mx-0.5 translate-y-[-0.08em]"
        />
      );
    },
  };
}

function getReasoningTexts(message: MyUIMessage): string[] {
  const texts: string[] = [];

  for (const part of message.parts) {
    if (part.type === "reasoning") {
      texts.push(part.text);
    }
  }

  return texts;
}

export function AssistantMessage({
  className,
  isActive = false,
  message,
}: AssistantMessageProps) {
  const textContent = getTextContent(message);
  const hasTextContent = message.parts.some(
    (part) => part.type === "text" && part.text.length > 0
  );
  const reasoningHeading =
    isActive && !hasTextContent
      ? getActiveReasoningHeading(getReasoningTexts(message))
      : null;
  const sourceUrls = message.parts.filter((part) => part.type === "source-url");
  const citationComponents = createCitationComponents(message);

  return (
    <div className={cn("group flex w-full min-w-0 flex-col gap-1", className)}>
      <div className="flex flex-col gap-3">
        {isActive && !hasTextContent ? (
          <ReasoningStatus heading={reasoningHeading} />
        ) : null}

        {message.parts.map((part, index) => {
          const key = `${message.id}-part-${index}`;

          switch (part.type) {
            case "text": {
              if (part.text.length === 0) {
                return null;
              }

              return (
                <Markdown
                  components={citationComponents}
                  isStreaming={part.state === "streaming"}
                  key={key}
                  rehypePlugins={citationRehypePlugins}
                >
                  {renderTextWithCitationLinks(part.text, message)}
                </Markdown>
              );
            }
            case "reasoning": {
              return null;
            }
            case "custom":
            case "file":
            case "reasoning-file":
            case "source-document":
            case "source-url":
            case "step-start":
            case "tool-expandChunk":
            case "tool-listSources":
            case "tool-readChunkRange":
            case "tool-search":
            case "dynamic-tool": {
              return null;
            }
            default: {
              if (part.type.startsWith("data-")) {
                return null;
              }

              return null;
            }
          }
        })}

        {sourceUrls.length > 0 ? (
          <SourceList
            sources={sourceUrls.map((part) => ({
              title: part.title,
              url: part.url,
            }))}
          />
        ) : null}

        {!isActive && !hasTextContent ? (
          <p className="text-muted-foreground text-sm">
            Antwort konnte nicht generiert werden. Bitte erneut versuchen.
          </p>
        ) : null}
      </div>

      {!isActive && hasTextContent ? (
        <MessageActions
          className="opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100"
          text={textContent}
        />
      ) : null}
    </div>
  );
}

interface SourceListProps {
  sources: { title?: string; url: string }[];
}

function SourceList({ sources }: SourceListProps) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {sources.map((source) => (
        <a
          className="inline-flex items-center rounded-full border bg-muted px-2.5 py-1 text-muted-foreground text-xs transition-colors hover:bg-accent hover:text-foreground"
          href={source.url}
          key={source.url}
          rel="noreferrer"
          target="_blank"
        >
          {source.title ?? new URL(source.url).hostname}
        </a>
      ))}
    </div>
  );
}
