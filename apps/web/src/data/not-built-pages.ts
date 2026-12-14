import { routes } from "@/lib/routes";
import type { BoardSlug } from "./boards";
import { includedInText, planHref, STUDENT_PLANS, tiersIncluding, type PricingFeatureId } from "./pricing";

/*
 * Header destinations that have no page yet (owner's menu, 12 Dec 2026). Each one opens the existing
 * placeholder page (`/preview/…`) with what it is, which plan includes it where PRODUCT §2 says so, and
 * the closest pages that do exist. Nothing here invents papers, guidance or dates.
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

/**
 * The way to the plans: the lowest plan that includes the feature, or the plans page while no plan's
 * inclusions are confirmed (Go, Plus, Pro and Ultra, owner brief 14 Dec 2026), never a guessed plan.
 */
function planLink(feature: PricingFeatureId): NotBuiltLink {
  const plan = tiersIncluding(feature)[0];
  return plan ? { label: `See the ${plan.name} plan`, href: planHref(plan.id) } : { label: `See ${STUDENT_PLANS}`, href: planHref() };
}

export const NOT_BUILT_PAGES: readonly NotBuiltPage[] = [
  {
    id: "yearly-solved-papers",
    title: "Yearly Solved Past Papers",
    feature: "yearly-papers",
    body: "Solved yearly past papers and their videos are not available yet. You can read the yearly past papers and their mark schemes today.",
    links: (board) => [
      { label: "Yearly past papers", href: board.pastPapersHref },
      planLink("yearly-papers"),
    ],
  },
  {
    id: "topical-solved-papers",
    title: "Topical Solved Past Papers",
    feature: "topical-papers",
    body: "Solved topical past papers are not available yet. You can browse the topical past papers today.",
    links: (board) => [
      { label: "Topical past papers", href: board.slug ? routes.boardTopical(board.slug) : routes.boards() },
      planLink("topical-papers"),
    ],
  },
  {
    id: "mock-papers",
    title: "Mocks / Practice Papers",
    feature: "mock-papers",
    body: "A page of mock and practice papers is not available yet. Sample mock exams for two subjects are in My learning after you sign in.",
    links: () => [
      { label: "Sample mock exams", href: routes.learn() },
      planLink("mock-papers"),
    ],
  },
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
