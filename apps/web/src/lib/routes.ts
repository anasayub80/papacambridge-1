import type { BoardSlug } from "@/data/boards";
import type { ResourceCategoryId } from "@/data/curriculum";

function withParams(path: string, params: Record<string, string | null | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) search.set(key, value);
  const query = search.toString();
  return query ? `${path}?${query}` : path;
}

/** Board context lives in the URL: these are the only builders for discovery routes. */
export const routes = {
  boards: () => "/boards",
  board: (board: BoardSlug) => `/boards/${board}`,
  qualification: (board: BoardSlug, qualification: string) => `/boards/${board}/${qualification}`,
  subject: (board: BoardSlug, qualification: string, subject: string) =>
    `/boards/${board}/${qualification}/${subject}`,
  /** Sample past-paper listing. `params` holds the filters (year, session, paper, …). */
  pastPapers: (
    board: BoardSlug,
    qualification: string,
    subject: string,
    params: Record<string, string | null | undefined> = {},
  ) => withParams(`/boards/${board}/${qualification}/${subject}/past-papers`, params),
  /** Reading workspace for a paper (`2025-mj-42`) or a series document (`2025-mj-gt`). */
  paper: (
    board: BoardSlug,
    qualification: string,
    subject: string,
    item: string,
    params: { doc?: string; view?: "split"; side?: string } = {},
  ) => withParams(`/boards/${board}/${qualification}/${subject}/past-papers/${item}`, params),
  /** Notes, topical papers and other categories arrive in later UI batches: placeholder routes. */
  subjectResource: (
    board: BoardSlug,
    qualification: string,
    subject: string,
    category: ResourceCategoryId,
  ) => `/preview/boards/${board}/${qualification}/${subject}/${category}`,
  /** Full results page. `type` narrows the category; `board` limits results to one board. */
  search: (query?: string, options: { type?: string; board?: BoardSlug } = {}) => {
    const params = new URLSearchParams();
    const q = query?.trim();
    if (q) params.set("q", q);
    if (options.type && options.type !== "all") params.set("type", options.type);
    if (options.board) params.set("board", options.board);
    const search = params.toString();
    return search ? `/search?${search}` : "/search";
  },
} as const;
