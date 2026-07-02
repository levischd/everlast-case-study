"use client";

import { code } from "@streamdown/code";
import { createContext, useContext } from "react";
import type { ComponentProps } from "react";
import type { BundledLanguage, Components, ExtraProps } from "streamdown";
import { Streamdown, useIsCodeFenceIncomplete } from "streamdown";
import type { PluggableList } from "unified";

import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Frame, FrameDescription, FrameHeader } from "@/components/ui/frame";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

import { HighlightedCode } from "./highlighted-code";

const MarkdownStreamingContext = createContext(false);

function MarkdownCode({
  children,
  className,
}: ComponentProps<"code"> & ExtraProps) {
  const isStreaming = useContext(MarkdownStreamingContext);
  const isCodeFenceIncomplete = useIsCodeFenceIncomplete();
  const language = className?.replace("language-", "") ?? "text";
  const isInline = !className?.includes("language-");

  if (isInline) {
    return (
      <code className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em]">
        {children}
      </code>
    );
  }

  const shouldRenderPlainText = isStreaming || isCodeFenceIncomplete;

  return (
    <Frame className="my-4">
      <FrameHeader className="px-3 py-2">
        <FrameDescription className="font-medium font-mono text-xs uppercase">
          {language}
        </FrameDescription>
      </FrameHeader>
      <Card>
        <CardContent className="p-0">
          <code className="block max-w-full overflow-x-auto whitespace-pre p-3 font-mono text-sm leading-relaxed">
            {shouldRenderPlainText ? (
              children
            ) : (
              <HighlightedCode language={language as BundledLanguage}>
                {children}
              </HighlightedCode>
            )}
          </code>
        </CardContent>
      </Card>
    </Frame>
  );
}

export type MarkdownComponents = Components;

export const DEFAULT_MARKDOWN_COMPONENTS: Components = {
  caption: ({ children }) => <TableCaption>{children}</TableCaption>,
  code: MarkdownCode,
  input: ({ type, checked }) =>
    type === "checkbox" ? <Checkbox checked={checked} /> : null,
  pre: ({ children }) => <>{children}</>,
  table: ({ children }) => (
    <Frame className="my-4 w-full">
      <Table className="table-fixed" variant="card">
        {children}
      </Table>
    </Frame>
  ),
  tbody: ({ children }) => <TableBody>{children}</TableBody>,
  td: ({ children }) => (
    <TableCell className="whitespace-normal">{children}</TableCell>
  ),
  tfoot: ({ children }) => <TableFooter>{children}</TableFooter>,
  th: ({ children }) => (
    <TableHead className="whitespace-normal">{children}</TableHead>
  ),
  thead: ({ children }) => (
    <TableHeader className="[&_tr]:hover:bg-transparent">
      {children}
    </TableHeader>
  ),

  tr: ({ children }) => <TableRow>{children}</TableRow>,
};

export function Markdown({
  children,
  className,
  components,
  isStreaming = false,
  rehypePlugins,
}: {
  children: string;
  className?: string;
  components?: Components;
  isStreaming?: boolean;
  rehypePlugins?: PluggableList;
}) {
  return (
    <MarkdownStreamingContext.Provider value={isStreaming}>
      <Streamdown
        className={cn(
          "size-full text-sm leading-relaxed [&>*:first-child]:mt-0 [&>*:last-child]:mb-0 [&_a]:font-medium [&_a]:underline [&_a]:underline-offset-4 [&_blockquote]:border-l [&_blockquote]:pl-4 [&_blockquote]:text-muted-foreground [&_h1]:mt-6 [&_h1]:mb-3 [&_h1]:font-semibold [&_h1]:text-xl [&_h2]:mt-5 [&_h2]:mb-2 [&_h2]:font-semibold [&_h2]:text-lg [&_h3]:mt-4 [&_h3]:mb-2 [&_h3]:font-semibold [&_li_p]:my-0 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-5 [&>p]:my-3",
          className
        )}
        components={{ ...DEFAULT_MARKDOWN_COMPONENTS, ...components }}
        mode={isStreaming ? "streaming" : "static"}
        plugins={{ code }}
        rehypePlugins={rehypePlugins}
      >
        {children}
      </Streamdown>
    </MarkdownStreamingContext.Provider>
  );
}
