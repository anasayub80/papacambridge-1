import { routes } from "@/lib/routes";
import type { BoardSlug } from "./boards";
import { FEATURE_RULES, type FeatureKey } from "./learner-access";

/*
 * Free Features (owner, 18 Dec 2026: More › Features › Free Features opens a small page listing the free
 * features, so a student reaches MCQ Practice and Flashcards from the header). The list is read from the
 * approved classification, `FEATURE_RULES`' free tier (data/learner-access.ts): a feature shows only
 * while its rule is free, and nothing here sets a tier, a limit or an access rule. Each feature opens
 * its existing page on the student's board. Words are the site's own (the menus and the study library).
 *
 * Listed: Past Papers (free, owner; the paper reader, free by owner direction too, is how they open),
 * MCQ Practice (free, owner; `/mcq` says "Free for everyone") and Flashcards (free; the topic pages mark
 * them "Free", and the owner's brief of 18 Dec 2026 puts them under Free Features).
 */

export type FreeFeatureId = "past-papers" | "mcq-solver" | "flashcards";

export interface FreeFeature {
  /** The feature's rule in `FEATURE_RULES`. */
  readonly id: FreeFeatureId;
  /** Other free rules this entry covers: the paper reader is how a past paper opens. */
  readonly covers: readonly FeatureKey[];
  readonly title: string;
  readonly description: string;
  /** Its page is in the learner area, which asks a visitor to sign in first. */
  readonly signIn: boolean;
}

const PAGES: readonly FreeFeature[] = [
  { id: "past-papers", covers: ["reader"], title: "Past Papers", description: "Question papers and mark schemes by year and series.", signIn: false },
  { id: "mcq-solver", covers: [], title: "MCQ Practice", description: "Solve whole multiple-choice papers online, in practice or exam mode, then review every answer.", signIn: false },
  { id: "flashcards", covers: [], title: "Flashcards", description: "Revise key concepts and test your knowledge, topic by topic.", signIn: true },
];

/**
 * Free rules the page leaves out, and why: their free status is not settled, so they are not offered
 * as free features until the owner decides (named in the report of 18 Dec 2026).
 */
export const FREE_FEATURES_LEFT_OUT: Readonly<Partial<Record<FeatureKey, string>>> = {
  annotations: "Free in FEATURE_RULES, but the Student Plans list Full Featured Annotation as a plan benefit; how much is free is not settled",
  mistakes: "A proposed rule (FEATURE_PLAN §4.1), not approved",
  progress: "A proposed rule, not approved, and Track Your Progress is a Student Plan benefit",
  "course-previews": "A proposed rule, not approved",
};

/** The features the page lists: each one only while its rule is free. */
export function freeFeatures(): readonly FreeFeature[] {
  return PAGES.filter((feature) => FEATURE_RULES[feature.id].tier === "free" && feature.covers.every((key) => FEATURE_RULES[key].tier === "free"));
}

/** A free feature's page on the student's board; without one, the page that asks for it. */
export function freeFeatureHref(id: FreeFeatureId, board: BoardSlug | null): string {
  switch (id) {
    case "past-papers":
      return board ? routes.boardPastPapers(board) : routes.boards();
    case "mcq-solver":
      return routes.mcq({ board });
    case "flashcards":
      return routes.learnFlashcardDecks({ board });
  }
}
