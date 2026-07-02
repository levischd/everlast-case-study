import type {
  Element,
  ElementContent,
  Parents,
  Root,
  RootContent,
  Text,
} from "hast";

export const SOURCE_HIGHLIGHT_CLASS_PREFIX = "source-highlight-";

export type SourceHighlightKind = "citation";

export interface SourceHighlightSegment {
  end: number;
  kind: SourceHighlightKind;
  start: number;
}

interface HighlightCandidate extends SourceHighlightSegment {
  order: number;
  priority: number;
}

interface BuildSourceHighlightSegmentsArgs {
  fullText: string;
  highlight?: {
    characterEnd: number;
    characterStart: number;
  };
}

const HIGHLIGHT_PRIORITY: Record<SourceHighlightKind, number> = {
  citation: 1,
};

const SKIPPED_ELEMENT_TAGS = new Set(["code", "pre", "script", "style"]);

function clampRange(
  range: SourceHighlightSegment,
  fullTextLength: number
): SourceHighlightSegment | null {
  const start = Math.max(0, Math.min(range.start, fullTextLength));
  const end = Math.max(start, Math.min(range.end, fullTextLength));

  if (end <= start) {
    return null;
  }

  return { end, kind: range.kind, start };
}

function chooseCandidate(
  candidates: HighlightCandidate[]
): HighlightCandidate | null {
  if (candidates.length === 0) {
    return null;
  }

  const [selected] = candidates.toSorted(
    (left, right) =>
      right.priority - left.priority ||
      left.start - right.start ||
      left.order - right.order
  );

  return selected ?? null;
}

export function buildSourceHighlightSegments({
  fullText,
  highlight,
}: BuildSourceHighlightSegmentsArgs): SourceHighlightSegment[] {
  const candidates: HighlightCandidate[] = [];
  let order = 0;

  if (highlight) {
    const clamped = clampRange(
      {
        end: highlight.characterEnd,
        kind: "citation",
        start: highlight.characterStart,
      },
      fullText.length
    );

    if (clamped) {
      candidates.push({
        ...clamped,
        order,
        priority: HIGHLIGHT_PRIORITY.citation,
      });
      order += 1;
    }
  }

  if (candidates.length === 0) {
    return [];
  }

  const boundaries = [
    ...new Set(candidates.flatMap((range) => [range.start, range.end])),
  ].toSorted((left, right) => left - right);
  const segments: SourceHighlightSegment[] = [];

  for (let index = 0; index < boundaries.length - 1; index += 1) {
    const start = boundaries[index];
    const end = boundaries[index + 1];

    if (start === undefined || end === undefined || end <= start) {
      continue;
    }

    const covering = candidates.filter(
      (range) => range.start <= start && range.end >= end
    );
    const selected = chooseCandidate(covering);

    if (!selected) {
      continue;
    }

    const previous = segments.at(-1);

    if (previous && previous.end === start && previous.kind === selected.kind) {
      previous.end = end;
      continue;
    }

    segments.push({
      end,
      kind: selected.kind,
      start,
    });
  }

  return segments;
}

function isParent(node: Root | RootContent | ElementContent): node is Parents {
  return "children" in node && Array.isArray(node.children);
}

function getNodeOffsetRange(node: Text): { end: number; start: number } | null {
  const start = node.position?.start.offset;
  const end = node.position?.end.offset;

  if (typeof start !== "number" || typeof end !== "number" || end <= start) {
    return null;
  }

  return { end, start };
}

function getClassName(kind: SourceHighlightKind, anchor: boolean): string[] {
  const classNames = [`${SOURCE_HIGHLIGHT_CLASS_PREFIX}${kind}`];

  if (anchor) {
    classNames.push(`${SOURCE_HIGHLIGHT_CLASS_PREFIX}anchor-${kind}`);
  }

  return classNames;
}

function shouldAttachAnchor(anchorAttached: boolean): boolean {
  if (anchorAttached) {
    return false;
  }

  return true;
}

function createHighlightSpan(
  kind: SourceHighlightKind,
  value: string,
  anchorState: { citation: boolean }
): Element {
  const attachAnchor = shouldAttachAnchor(anchorState.citation);

  if (attachAnchor) {
    anchorState.citation = true;
  }

  return {
    children: [{ type: "text", value }],
    properties: {
      className: getClassName(kind, attachAnchor),
    },
    tagName: "span",
    type: "element",
  };
}

function findCoveringSegment(
  segments: SourceHighlightSegment[],
  start: number,
  end: number
): SourceHighlightSegment | null {
  return (
    segments.find((segment) => segment.start <= start && segment.end >= end) ??
    null
  );
}

function splitTextNode(
  node: Text,
  segments: SourceHighlightSegment[],
  anchorState: { citation: boolean }
): ElementContent[] {
  const range = getNodeOffsetRange(node);

  if (!range) {
    return [node];
  }

  const sourceLength = range.end - range.start;

  if (sourceLength !== node.value.length) {
    const coveringSegment = findCoveringSegment(
      segments,
      range.start,
      range.end
    );

    return coveringSegment
      ? [createHighlightSpan(coveringSegment.kind, node.value, anchorState)]
      : [node];
  }

  const overlappingSegments = segments.filter(
    (segment) => segment.start < range.end && segment.end > range.start
  );

  if (overlappingSegments.length === 0) {
    return [node];
  }

  const output: ElementContent[] = [];
  let cursor = range.start;

  for (const segment of overlappingSegments) {
    const start = Math.max(cursor, segment.start, range.start);
    const end = Math.min(segment.end, range.end);

    if (end <= start) {
      continue;
    }

    if (start > cursor) {
      output.push({
        type: "text",
        value: node.value.slice(cursor - range.start, start - range.start),
      });
    }

    output.push(
      createHighlightSpan(
        segment.kind,
        node.value.slice(start - range.start, end - range.start),
        anchorState
      )
    );
    cursor = end;
  }

  if (cursor < range.end) {
    output.push({
      type: "text",
      value: node.value.slice(cursor - range.start),
    });
  }

  return output;
}

function applyHighlightsToParent(
  parent: Parents,
  segments: SourceHighlightSegment[],
  anchorState: { citation: boolean }
): void {
  const nextChildren: (ElementContent | RootContent)[] = [];

  for (const child of parent.children) {
    if (child.type === "text") {
      nextChildren.push(...splitTextNode(child, segments, anchorState));
      continue;
    }

    if (
      child.type === "element" &&
      !SKIPPED_ELEMENT_TAGS.has(child.tagName) &&
      isParent(child)
    ) {
      applyHighlightsToParent(child, segments, anchorState);
    }

    nextChildren.push(child);
  }

  parent.children = nextChildren as Parents["children"];
}

export function applySourceHighlights(
  tree: Root,
  segments: SourceHighlightSegment[]
): void {
  if (segments.length === 0) {
    return;
  }

  applyHighlightsToParent(tree, segments, {
    citation: false,
  });
}

export function sourceHighlightRehypePlugin(
  segments: SourceHighlightSegment[] = []
): (tree: Root) => void {
  return (tree) => {
    applySourceHighlights(tree, segments);
  };
}
