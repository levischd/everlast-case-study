"use client";

import type { HighlightResult } from "@streamdown/code";
import { createCodePlugin } from "@streamdown/code";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import type { BundledLanguage, ThemeInput } from "streamdown";

interface HighlightedCodeProps {
  children: ReactNode;
  language: BundledLanguage;
  themes?: [ThemeInput, ThemeInput];
}

const defaultPlugin = createCodePlugin();
const MAX_CACHE_SIZE = 200;
const highlightCache = new Map<string, HighlightResult>();
function getHighlightCacheKey(
  code: string,
  language: BundledLanguage,
  themes: [ThemeInput, ThemeInput]
): string {
  return `${language}:${String(themes[0])}:${String(themes[1])}:${code}`;
}

function setHighlightCacheValue(
  cacheKey: string,
  result: HighlightResult
): void {
  if (highlightCache.has(cacheKey)) {
    highlightCache.delete(cacheKey);
  }

  highlightCache.set(cacheKey, result);

  if (highlightCache.size <= MAX_CACHE_SIZE) {
    return;
  }

  const oldestKey = highlightCache.keys().next().value;

  if (oldestKey) {
    highlightCache.delete(oldestKey);
  }
}

function toCssFontStyle(
  fontStyle: number | undefined
): React.CSSProperties["fontStyle"] {
  if (fontStyle === 1) {
    return "italic";
  }
}

function HighlightedCodeInner({ result }: { result: HighlightResult }) {
  return (
    <>
      {result.tokens.map((line, lineIndex) => {
        const lineKey = line
          .map(
            (token) =>
              `${token.content}:${token.htmlStyle?.color ?? ""}:${
                token.fontStyle ?? ""
              }`
          )
          .join("|");
        let tokenOffset = 0;

        return (
          <span className="line font-mono" key={`${lineIndex}:${lineKey}`}>
            {line.map((token) => {
              const tokenKey = `${lineIndex}:${tokenOffset}`;
              tokenOffset += token.content.length;

              return (
                <span
                  key={tokenKey}
                  style={{
                    ...token.htmlStyle,
                    fontStyle: toCssFontStyle(token.fontStyle),
                  }}
                >
                  {token.content}
                </span>
              );
            })}
            {lineIndex < result.tokens.length - 1 ? "\n" : ""}
          </span>
        );
      })}
    </>
  );
}

export function HighlightedCode({
  children,
  language,
  themes = defaultPlugin.getThemes(),
}: HighlightedCodeProps) {
  const code = typeof children === "string" ? children : "";
  const cacheKey = getHighlightCacheKey(code, language, themes);
  const [result, setResult] = useState<HighlightResult | null>(
    () => highlightCache.get(cacheKey) ?? null
  );

  useEffect(() => {
    let cancelled = false;
    const cachedResult = highlightCache.get(cacheKey);

    if (cachedResult) {
      setResult(cachedResult);
      return;
    }

    setResult(null);
    const syncResult = defaultPlugin.highlight(
      { code, language, themes },
      (asyncResult) => {
        setHighlightCacheValue(cacheKey, asyncResult);

        if (!cancelled) {
          setResult(asyncResult);
        }
      }
    );

    if (syncResult) {
      setHighlightCacheValue(cacheKey, syncResult);
      setResult(syncResult);
    }

    return () => {
      cancelled = true;
    };
  }, [cacheKey, code, language, themes]);

  if (!result) {
    return code;
  }

  return <HighlightedCodeInner result={result} />;
}
