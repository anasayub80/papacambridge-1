import type { BoardSlug } from "@/data/boards";
import {
  SYNTHETIC_SEARCH_ITEMS,
  paperSearchItems,
  type SearchItemKind,
  type SearchableItem,
} from "@/data/synthetic-catalog";

export interface SearchQueryOptions {
  readonly query: string;
  /**
   * The chosen exam board. Search covers this board only (owner brief, 14 Dec 2026): the index is
   * restricted to it before anything is scored, so another board's subject, paper, course or
   * resource can never be returned and then hidden.
   */
  readonly board: BoardSlug;
  readonly kind?: SearchItemKind | "all";
  readonly limit?: number;
}

/** The search index split by board once, so a search only ever reads its own board's entries. */
let byBoard: Map<BoardSlug, SearchableItem[]> | null = null;
let indexedFrom: readonly SearchableItem[] | null = null;
export function boardSearchIndex(board: BoardSlug, items: readonly SearchableItem[] = SYNTHETIC_SEARCH_ITEMS): readonly SearchableItem[] {
  if (items !== SYNTHETIC_SEARCH_ITEMS) return items.filter((item) => item.boardSlug === board);
  if (!byBoard || indexedFrom !== items) {
    byBoard = new Map();
    for (const item of items) {
      const list = byBoard.get(item.boardSlug) ?? [];
      list.push(item);
      byBoard.set(item.boardSlug, list);
    }
    indexedFrom = items;
  }
  return byBoard.get(board) ?? [];
}

function normalize(input: string): string {
  return input
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function compactCode(input: string): string {
  return input.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function scoreItem(
  item: SearchableItem,
  normQuery: string,
  tokens: string[],
  compactQuery: string,
): number {
  if (!normQuery) return 10;

  let score = 0;
  const normTitle = normalize(item.title);
  const normSubtitle = normalize(item.subtitle);
  const normBoard = normalize(item.boardCode);
  const normQual = normalize(item.qualification ?? "");
  const normCode = normalize(item.syllabusCode ?? "");
  const normAliases = (item.aliasCodes ?? []).map(normalize);
  const normPaper = normalize(item.paperIdentifier ?? "");
  const compactPaper = compactCode(item.paperIdentifier ?? "");
  const haystack = [
    normTitle,
    normSubtitle,
    normBoard,
    normQual,
    normCode,
    ...normAliases,
    normPaper,
    ...item.keywords.map(normalize),
  ].join(" ");
  const compactHaystack = compactCode(haystack);

  // Exact matches on syllabus code or paper identifier score highest. A bare syllabus code
  // means the subject (the way into its papers); a longer paper ID means that paper.
  const exactCode = Boolean(normCode) && normCode === normQuery;
  if (exactCode) score += item.kind === "subject" ? 170 : 120;
  if (normAliases.includes(normQuery)) score += item.kind === "subject" ? 165 : 115;
  if (compactPaper && compactQuery.length >= 4 && compactPaper.includes(compactQuery) && !exactCode) {
    score += 130;
  }
  if (normTitle === normQuery) score += 100;
  if (normBoard === normQuery) score += 90;
  if (normTitle.includes(normQuery)) score += 55;
  if (normSubtitle.includes(normQuery)) score += 30;

  // All tokens must match somewhere in haystack or compact code form
  const matchedAllTokens = tokens.every(
    (token) =>
      haystack.includes(token) ||
      (compactCode(token).length >= 3 && compactHaystack.includes(compactCode(token))),
  );

  if (!matchedAllTokens && score === 0) {
    return 0;
  }

  if (matchedAllTokens) {
    score += 25 + tokens.length * 8;
  }

  return score;
}

export function runSyntheticSearch(
  options: SearchQueryOptions,
  items: readonly SearchableItem[] = SYNTHETIC_SEARCH_ITEMS,
): SearchableItem[] {
  const { query, board, kind = "all", limit = 12 } = options;
  const normQuery = normalize(query);
  const tokens = normQuery ? normQuery.split(" ").filter(Boolean) : [];
  const compactQuery = compactCode(query);

  const scored: Array<{ item: SearchableItem; score: number }> = [];

  // A pasted paper identifier resolves to that exact paper (or series), ranked above everything,
  // when it belongs to the chosen board.
  const exact = paperSearchItems(query).filter((item) => item.boardSlug === board && (kind === "all" || item.kind === kind));
  for (const item of exact) scored.push({ item, score: 1000 });
  const exactIds = new Set(exact.map((item) => item.id));

  for (const item of boardSearchIndex(board, items)) {
    if (exactIds.has(item.id)) continue;
    if (kind !== "all" && item.kind !== kind) {
      continue;
    }
    const score = scoreItem(item, normQuery, tokens, compactQuery);
    if (score > 0) {
      scored.push({ item, score });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title));
  // One row per entry: an id can be generated twice (a paper and its series), and React keys need it once.
  const seen = new Set<string>();
  const unique = scored.filter(({ item }) => !seen.has(item.id) && Boolean(seen.add(item.id)));
  return unique.slice(0, limit).map((entry) => entry.item);
}
