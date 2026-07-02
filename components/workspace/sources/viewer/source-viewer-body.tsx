"use client";

import { Copy01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import type { Components } from "streamdown";
import { defaultRehypePlugins } from "streamdown";
import type { PluggableList } from "unified";

import { Button } from "@/components/ui/button";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "@/components/ui/menu";
import { SheetPanel } from "@/components/ui/sheet";
import { Markdown } from "@/components/workspace/chat-ui/content/markdown";
import { cn } from "@/lib/utils";

import {
  SOURCE_HIGHLIGHT_CLASS_PREFIX,
  buildSourceHighlightSegments,
  sourceHighlightRehypePlugin,
} from "./source-viewer-highlights";
import type { SourceHighlightKind } from "./source-viewer-highlights";

const COPIED_FEEDBACK_MS = 2000;

const sourceViewerSanitizePlugin: PluggableList[number] = [
  rehypeSanitize,
  {
    ...defaultSchema,
    attributes: {
      ...defaultSchema.attributes,
      code: [...(defaultSchema.attributes?.code ?? []), "metastring"],
      div: [
        ...(defaultSchema.attributes?.div ?? []),
        ["className", /^source-highlight-/u],
      ],
      span: [["className", /^source-highlight-/u]],
    },
    tagNames: [...(defaultSchema.tagNames ?? []), "span"],
  },
];

interface SourceViewerBodyProps {
  className?: string;
  fullText: string;
  highlight?: {
    characterEnd: number;
    characterStart: number;
  };
}

interface SourceViewerScrollPanelProps extends SourceViewerBodyProps {
  copyPassageText?: string;
}

interface SourceViewerCopyMenuProps {
  className?: string;
  copyPassageText?: string;
  fullText: string;
}

function highlightClassName(kind: SourceHighlightKind): string {
  const kindClass = `${SOURCE_HIGHLIGHT_CLASS_PREFIX}${kind}`;

  switch (kind) {
    case "citation": {
      return cn(
        kindClass,
        "rounded-sm bg-amber-200/70 text-foreground dark:bg-amber-500/25",
        "px-0.5"
      );
    }
    default: {
      kind satisfies never;
      return kindClass;
    }
  }
}

function getHighlightKind(
  className: string | undefined
): SourceHighlightKind | null {
  if (!className?.includes(SOURCE_HIGHLIGHT_CLASS_PREFIX)) {
    return null;
  }

  if (className.includes(`${SOURCE_HIGHLIGHT_CLASS_PREFIX}citation`)) {
    return "citation";
  }

  return null;
}

function hasHighlightAnchor(
  className: string | undefined,
  kind: SourceHighlightKind
): boolean {
  return Boolean(
    className?.includes(`${SOURCE_HIGHLIGHT_CLASS_PREFIX}anchor-${kind}`)
  );
}

function createHighlightComponents(): Components {
  const renderHighlightWrapper = (
    Tag: "div" | "span",
    {
      children,
      className,
    }: {
      children?: React.ReactNode;
      className?: string;
    }
  ) => {
    const highlightKind = getHighlightKind(className);

    if (!highlightKind) {
      return <Tag className={className}>{children}</Tag>;
    }

    const anchorRef = hasHighlightAnchor(className, highlightKind)
      ? (node: HTMLSpanElement | null) => {
          node?.scrollIntoView({ block: "center" });
        }
      : undefined;

    return (
      <span className={highlightClassName(highlightKind)} ref={anchorRef}>
        {children}
      </span>
    );
  };

  return {
    div: ({ children, className }) =>
      renderHighlightWrapper("div", { children, className }),
    span: ({ children, className }) =>
      renderHighlightWrapper("span", { children, className }),
  };
}

function SourceViewerCopyMenu({
  className,
  copyPassageText,
  fullText,
}: SourceViewerCopyMenuProps): React.ReactElement {
  const copiedTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(
    () => () => {
      if (copiedTimeoutRef.current) {
        clearTimeout(copiedTimeoutRef.current);
      }
    },
    []
  );

  function showCopiedFeedback() {
    if (copiedTimeoutRef.current) {
      clearTimeout(copiedTimeoutRef.current);
    }

    setCopied(true);
    copiedTimeoutRef.current = setTimeout(() => {
      setCopied(false);
      copiedTimeoutRef.current = null;
    }, COPIED_FEEDBACK_MS);
  }

  async function handleCopyPassage() {
    if (!copyPassageText) {
      return;
    }

    try {
      await navigator.clipboard.writeText(copyPassageText);
    } catch {
      return;
    }

    showCopiedFeedback();
  }

  async function handleCopyAll() {
    if (!fullText) {
      return;
    }

    try {
      await navigator.clipboard.writeText(fullText);
    } catch {
      return;
    }

    showCopiedFeedback();
  }

  return (
    <div className={className}>
      <Menu>
        <MenuTrigger
          aria-label="Copy options"
          render={
            <Button
              className="bg-background hover:bg-neutral-50 data-pressed:bg-neutral-100 dark:bg-background dark:hover:bg-card dark:data-pressed:bg-card"
              size="icon"
              type="button"
              variant="outline"
            />
          }
        >
          <HugeiconsIcon
            icon={copied ? Tick02Icon : Copy01Icon}
            strokeWidth={2}
          />
        </MenuTrigger>
        <MenuPopup align="end" side="bottom">
          <MenuItem disabled={!copyPassageText} onClick={handleCopyPassage}>
            Copy passage
          </MenuItem>
          <MenuItem disabled={!fullText} onClick={handleCopyAll}>
            Copy all
          </MenuItem>
        </MenuPopup>
      </Menu>
    </div>
  );
}

export function SourceViewerScrollPanel({
  copyPassageText,
  fullText,
  highlight,
}: SourceViewerScrollPanelProps): React.ReactElement {
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {fullText.length > 0 ? (
        <SourceViewerCopyMenu
          className="pointer-events-none absolute top-3 right-3 z-10 [&>*]:pointer-events-auto"
          copyPassageText={copyPassageText}
          fullText={fullText}
        />
      ) : null}
      <SheetPanel className="min-h-0 flex-1">
        <SourceViewerBody fullText={fullText} highlight={highlight} />
      </SheetPanel>
    </div>
  );
}

export function SourceViewerBody({
  className,
  fullText,
  highlight,
}: SourceViewerBodyProps): React.ReactElement {
  const segments = useMemo(
    () =>
      buildSourceHighlightSegments({
        fullText,
        highlight,
      }),
    [fullText, highlight]
  );
  const rehypePlugins = useMemo<PluggableList>(
    () => [
      defaultRehypePlugins.raw,
      [sourceHighlightRehypePlugin, segments],
      sourceViewerSanitizePlugin,
      defaultRehypePlugins.harden,
    ],
    [segments]
  );

  const markdownComponents = createHighlightComponents();

  if (fullText.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        No extracted text is available for this source.
      </p>
    );
  }

  return (
    <div className={cn("pt-2", className)}>
      <Markdown components={markdownComponents} rehypePlugins={rehypePlugins}>
        {fullText}
      </Markdown>
    </div>
  );
}
