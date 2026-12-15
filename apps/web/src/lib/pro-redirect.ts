import { EXAM_BOARDS, isBoardSlug } from "@/data/boards";
import { PRICING_PATH } from "@/data/pricing";
import { planLevel } from "@/data/student-plans";

type Query = Readonly<Record<string, string | string[] | undefined>>;

/**
 * Where the retired `/pro` page sends a visitor (Batch 4B, owner decision D1, 15 Dec 2026): the
 * Student Plans page, keeping a known board and a known level (for that board, or for any board when
 * none is given). Everything else in the old address (`session`, `duration`, `from`) belonged to the
 * exam-session pass and is dropped. The browser keeps a `#plans` fragment across the redirect.
 */
export function proRedirectTarget(query: Query): string {
  const one = (value: string | string[] | undefined) => (typeof value === "string" ? value : undefined);
  const board = one(query.board);
  const level = one(query.level);
  const params = new URLSearchParams();
  if (board && isBoardSlug(board)) {
    params.set("board", board);
    if (level && planLevel(board, level)) params.set("level", level);
  } else if (level && EXAM_BOARDS.some((item) => planLevel(item.slug, level))) {
    params.set("level", level);
  }
  const search = params.toString();
  return search ? `${PRICING_PATH}?${search}` : PRICING_PATH;
}
