import { routes } from "@/lib/routes";
import type { BoardSlug } from "./boards";
import { includedInText, type PricingFeatureId } from "./pricing";

/*
 * Header destinations that have no page yet (owner's menu, 12 Dec 2026). Each one opens the existing
 * placeholder page (`/preview/…`) with what it is, which plan includes it where PRODUCT §2 says so, and
 * the closest pages that do exist. Nothing here invents papers, guidance or dates.
 *
 * Yearly and Topical Solved Past Papers and Mocks / Practice Papers left this list on the owner's
 * brief of 14 Dec 2026 ("Unified catalogue"): they are catalogue categories now, and their old
 * `/preview/…` links redirect there (lib/preview-redirects.ts).
 */

export type NotBuiltPageId = Parameters<typeof routes.notBuilt>[0];

export interface NotBuiltLink {
  readonly label: string;
  readonly href: string;
}

export interface NotBuiltPage {
  readonly id: NotBuiltPageId;
  readonly title: string;
  /** What exists today instead. */
  readonly body: string;
  /** The plan feature it belongs to on the plans page, when the owner listed one. */
  readonly feature?: PricingFeatureId;
  /** The closest real pages for the chosen board. */
  /** `slug` is the header's board, or null before one is chosen (links then open the board list). */
  readonly links: (board: { slug: BoardSlug | null; pastPapersHref: string }) => readonly NotBuiltLink[];
}

export const NOT_BUILT_PAGES: readonly NotBuiltPage[] = [
  {
    id: "grade-thresholds",
    title: "Grade Thresholds",
    body: "A grade thresholds page for each board is not built yet. Today a series' grade thresholds are listed with that series on a subject's past papers page.",
    links: (board) => [{ label: "Find past papers", href: board.pastPapersHref }],
  },
  {
    id: "exam-prep-guidance",
    title: "Exam Prep Guidance",
    body: "Exam prep guidance is not available yet, and what it will cover is not decided.",
    links: (board) => [{ label: "Study resources", href: board.slug ? routes.boardResources(board.slug) : routes.boards() }],
  },
];

/** The not-built page for a `/preview/<id>` path, or undefined for any other placeholder. */
export function notBuiltPage(segments: readonly string[]): NotBuiltPage | undefined {
  if (segments.length !== 1) return undefined;
  return NOT_BUILT_PAGES.find((page) => page.id === segments[0]);
}

/** "Included in the Premium plan" for a page tied to a plan feature, or null. */
export function notBuiltPlanLine(page: NotBuiltPage): string | null {
  return page.feature ? includedInText(page.feature) : null;
}
