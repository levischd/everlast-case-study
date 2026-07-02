"use client";

import { useCallback, useSyncExternalStore } from "react";

const BREAKPOINTS = {
  "2xl": 1536,
  "3xl": 1600,
  "4xl": 2000,
  lg: 1024,
  md: 800,
  sm: 640,
  xl: 1280,
} as const;

type Breakpoint = keyof typeof BREAKPOINTS;

type BreakpointQuery =
  | Breakpoint
  | `max-${Breakpoint}`
  | `${Breakpoint}:max-${Breakpoint}`;

export type MediaQueryInput = {
  min?: Breakpoint | number;
  max?: Breakpoint | number;
  /** Touch-like input (finger). Use "fine" for mouse/trackpad. */
  pointer?: "coarse" | "fine";
};

export function useMediaQuery(
  query: BreakpointQuery | MediaQueryInput | (string & {})
): boolean {
  let mediaQuery: string;

  if (typeof query !== "string") {
    const parts: string[] = [];

    if (query.min != null) {
      const px =
        typeof query.min === "number" ? query.min : BREAKPOINTS[query.min];
      parts.push(`(min-width: ${px}px)`);
    }

    if (query.max != null) {
      const px =
        typeof query.max === "number" ? query.max : BREAKPOINTS[query.max];
      parts.push(`(max-width: ${px - 1}px)`);
    }

    if (query.pointer === "coarse") parts.push("(pointer: coarse)");
    if (query.pointer === "fine") parts.push("(pointer: fine)");
    mediaQuery = parts.length > 0 ? parts.join(" and ") : "(min-width: 0px)";
  } else if (query.startsWith("(")) {
    mediaQuery = query;
  } else {
    const parts: string[] = [];

    for (const segment of query.split(":")) {
      if (segment.startsWith("max-")) {
        const breakpoint = segment.slice(4);

        if (breakpoint in BREAKPOINTS) {
          parts.push(
            `(max-width: ${BREAKPOINTS[breakpoint as Breakpoint] - 1}px)`
          );
        }
      } else if (segment in BREAKPOINTS) {
        parts.push(`(min-width: ${BREAKPOINTS[segment as Breakpoint]}px)`);
      }
    }

    mediaQuery = parts.length > 0 ? parts.join(" and ") : query;
  }

  const subscribe = useCallback(
    (callback: () => void) => {
      if (typeof window === "undefined") return () => {};
      const mql = window.matchMedia(mediaQuery);
      mql.addEventListener("change", callback);
      return () => mql.removeEventListener("change", callback);
    },
    [mediaQuery]
  );

  const getSnapshot = useCallback(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia(mediaQuery).matches;
  }, [mediaQuery]);

  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
