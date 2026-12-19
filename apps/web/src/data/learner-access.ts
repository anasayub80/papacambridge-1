import { STUDENT_PLAN, STUDENT_PLANS, planHref, tiersIncluding, type PricingFeatureId } from "./pricing";
import type { AccessStateId } from "./pro-sessions";
import type { ProBenefitId } from "./pro-benefit-ids";

/*
 * The one source of truth for how features are presented as Free or Pro (Phase 1B.1, extended in
 * 1B.2): the learner workspaces, the topic workspace, the public comparison table, the benefit
 * explorer, the homepage Pro band and the account screens all read these rules. They decide which
 * label a feature shows and nothing else: they grant, check and block nothing. Real entitlements
 * are enforced on the server in Phase 5 (BLUEPRINT).
 *
 * `basis` records where each rule comes from, so unresolved rules are never shown as decided:
 * "owner" = owner direction (9 Dec 2026 and the 1B.2 brief, PRODUCT §2); "proposed" =
 * FEATURE_PLAN §4.1, not approved; "undecided" = open question.
 */

/** Study tools inside a subject workspace. */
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

/** Public features that are not a workspace tool. */
/** No free topical papers: Topical Past Papers are a product only (owner, 18 Dec 2026). */
export type PublicFeatureId = "reader" | "annotations" | "course-previews" | "full-courses" | "study-packs";

export type FeatureKey = LearnerToolId | PublicFeatureId;

/** "separate": sold on its own (study packs, courses), outside Free and Pro. */
export type ToolTier = "free" | "pro" | "undecided" | "separate";
export type RuleBasis = "owner" | "proposed" | "undecided";

export interface ToolRule {
  readonly tier: ToolTier;
  readonly basis: RuleBasis;
  /** Built today (a page exists), or the phase it is planned for. */
  readonly built: true | { readonly phase: string };
  /** A qualifier shown with the rule, e.g. "Which crash courses Pro includes is not decided". */
  readonly note?: string;
  /**
   * For a "pro" tool: the plans-page feature that covers it (owner, 12 Dec 2026, PRODUCT §2 "Plans"),
   * so its labels name the plans that include it. Left out where the owner's list doesn't say.
   */
  readonly plan?: PricingFeatureId;
}

export const FEATURE_RULES: Readonly<Record<FeatureKey, ToolRule>> = {
  "revision-notes": {
    tier: "undecided",
    basis: "undecided",
    built: true,
    note: "Today's sample notes stay open. Which written notes are Pro is not decided",
  },
  // Free: owner, 19 Dec 2026 (feature landing pages, question 2).
  flashcards: { tier: "free", basis: "owner", built: true, note: "Sample decks for some topics of a few maths and science subjects" },
  // Topic videos are not on the owner's plan list, so no plan is named for them.
  "revision-videos": { tier: "pro", basis: "owner", built: true, note: "Sample videos for a few topics; beside the notes in the topic workspace" },
  "crash-courses": { tier: "pro", basis: "owner", built: true, note: "Which crash courses Pro includes is not decided", plan: "crash-course" },
  "past-papers": { tier: "free", basis: "owner", built: true },
  "mcq-solver": { tier: "free", basis: "owner", built: true, note: "Full multiple-choice papers, for guests too" },
  "topic-questions": {
    tier: "pro",
    basis: "owner",
    built: true,
    note: "Interactive questions by topic. The MCQ solver stays free",
    plan: "topical-papers",
  },
  "mock-exams": { tier: "undecided", basis: "undecided", built: true, note: "Synthetic sample mocks for Physics 0625 and Biology 0610" },
  "solving-videos": {
    tier: "pro",
    basis: "owner",
    built: true,
    note: "Sample videos for a few papers; in the reader's solution panel",
    plan: "yearly-papers",
  },
  strengths: { tier: "undecided", basis: "undecided", built: true, note: "Topic categories from your marked answers" },
  mistakes: { tier: "free", basis: "proposed", built: true },
  "custom-tests": { tier: "undecided", basis: "undecided", built: true, note: "Built from each subject's sample questions" },
  // Track Your Progress is premium, a Student Plan benefit (owner, 19 Dec 2026).
  progress: { tier: "pro", basis: "owner", built: true },
  "study-assistant": { tier: "pro", basis: "owner", built: true, note: "Prototype with sample replies; no AI yet", plan: "assistant-more" },
  "study-planner": { tier: "undecided", basis: "undecided", built: true, note: "A weekly plan from your subjects, exam dates and free time" },
  reader: { tier: "free", basis: "owner", built: true },
  annotations: { tier: "free", basis: "owner", built: true, note: "Kept in this tab; saving to an account is not decided" },
  "course-previews": { tier: "free", basis: "proposed", built: true },
  "full-courses": { tier: "separate", basis: "undecided", built: true, note: "Whether Pro includes any individually sold course is not decided" },
  "study-packs": { tier: "separate", basis: "owner", built: true, note: "Including topical past papers; not part of a Student Plan" },
};

/** The workspace tools' rules (a view of FEATURE_RULES). */
export const TOOL_RULES: Readonly<Record<LearnerToolId, ToolRule>> = FEATURE_RULES;

/* ---------- The four core Pro benefits (owner, 1B.2 brief) ---------- */

export { PRO_BENEFIT_IDS, type ProBenefitId } from "./pro-benefit-ids";

export interface ProBenefit {
  readonly id: ProBenefitId;
  readonly title: string;
  readonly summary: string;
  /** The workspace tools that deliver it: their rules give its phase and labels. */
  readonly tools: readonly LearnerToolId[];
  /** What is still open about it. */
  readonly open?: string;
}

/**
 * Pro's four core benefits, in the owner's order. Every Pro surface (homepage, /pro, the learner Pro
 * page, the dashboard and the workspaces) lists these and nothing else as Pro.
 */
export const PRO_BENEFITS: readonly ProBenefit[] = [
  {
    id: "solving-videos",
    title: "Past-paper solving videos",
    summary: "Past papers worked through question by question, opened from the paper you're reading.",
    tools: ["solving-videos"],
  },
  {
    id: "notes-and-crash-courses",
    title: "Notes and crash courses",
    summary: "Topic videos beside the revision notes, and crash courses before the exam.",
    tools: ["revision-videos", "crash-courses"],
    open: "Which written notes are Pro, and which crash courses are included, is not decided.",
  },
  {
    id: "ai-study-tools",
    title: "AI study tools",
    summary: "Explanations, hints and answer checking beside what you're studying.",
    tools: ["study-assistant"],
    open: "The prototype answers with sample replies written in advance. Real AI needs reviewed safeguards, limits and a provider first.",
  },
  {
    id: "topical-questions",
    title: "Topical past-paper questions",
    summary: "Past-paper questions by syllabus topic, answered one at a time, with mark schemes and worked answers.",
    tools: ["topic-questions"],
    open: "The MCQ solver stays free.",
  },
];

export function getBenefit(id: ProBenefitId): ProBenefit {
  return PRO_BENEFITS.find((benefit) => benefit.id === id)!;
}

/** "Planned · 1B.6" for the earliest unbuilt tool of a benefit, or null when all are built. */
export function benefitPhase(benefit: ProBenefit): string | null {
  const phases = benefit.tools.map((id) => TOOL_RULES[id].built).filter((built): built is { phase: string } => built !== true);
  return phases.length ? phases.map((p) => p.phase).sort()[0]! : null;
}

/* ---------- Labels ---------- */

export type ToolBadge =
  | { readonly kind: "planned"; readonly label: string }
  | { readonly kind: "pro-included"; readonly label: string }
  | { readonly kind: "pro"; readonly label: string }
  | { readonly kind: "undecided"; readonly label: string }
  | { readonly kind: "separate"; readonly label: string }
  | { readonly kind: "free"; readonly label: string };

/** Pro features show as included only while a pass runs (expiring included). */
export function runningPass(access: AccessStateId): boolean {
  return access === "active" || access === "expiring";
}

/* ---------- Student Plan wording (owner, 12 Dec 2026) ---------- */

/**
 * The lowest plan that includes a tool, or null when the plans' inclusions don't say. Go, Plus, Pro
 * and Ultra (owner brief, 14 Dec 2026) have no confirmed inclusions yet, so locks say "Student Plan"
 * and never name a plan that may not include the tool.
 */
export function requiredPlan(id: FeatureKey | null): { readonly id: string; readonly name: string } | null {
  const plan = id ? FEATURE_RULES[id].plan : undefined;
  if (!plan) return null;
  return tiersIncluding(plan)[0] ?? null;
}

/** Whether the plans' confirmed inclusions say which plans include a tool. */
export function planDecided(id: FeatureKey): boolean {
  const plan = FEATURE_RULES[id].plan;
  return plan !== undefined && tiersIncluding(plan).length > 0;
}

/** The tag on a locked tool: "Premium plan", "Pro plan", or "Student Plan" when every plan has it (or it isn't decided). */
export function planTag(id: FeatureKey | null): string {
  const plan = requiredPlan(id);
  return plan ? `${plan.name} plan` : STUDENT_PLAN;
}

/** The tag while a sample plan runs: "Included with Premium", or "Included with your plan". */
export function planIncludedTag(id: FeatureKey | null): string {
  const plan = requiredPlan(id);
  return plan ? `Included with ${plan.name}` : "Included with your plan";
}

/** What a locked task needs: "Needs the Pro plan", or "Needs a Student Plan" when every plan has it. */
export function planNeedLabel(id: FeatureKey | null): string {
  const plan = requiredPlan(id);
  return plan ? `Needs the ${plan.name} plan` : `Needs a ${STUDENT_PLAN}`;
}

/** The tag after the sample plan ended. */
export const PLAN_ENDED_TAG = "Plan ended";

/** Which plans include a tool, for the middle of a sentence: "the Ultra plan", or "a Student Plan" while not confirmed. */
export function planPhrase(id: FeatureKey | null): string {
  const plan = requiredPlan(id);
  return plan ? `the ${plan.name} plan` : `a ${STUDENT_PLAN}`;
}

/** The way on from a lock: the plan's card on the plans page ("See the Pro plan"), or the plans page. */
export function planCta(id: FeatureKey | null): { label: string; href: string } {
  const plan = requiredPlan(id);
  return plan ? { label: `See the ${plan.name} plan`, href: planHref(plan.id) } : { label: `See ${STUDENT_PLANS}`, href: planHref() };
}

/**
 * What a lock says about plans, as a sentence: "It's included in the Pro and Premium plans.",
 * "It's included in every Student Plan." or, where the owner's list doesn't say, that it isn't decided.
 */
export function planSentence(id: FeatureKey): string {
  if (!planDecided(id)) return `Which ${STUDENT_PLAN} includes it is not decided yet.`;
  return `It's included in ${planPhrase(id)}.`;
}

/**
 * The labels a feature shows. A plan feature names the plan it needs ("Pro plan", "Premium plan",
 * or "Student Plan" when every plan has it) and says "Included with …" while a sample plan runs; it
 * is never hidden. Planned features say so first, whatever the tier.
 */
export function toolBadges(id: FeatureKey, access: AccessStateId): ToolBadge[] {
  const rule = FEATURE_RULES[id];
  const badges: ToolBadge[] = [];
  if (rule.built !== true) badges.push({ kind: "planned", label: `Planned · ${rule.built.phase}` });
  if (rule.tier === "pro") {
    badges.push(runningPass(access) ? { kind: "pro-included", label: planIncludedTag(id) } : { kind: "pro", label: planTag(id) });
  } else if (rule.tier === "undecided") {
    badges.push({ kind: "undecided", label: "Free or plan not decided" });
  } else if (rule.tier === "separate") {
    badges.push({ kind: "separate", label: "Sold separately" });
  } else if (rule.basis !== "owner") {
    badges.push({ kind: "free", label: "Free (proposed)" });
  } else {
    badges.push({ kind: "free", label: "Free" });
  }
  return badges;
}

/**
 * The labels a student sees (owner decision, 10 Dec 2026, 1B.11 Q5): only those that change what
 * they can open today: Planned, the plan a tool needs or "Included with …" (Student Plan wording, 12 Dec
 * 2026), Sold separately. Free tools carry no tag,
 * and a tier that is proposed or not decided is never shown to students as a price.
 * `toolBadges` keeps the full record for owner-facing pages and tests.
 */
export function studentBadges(badges: readonly ToolBadge[]): ToolBadge[] {
  return badges.filter((badge) => badge.kind !== "free" && badge.kind !== "undecided");
}

/**
 * Pro and separately bought items are independent: Pro does not include study packs, and Pro ending
 * does not remove packs, courses, free resources or any learning history (owner direction).
 * Whether Pro includes any individually sold course is open (1B.2 brief).
 */
export const OWNERSHIP_RULES = {
  proIncludesPacks: false,
  proIncludesCourses: "undecided",
  expiryKeepsPurchases: true,
  expiryKeepsHistory: true,
  expiryKeepsFreeResources: true,
  autoRenew: false,
} as const;
