import type { AccessStateId } from "./pro";

/*
 * Presentation-only access model for the learner portal (Phase 1B.1). It decides which label a
 * tool shows (open, included with Pro, Pro, planned, not decided) and nothing else: it grants,
 * checks and blocks nothing. Real entitlements are enforced on the server in Phase 5 (BLUEPRINT).
 *
 * `basis` records where each rule comes from, so unresolved rules are never shown as decided:
 * "owner" = owner direction (9 Dec 2026, PRODUCT §2); "proposed" = FEATURE_PLAN §4.1, not
 * approved; "undecided" = open question.
 */

export type LearnerToolId =
  | "revision-notes"
  | "flashcards"
  | "revision-videos"
  | "crash-courses"
  | "past-papers"
  | "mcq-solver"
  | "topic-questions"
  | "mock-exams"
  | "solving-videos"
  | "strengths"
  | "mistakes"
  | "custom-tests"
  | "progress"
  | "study-assistant"
  | "study-planner";

export type ToolTier = "free" | "pro" | "undecided";
export type RuleBasis = "owner" | "proposed" | "undecided";

export interface ToolRule {
  readonly tier: ToolTier;
  readonly basis: RuleBasis;
  /** Built today (a public page exists), or the phase it is planned for. */
  readonly built: true | { readonly phase: string };
  /** A qualifier shown with the rule, e.g. "Inclusion rules not decided". */
  readonly note?: string;
}

export const TOOL_RULES: Readonly<Record<LearnerToolId, ToolRule>> = {
  "revision-notes": { tier: "free", basis: "proposed", built: true },
  flashcards: { tier: "free", basis: "proposed", built: { phase: "1B.4" } },
  "revision-videos": { tier: "pro", basis: "owner", built: { phase: "1B.6" } },
  "crash-courses": { tier: "pro", basis: "owner", built: true, note: "Which crash courses Pro includes is not decided" },
  "past-papers": { tier: "free", basis: "owner", built: true },
  "mcq-solver": { tier: "free", basis: "owner", built: { phase: "1B.3" } },
  "topic-questions": { tier: "free", basis: "proposed", built: { phase: "1B.4" } },
  "mock-exams": { tier: "undecided", basis: "undecided", built: { phase: "1B.8" } },
  "solving-videos": { tier: "pro", basis: "owner", built: { phase: "1B.6" } },
  strengths: { tier: "undecided", basis: "undecided", built: { phase: "1B.9" } },
  mistakes: { tier: "free", basis: "proposed", built: { phase: "1B.3" } },
  "custom-tests": { tier: "undecided", basis: "undecided", built: { phase: "1B.8" } },
  progress: { tier: "free", basis: "proposed", built: { phase: "1B.9" } },
  "study-assistant": { tier: "pro", basis: "owner", built: { phase: "1B.7" }, note: "Prototype in the reader; no AI yet" },
  "study-planner": { tier: "undecided", basis: "undecided", built: { phase: "1B.9" } },
};

/** What the student's sample access means for a Pro rule. */
export function hasProAccess(access: AccessStateId): boolean {
  return access === "active" || access === "expiring";
}

export type ToolBadge =
  | { readonly kind: "planned"; readonly label: string }
  | { readonly kind: "pro-included"; readonly label: string }
  | { readonly kind: "pro"; readonly label: string }
  | { readonly kind: "undecided"; readonly label: string }
  | { readonly kind: "free"; readonly label: string };

/**
 * The labels a tool row shows. A Pro tool says "Included with Pro" while a sample pass runs and
 * "Pro" otherwise; it is never hidden. Planned tools say so first, whatever the tier.
 */
export function toolBadges(id: LearnerToolId, access: AccessStateId): ToolBadge[] {
  const rule = TOOL_RULES[id];
  const badges: ToolBadge[] = [];
  if (rule.built !== true) badges.push({ kind: "planned", label: `Planned · ${rule.built.phase}` });
  if (rule.tier === "pro") {
    badges.push(hasProAccess(access) ? { kind: "pro-included", label: "Included with Pro" } : { kind: "pro", label: "Pro" });
  } else if (rule.tier === "undecided") {
    badges.push({ kind: "undecided", label: "Free or Pro not decided" });
  } else if (rule.basis !== "owner") {
    badges.push({ kind: "free", label: "Free (proposed)" });
  } else {
    badges.push({ kind: "free", label: "Free" });
  }
  return badges;
}

/**
 * Pro and separately bought items are independent: buying Pro does not grant packs or courses, and
 * Pro ending does not remove them or any learning history (owner direction, 9 Dec 2026).
 */
export const OWNERSHIP_RULES = {
  proIncludesPurchases: false,
  expiryKeepsPurchases: true,
  expiryKeepsHistory: true,
  autoRenew: false,
} as const;
