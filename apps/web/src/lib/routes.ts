import type { BoardSlug } from "@/data/boards";
import type { ResourceCategoryId } from "@/data/curriculum";

/** Board context lives in the URL: these are the only builders for discovery routes. */
export const routes = {
  boards: () => "/boards",
  board: (board: BoardSlug) => `/boards/${board}`,
  qualification: (board: BoardSlug, qualification: string) => `/boards/${board}/${qualification}`,
  subject: (board: BoardSlug, qualification: string, subject: string) =>
    `/boards/${board}/${qualification}/${subject}`,
  /** Paper listings, notes and the reader arrive in the next UI batch: placeholder routes. */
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
