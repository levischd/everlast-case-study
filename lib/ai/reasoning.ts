/**
 * OpenAI streams reasoning summaries as a sequence of blocks, each of which
 * opens with a short bold Markdown heading on its own line, e.g.
 *
 *   **Analyzing the request**
 *
 *   The user is asking about ...
 *
 * These helpers pull those headings out so the UI can surface the current
 * block's title next to the loading indicator while the model is thinking.
 */

// Matches a full-line bold heading (`**...**`) at the start of the text or a
// line. Requiring the bold span to occupy the whole line avoids picking up
// inline emphasis inside a block's body, and the closing `**` requirement means
// half-streamed headings are ignored until they complete.
const HEADING_PATTERN =
  /(?:^|\n)[ \t]*\*\*(?!\s)(?<heading>[^\n]+?)\*\*[ \t]*(?=\n|$)/gu;

function normalizeNewlines(text: string): string {
  return text.replaceAll(/\r\n?/gu, "\n");
}

export function extractReasoningHeadings(text: string): string[] {
  const normalized = normalizeNewlines(text);
  const pattern = new RegExp(HEADING_PATTERN.source, HEADING_PATTERN.flags);
  const headings: string[] = [];

  let match = pattern.exec(normalized);
  while (match !== null) {
    const heading = match.groups?.heading?.trim();
    if (heading) {
      headings.push(heading);
    }
    match = pattern.exec(normalized);
  }

  return headings;
}

/**
 * Returns the heading of the reasoning block the model is currently working
 * through — the last completed heading across all reasoning blocks. Returns
 * `null` while no complete heading has streamed yet, so the caller can keep
 * showing the previous block's heading (or just the loader) without flicker.
 */
export function getActiveReasoningHeading(
  reasoningTexts: string[]
): string | null {
  const headings = extractReasoningHeadings(reasoningTexts.join("\n\n"));
  return headings.at(-1) ?? null;
}
