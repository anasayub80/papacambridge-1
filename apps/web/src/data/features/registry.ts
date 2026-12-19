import type { BoardSlug } from "@/data/boards";
import { freeFeatureHref, type FreeFeatureId } from "@/data/free-features";
import { FEATURE_RULES, type FeatureKey } from "@/data/learner-access";
import { featurePageHref, planComparison, type FeaturePage } from "@/data/plan-comparison";
import { PRICING_PATH } from "@/data/pricing";
import { STUDENT_PLAN_TIERS, type PlanFeature, type StudentPlanTier } from "@/data/student-plans";
import { routes } from "@/lib/routes";

/*
 * The feature registry (owner brief "Feature Landing Pages and Navigation System", 19 Dec 2026,
 * `qa/briefs/feature-landing-pages-brief.md`): one list of the site's approved features, for the
 * feature landing pages, the Features menu (a live landing page replaces the tool there) and, next,
 * `/features`, `/features/free`, `/features/premium` and the plan pages' feature links.
 *
 * It holds what is about the feature itself: its name, a line about it, its icon, its landing page,
 * its group, its related features and how far it is built. Everything about access is READ from the
 * existing sources, never restated here:
 * - free or premium from `FEATURE_RULES` (data/learner-access.ts) and the Student Plans' benefits
 *   (`STUDENT_PLAN_TIERS[].includes`, data/student-plans.ts);
 * - which plans include it from the same `includes` lists;
 * - where the tool opens from `freeFeatureHref` (data/free-features.ts) and the comparison rows'
 *   `featurePageHref` (data/plan-comparison.ts), the places the Features menu already uses.
 * It sets no price, limit, entitlement or permission, and it grants, checks and blocks nothing:
 * access stays the server's job (BLUEPRINT), and in this prototype the access rules' job.
 */

/**
 * Every feature the owner's brief lists (19 Dec 2026), in its order, and Enhanced AI Usage: the brief
 * leaves it out, but the Plus plan card and the comparison table show it, and the owner keeps what the
 * plans show (answer of 19 Dec 2026), so it sits with the other AI usage levels.
 */
export type FeatureId =
  | "flashcards"
  | "mcq-solver"
  | "basic-annotation"
  | "full-featured-annotation"
  | "write-papers-online"
  | "mark-my-answers"
  | "track-your-progress"
  | "study-assistant"
  | "ai-instructor"
  | "parent-guardian-dashboard"
  | "ad-free"
  | "enhanced-ai-usage"
  | "higher-ai-usage"
  | "ultra-ai-reasoning"
  | "near-unlimited-ai-usage";

/** Bare lucide icons: the site's own icon for each feature (the plans page's benefit icons, the reader's pen). */
export type FeatureIconId =
  | "layers"
  | "list-checks"
  | "pen-line"
  | "highlighter"
  | "keyboard"
  | "check-check"
  | "chart-column"
  | "bot-message-square"
  | "phone-call"
  | "users"
  | "shield-check"
  | "trending-up"
  | "brain-circuit"
  | "sparkles";

/** The `/features` page's groups (brief, Phase 3). */
export type FeatureCategory = "exam-practice" | "revision" | "ai" | "progress" | "experience";

export const FEATURE_CATEGORIES: readonly { readonly id: FeatureCategory; readonly title: string }[] = [
  { id: "exam-practice", title: "Exam practice" },
  { id: "revision", title: "Revision tools" },
  { id: "ai", title: "AI learning" },
  { id: "progress", title: "Progress tracking" },
  { id: "experience", title: "Study experience" },
];

/**
 * How far a feature is built (audit, 19 Dec 2026). "built": usable in a default build. "fixture-only":
 * a prototype that works only with synthetic fixtures (`PC_FIXTURES`) or outside production builds.
 * "not-built": a plan benefit with no tool or page behind it yet.
 */
export type FeatureStatus = "built" | "fixture-only" | "not-built";

/**
 * Where a feature's classification comes from.
 * - `free`: free while every one of these `FEATURE_RULES` rules is free (the Free Features page's test).
 * - `benefit`: a Student Plan benefit by its name in `data/student-plans.ts`; premium unless a free rule says otherwise.
 * A feature may have both: MCQ Solver is free (owner) and every plan lists it.
 */
export interface FeatureAccessSource {
  readonly free?: readonly FeatureKey[];
  readonly benefit?: string;
}

/** Where "Open feature" goes: a Free Features entry, or a plan benefit's comparison row page. */
type ToolSource = { readonly free: FreeFeatureId } | { readonly benefit: string } | { readonly papers: true };

export interface FeatureEntry {
  readonly id: FeatureId;
  /** The site's name for it: the plans' benefit name where it is one. */
  readonly name: string;
  /** Other names the owner uses for the same feature (one entry, never a duplicate). */
  readonly aliases?: readonly string[];
  /** One line about it, for lists and related links (a plan benefit's own `detail` where it is one). */
  readonly summary: string;
  readonly icon: FeatureIconId;
  readonly category: FeatureCategory;
  /** The landing page's address segment: `/features/{slug}`. */
  readonly slug: string;
  /** Its landing page exists. The menu and lists link to a landing page only while this is true. */
  readonly pageLive: boolean;
  readonly status: FeatureStatus;
  /** What is built and what is not, in a sentence (owner-facing; pages write their own copy). */
  readonly statusNote: string;
  readonly access: FeatureAccessSource;
  /** Where the tool opens; none while nothing is built to open. */
  readonly tool?: ToolSource;
  /** A row of the Features menu (the AI usage levels are not; brief, Phase 2). */
  readonly inMenu: boolean;
  readonly related: readonly FeatureId[];
}

const benefits = new Map<string, PlanFeature>(STUDENT_PLAN_TIERS.flatMap((tier) => tier.features.map((feature) => [feature.name, feature] as const)));

/** A plan benefit's own line, so the registry never rewrites it. */
const detailOf = (name: string): string => benefits.get(name)?.detail ?? "";

export const FEATURES: readonly FeatureEntry[] = [
  {
    id: "flashcards",
    name: "Flashcards",
    summary: "Revise key concepts and test your knowledge, topic by topic.",
    icon: "layers",
    category: "revision",
    slug: "flashcards",
    pageLive: true,
    status: "built",
    statusNote: "Sample decks for some topics of a few maths and science subjects; opens after sign-in (/learn/flashcards).",
    access: { free: ["flashcards"] },
    tool: { free: "flashcards" },
    inMenu: true,
    related: ["mcq-solver", "track-your-progress", "basic-annotation"],
  },
  {
    id: "mcq-solver",
    name: "MCQ Solver",
    aliases: ["MCQ Practice", "Flash Reveal"],
    summary: detailOf("MCQ Solver"),
    icon: "list-checks",
    category: "exam-practice",
    slug: "mcq-solver",
    pageLive: true,
    status: "built",
    statusNote: "Built (1B.3, /mcq): practice and exam modes, Flash Reveal, results and review, on synthetic sample papers for IGCSE Physics 0625 and Biology 0610.",
    access: { free: ["mcq-solver"], benefit: "MCQ Solver" },
    tool: { free: "mcq-solver" },
    inMenu: true,
    related: ["flashcards", "write-papers-online", "mark-my-answers", "track-your-progress"],
  },
  {
    id: "basic-annotation",
    name: "Basic Annotation",
    summary: "Draw, highlight and add notes on a paper while you read it.",
    icon: "pen-line",
    category: "revision",
    slug: "basic-annotation",
    pageLive: true,
    status: "built",
    statusNote: "Built: the reader's pen, highlighter, eraser and text notes, kept in the browser tab only (no saving to an account or download).",
    access: { free: ["reader", "annotations"] },
    tool: { papers: true },
    inMenu: true,
    related: ["full-featured-annotation", "write-papers-online", "mcq-solver"],
  },
  {
    id: "full-featured-annotation",
    name: "Full Featured Annotation",
    aliases: ["Advanced Annotation"],
    summary: detailOf("Full Featured Annotation"),
    icon: "highlighter",
    category: "revision",
    slug: "full-featured-annotation",
    pageLive: true,
    status: "not-built",
    statusNote: "A Student Plan benefit. The annotation tools themselves are the free ones; what Full Featured adds over Basic (saving, downloading) is not defined or built.",
    access: { benefit: "Full Featured Annotation" },
    tool: { benefit: "Full Featured Annotation" },
    inMenu: true,
    related: ["basic-annotation", "write-papers-online", "mark-my-answers"],
  },
  {
    id: "write-papers-online",
    name: "Write Papers Online",
    summary: detailOf("Write Papers Online"),
    icon: "keyboard",
    category: "exam-practice",
    slug: "write-papers-online",
    pageLive: true,
    status: "built",
    statusNote: "Built: the paper answer workspace (routes.paperAnswer) on retyped interactive papers only.",
    access: { benefit: "Write Papers Online" },
    tool: { benefit: "Write Papers Online" },
    inMenu: true,
    related: ["mark-my-answers", "full-featured-annotation", "mcq-solver"],
  },
  {
    id: "mark-my-answers",
    name: "Mark My Answers",
    summary: detailOf("Mark My Answers"),
    icon: "check-check",
    category: "exam-practice",
    slug: "mark-my-answers",
    pageLive: true,
    status: "fixture-only",
    statusNote: "Self-marking against mark-scheme points is built in the answer workspace; AI marking estimates (ai-marking.tsx) answer only with fixtures.",
    access: { benefit: "Mark My Answers" },
    tool: { benefit: "Mark My Answers" },
    inMenu: true,
    related: ["write-papers-online", "track-your-progress", "study-assistant"],
  },
  {
    id: "track-your-progress",
    name: "Track Your Progress",
    summary: detailOf("Track Your Progress"),
    icon: "chart-column",
    category: "progress",
    slug: "track-your-progress",
    pageLive: true,
    status: "built",
    statusNote: "Built (/learn/progress, sign-in). Premium: owner, 19 Dec 2026 (FEATURE_RULES.progress).",
    access: { benefit: "Track Your Progress" },
    tool: { benefit: "Track Your Progress" },
    inMenu: true,
    related: ["mcq-solver", "mark-my-answers", "parent-guardian-dashboard"],
  },
  {
    id: "study-assistant",
    name: "Study Assistant",
    summary: detailOf("Study Assistant"),
    icon: "bot-message-square",
    category: "ai",
    slug: "study-assistant",
    pageLive: true,
    status: "fixture-only",
    statusNote: "The panel is built inside paper, note and course pages; it replies only with fixtures (sample replies), elsewhere it says no AI service is connected.",
    access: { benefit: "Study Assistant" },
    tool: { papers: true },
    inMenu: true,
    related: ["ai-instructor", "mark-my-answers", "higher-ai-usage"],
  },
  {
    id: "ai-instructor",
    name: "AI Instructor 24/7 Calling",
    aliases: ["AI Instructor"],
    summary: detailOf("AI Instructor 24/7 Calling"),
    icon: "phone-call",
    category: "ai",
    slug: "ai-instructor",
    pageLive: true,
    status: "not-built",
    statusNote: "A Student Plan benefit (Pro and Ultra) with no tool or design yet; the owner wants its landing page built (19 Dec 2026).",
    access: { benefit: "AI Instructor 24/7 Calling" },
    inMenu: true,
    related: ["study-assistant", "ultra-ai-reasoning", "higher-ai-usage"],
  },
  {
    id: "parent-guardian-dashboard",
    name: "Parent / Guardian Dashboard",
    summary: detailOf("Parent / Guardian Dashboard"),
    icon: "users",
    category: "progress",
    slug: "parent-guardian-dashboard",
    pageLive: true,
    status: "fixture-only",
    statusNote: "The /parent prototype (Phase 1D): a 404 in default production builds, sample family only with fixtures; public code may not import it.",
    access: { benefit: "Parent / Guardian Dashboard" },
    inMenu: true,
    related: ["track-your-progress", "mark-my-answers"],
  },
  {
    id: "ad-free",
    name: "Ad-Free Study Experience",
    summary: detailOf("Ad-Free Study Experience"),
    icon: "shield-check",
    category: "experience",
    slug: "ad-free",
    pageLive: true,
    status: "not-built",
    statusNote: "A plan benefit only: the site shows no advertising today, and no advertising system exists.",
    access: { benefit: "Ad-Free Study Experience" },
    inMenu: true,
    related: ["mcq-solver", "flashcards"],
  },
  {
    id: "enhanced-ai-usage",
    name: "Enhanced AI Usage",
    summary: detailOf("Enhanced AI Usage"),
    icon: "trending-up",
    category: "ai",
    slug: "enhanced-ai-usage",
    pageLive: true,
    status: "not-built",
    statusNote: "A plan benefit (Plus); no AI provider, quota or limit is set.",
    access: { benefit: "Enhanced AI Usage" },
    inMenu: false,
    related: ["higher-ai-usage", "study-assistant", "mark-my-answers"],
  },
  {
    id: "higher-ai-usage",
    name: "Higher AI Usage Limits",
    summary: detailOf("Higher AI Usage Limits"),
    icon: "trending-up",
    category: "ai",
    slug: "higher-ai-usage-limits",
    pageLive: true,
    status: "not-built",
    statusNote: "A plan benefit (Pro and Ultra); no AI provider, quota or limit is set.",
    access: { benefit: "Higher AI Usage Limits" },
    inMenu: false,
    related: ["enhanced-ai-usage", "near-unlimited-ai-usage", "study-assistant"],
  },
  {
    id: "ultra-ai-reasoning",
    name: "Ultra AI Reasoning",
    summary: detailOf("Ultra AI Reasoning"),
    icon: "brain-circuit",
    category: "ai",
    slug: "ultra-ai-reasoning",
    pageLive: true,
    status: "not-built",
    statusNote: "A plan benefit (Ultra); no AI provider or model is chosen.",
    access: { benefit: "Ultra AI Reasoning" },
    inMenu: false,
    related: ["near-unlimited-ai-usage", "study-assistant", "ai-instructor"],
  },
  {
    id: "near-unlimited-ai-usage",
    name: "Near-Unlimited AI Usage",
    summary: detailOf("Near-Unlimited AI Usage"),
    icon: "sparkles",
    category: "ai",
    slug: "near-unlimited-ai-usage",
    pageLive: true,
    status: "not-built",
    statusNote: "A plan benefit (Ultra); near-unlimited, not unlimited (PLAN_NOTES), with no quota set.",
    access: { benefit: "Near-Unlimited AI Usage" },
    inMenu: false,
    related: ["higher-ai-usage", "ultra-ai-reasoning", "study-assistant"],
  },
];

const BY_ID = new Map<FeatureId, FeatureEntry>(FEATURES.map((feature) => [feature.id, feature]));

export function feature(id: FeatureId): FeatureEntry {
  return BY_ID.get(id)!;
}

/** The feature whose landing page has this address segment, while that page is live. */
export function liveFeatureBySlug(slug: string): FeatureEntry | null {
  return FEATURES.find((entry) => entry.pageLive && entry.slug === slug) ?? null;
}

/** The landing pages that exist, for static generation and the sitemap. */
export function liveFeatures(): readonly FeatureEntry[] {
  return FEATURES.filter((entry) => entry.pageLive);
}

/* ---------- Access, read from the existing rules ---------- */

export interface FeatureAccess {
  /** Free: open to everyone by the approved rules. Premium: a Student Plan benefit. */
  readonly tier: "free" | "premium" | "undecided";
  /** The plans whose benefits name it, lowest first (empty when none does). */
  readonly plans: readonly StudentPlanTier[];
  /** Every Student Plan names it. */
  readonly everyPlan: boolean;
  /** The free rule's own note ("Full multiple-choice papers, for guests too"), where there is one. */
  readonly note: string | null;
  /** Every free rule behind it is the owner's decision, not a proposal. */
  readonly ownerDecided: boolean;
}

/** The plans that list a benefit, from `STUDENT_PLAN_TIERS[].includes` (the cards' and the table's source). */
export function plansIncluding(benefit: string | undefined): readonly StudentPlanTier[] {
  if (!benefit) return [];
  return STUDENT_PLAN_TIERS.filter((tier) => tier.includes.includes(benefit));
}

export function featureAccess(entry: FeatureEntry): FeatureAccess {
  const rules = (entry.access.free ?? []).map((key) => FEATURE_RULES[key]);
  const free = rules.length > 0 && rules.every((rule) => rule.tier === "free");
  const plans = plansIncluding(entry.access.benefit);
  const tier = free ? "free" : plans.length > 0 ? "premium" : "undecided";
  return {
    tier,
    plans,
    everyPlan: plans.length === STUDENT_PLAN_TIERS.length,
    note: free ? (rules.find((rule) => rule.note)?.note ?? null) : null,
    ownerDecided: free ? rules.every((rule) => rule.basis === "owner") : plans.length > 0,
  };
}

/* ---------- Addresses ---------- */

export const FEATURES_PATH = "/features";
/** The discovery pages for each tier (owner brief, 19 Dec 2026, Phase 3); no feature slug may take these names. */
export const FEATURES_FREE_PATH = `${FEATURES_PATH}/free`;
export const FEATURES_PREMIUM_PATH = `${FEATURES_PATH}/premium`;

/** A live landing page's address, or null while it does not exist (nothing may link to it then). */
export function featurePagePath(id: FeatureId): string | null {
  const entry = feature(id);
  return entry.pageLive ? `${FEATURES_PATH}/${entry.slug}` : null;
}

/**
 * The live landing page of the feature a Student Plan benefit names, or null (brief, Phase 6: "feature
 * names on pricing cards and comparison tables should link to their dedicated explanation pages").
 */
export function featurePageForBenefit(name: string): string | null {
  const entry = FEATURES.find((item) => item.access.benefit === name);
  return entry ? featurePagePath(entry.id) : null;
}

/** Every benefit with a live landing page, by name: what the plans page hands its cards and table (`BenefitLinksProvider`). */
export function benefitPageLinks(): Readonly<Record<string, string>> {
  return Object.fromEntries(
    FEATURES.flatMap((entry) => {
      const page = entry.access.benefit ? featurePagePath(entry.id) : null;
      return page ? [[entry.access.benefit!, page] as const] : [];
    }),
  );
}

const comparisonPages = (): ReadonlyMap<string, FeaturePage | undefined> =>
  new Map(planComparison().categories.flatMap((category) => category.rows).map((row) => [row.name, row.page] as const));

/**
 * Where "Open feature" goes on the student's board: the same places the Features menu opens (a Free
 * Features entry's page, a comparison row's page, or the board's past papers for tools used on a
 * paper). Null when nothing is built to open.
 */
export function featureToolHref(id: FeatureId, board: BoardSlug | null): string | null {
  const tool = feature(id).tool;
  if (!tool) return null;
  if ("free" in tool) return freeFeatureHref(tool.free, board);
  if ("papers" in tool) return board ? routes.boardPastPapers(board) : routes.boards();
  const page = comparisonPages().get(tool.benefit);
  return page ? featurePageHref(page, board) : null;
}

/** The Student Plans on the student's board, at the plan cards (`/pricing?board=…#plans`). */
export function plansHref(board: BoardSlug | null): string {
  return `${PRICING_PATH}${board ? `?${new URLSearchParams({ board }).toString()}` : ""}#plans`;
}

/* ---------- Sitemap ---------- */

/** The canonical paths of the live landing pages (the sitemap resolves them against the site's origin). */
export function featureSitemapPaths(): readonly string[] {
  return liveFeatures().map((entry) => featurePagePath(entry.id)!);
}

/**
 * The sitemap's feature entries for a site origin ("https://…", `SITE_URL` in lib/site-url.ts). None
 * without a valid http(s) origin: a sitemap needs absolute addresses.
 */
export function featureSitemapEntries(origin: string | undefined): readonly { readonly url: string }[] {
  let base: URL;
  try {
    base = new URL(origin ?? "");
  } catch {
    return [];
  }
  if (base.protocol !== "https:" && base.protocol !== "http:") return [];
  return featureSitemapPaths().map((path) => ({ url: new URL(path, base).toString() }));
}
