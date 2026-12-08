/**
 * Find in document. Page text is the PDF's own text items joined in reading order; matches can
 * span items, and each match maps back to the items (and so the text-layer spans) it covers.
 */
import type { PDFDocumentProxy } from "./pdf-engine";

export interface PageText {
  /** One entry per text-layer span, in the same order PDF.js renders them. */
  readonly items: readonly string[];
  /** Lowercased searchable text: the items with a space where a line ends. */
  readonly text: string;
  /** Start offset of each item in `text`. */
  readonly offsets: readonly number[];
}

export interface FindMatch {
  readonly page: number;
  readonly start: number;
  readonly end: number;
}

/** A highlighted slice of one text-layer span. */
export interface SpanHighlight {
  readonly item: number;
  readonly start: number;
  readonly end: number;
  readonly current: boolean;
}

interface TextItemLike {
  str?: string;
  hasEOL?: boolean;
}

export function buildPageText(rawItems: readonly TextItemLike[]): PageText {
  const items: string[] = [];
  const offsets: number[] = [];
  let text = "";
  for (const item of rawItems) {
    if (item.str === undefined) continue; // marked-content markers: no span
    offsets.push(text.length);
    items.push(item.str);
    text += item.str.toLowerCase();
    if (item.hasEOL) text += " ";
  }
  return { items, text, offsets };
}

export async function extractPageText(doc: PDFDocumentProxy, pageIndex: number): Promise<PageText> {
  const page = await doc.getPage(pageIndex + 1);
  const content = await page.getTextContent();
  return buildPageText(content.items as TextItemLike[]);
}

export function normaliseQuery(query: string): string {
  return query.trim().replace(/\s+/g, " ").toLowerCase();
}

export function findMatches(pages: readonly PageText[], query: string, limit = 500): FindMatch[] {
  const needle = normaliseQuery(query);
  if (!needle) return [];
  const matches: FindMatch[] = [];
  pages.forEach((page, index) => {
    let from = 0;
    while (matches.length < limit) {
      const at = page.text.indexOf(needle, from);
      if (at === -1) break;
      matches.push({ page: index, start: at, end: at + needle.length });
      from = at + Math.max(needle.length, 1);
    }
  });
  return matches;
}

/** Splits page matches into per-span slices for the text layer. */
export function spanHighlights(page: PageText, matches: readonly FindMatch[], currentIndex: number | null, firstIndex: number): SpanHighlight[] {
  const result: SpanHighlight[] = [];
  matches.forEach((match, n) => {
    const current = currentIndex === firstIndex + n;
    for (let item = 0; item < page.items.length; item++) {
      const itemStart = page.offsets[item]!;
      const itemEnd = itemStart + page.items[item]!.length;
      if (itemEnd <= match.start) continue;
      if (itemStart >= match.end) break;
      result.push({
        item,
        start: Math.max(match.start, itemStart) - itemStart,
        end: Math.min(match.end, itemEnd) - itemStart,
        current,
      });
    }
  });
  return result;
}
