import PricingPage, { metadata } from "@/app/pricing/page";
import { AppProviders } from "@/components/providers";
import { PRICING_AVAILABILITY, PRICING_PAYMENT } from "@/data/pricing";
import {
  addonsFor,
  AI_ADDONS,
  planAccessLine,
  PLAN_EXAM_SERIES,
  BULK_DOWNLOAD_BENEFIT,
  creditPacks,
  NO_ADDONS,
  PLAN_ACCESS_UNTIL,
  PLAN_FAQS,
  ADDON_DISCOUNTS,
  discountEligible,
  NO_DISCOUNT_CATEGORIES,
  PLAN_ICON_TONE,
  PLAN_NOTES,
  PLAN_PRODUCT_CATEGORIES,
  planBenefits,
  planLevels,
  planCoverKind,
  quoteReady,
  purchaseQuote,
  predictedPapersInPlans,
  setupComplete,
  addonsOpen,
  answersFromParam,
  answersToParam,
  planCoverageRules,
  planSlots,
  planIncludesCategory,
  planQuote,
  selectionFromParam,
  selectionToParam,
  selectionWithout,
  STUDENT_PLAN_IDS,
  STUDENT_PLAN_TIERS,
  studentPlan,
  productsFromParam,
  type PlanProductAddon,
  type PlanSetup,
  type VariationFacts,
  type StudentPlanTier,
  TOPICAL_BENEFITS,
  TOPICAL_YEARS,
} from "@/data/student-plans";
import { getQualifications, getSubjects } from "@/data/curriculum";
import { EXAM_BOARDS } from "@/data/boards";
import { COMPILED_PAST_PAPERS_FORMER_NAMES, COMPILED_PAST_PAPERS_TITLE } from "@/data/compiled-past-papers";
import { PLAN_ICON_STROKE } from "@/components/pricing/plan-cards";
import { PACK_ICONS } from "@/components/products/pack-icons";
import { getProducts, productConfiguration, type ProductType } from "@/data/products";
import { PLAN_HERO_ID, PlanTitleWords } from "@/components/pricing/plan-configurator";
import { COMPARE_HEADING_ID, COMPARE_ID, COMPARED_NAMES, planComparison, type PlanComparison } from "@/data/plan-comparison";
import { planAddonCatalogue, planAddonOffer, planPredictedCatalogue, planSubjects, resolvePlanProducts } from "@/lib/plan-addons";
import { variantCount, VARIANTS_QUESTION } from "@/lib/plan-included";
import { planCheckoutFromParams } from "@/lib/plan-checkout";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createElement } from "react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { stepAction, summaryAction } from "@/test/plan-step-helpers";

const nav = vi.hoisted(() => ({ replace: vi.fn(), search: new URLSearchParams() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: nav.replace, back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => nav.search,
  usePathname: () => "/pricing",
}));

beforeEach(() => {
  nav.replace.mockClear();
  nav.search = new URLSearchParams();
  // Tests run with fixtures on (vitest.config.ts); these check a normal build unless a test says otherwise.
  vi.stubEnv("PC_FIXTURES", "0");
  return () => vi.unstubAllEnvs();
});

const SRC = resolve(import.meta.dirname, "..");
const read = (path: string) => readFileSync(resolve(SRC, path), "utf8");

/** Plans paid once (one-time, restored by the owner brief "Pricing Card Payment & Exam Access Wording", 16 Dec 2026): no recurring wording except "no automatic renewal". */
const RECURRING = /\/\s*(mo|month|yr|year)\b|\bper (month|year)\b|\b(monthly|annual(ly)?)\b|\bbilled\b|\b(a|every) (month|year)\b|(?<!(never|not) )renews?\b|(?<!no )automatic renewal|auto-?renew|subscri(be|ption)|cancel/i;
const TRIAL = /\btrial\b/i;
const CLAIMS = /most popular|best ?seller|recommended|save \d|\d+%|\bdiscount/i;
/**
 * The retired plans and prices: Basic and Premium, their $259 and $299, and Ultra's earlier $399 (owner's pricing
 * reference, 14 Dec 2026). "Basic" and "Premium Predicted Papers" are the Predicted Papers levels since 16 Dec 2026.
 */
const OLD_PLANS = /\b(Basic|Premium)\b(?! Predicted Papers| variant)|\$(259|299|399)\b/;

const usd = (amount: number) => ({ amount, currency: "USD" });
type Pkg = "pkg-basic" | "pkg-pro" | "pkg-premium";
type PlanId = StudentPlanTier["id"];
/** Each plan's included Predicted Papers level as a shop package (Basic, Basic, Pro, Premium). */
const PKG: Record<PlanId, Pkg> = { go: "pkg-basic", plus: "pkg-basic", pro: "pkg-pro", ultra: "pkg-premium" };
const PRED = "caie-igcse-mathematics-0580-predicted-papers";
/** The plan's subject in these lines: a plan covers one subject (owner brief "Subject-Based Student Plans", 16 Dec 2026). */
const SUBJECT = "mathematics-0580";
/**
 * A test-only Predicted Papers shop line in US dollars, so the arithmetic can be checked; the real ones
 * come from the shop's options (fixtures only), and no approved variants or prices exist.
 */
const pred = (variant: string, pkg: Pkg, amount: number | null, extra: Partial<PlanProductAddon> = {}): PlanProductAddon => ({
  id: `${PRED}~${variant}-${pkg}`,
  product: PRED,
  category: "predicted-papers",
  board: "caie",
  qualification: "igcse",
  label: "Mathematics 0580 Predicted Papers",
  subject: "Mathematics 0580",
  subjectId: SUBJECT,
  detail: `Variant ${variant.slice(1)}`,
  parts: [
    { attribute: "variant", text: `Variant ${variant.slice(1)}` },
    { attribute: "package", text: pkg },
  ],
  price: amount === null ? { amount: null, currency: null } : usd(amount),
  facts: { product: PRED, category: "predicted-papers", values: { variant: [variant], package: [pkg] } },
  bundle: false,
  ...extra,
});
/** A plan's variant 1, 2 or 3 at its own package ($25, $25, $30). */
const vid = (plan: PlanId, variant: "v1" | "v2" | "v3") => `${PRED}~${variant}-${PKG[plan]}`;
/**
 * Variants 1 to 3 at a plan's own package, and any other lines, as the plans page prices them, and the one variant
 * the plan includes for the subject, if any: worked out from the subject and its answers (lib/plan-included.ts), never
 * chosen by the student (owner brief "Simplify Student Plan Checkout", 17 Dec 2026).
 */
const offerFor = (plan: PlanId, extra: readonly PlanProductAddon[] = [], included: string | null = null) => ({
  lines: [pred("v1", PKG[plan], 25), pred("v2", PKG[plan], 25), pred("v3", PKG[plan], 30), ...extra],
  subjects: [SUBJECT],
  included: included ? [included] : [],
});
/** The real fixture shop lines for IGCSE Mathematics 0580 Predicted Papers, May June 2027 (PC_FIXTURES=1). */
const fixtureVariant = (variant: "v1" | "v2" | "v3" | "all", pkg: Pkg) => `${PRED}~0580-pred-2027-may-jun-${variant}-${pkg}`;
/** A sample IGCSE Mathematics 0580 shop line id (PC_FIXTURES=1): its product, and its variation where it has options. */
const m0580 = (product: string, variation?: string) => `caie-igcse-mathematics-0580-${product}${variation ? `~0580-${variation}` : ""}`;
/**
 * The sample answer for IGCSE Mathematics 0580 (data/plan-zone-fixtures.ts, PC_FIXTURES=1): Variant 2. No zone and
 * no paper selection (owner, 17 Dec 2026): every plan's past paper products are set up for all four papers in each
 * chosen variant, at the plan's years.
 */
const ANSWERS = `${VARIANTS_QUESTION}:v2`;
const allPapers = (make: (paper: string) => string) => ["p1", "p2", "p3", "p4"].map(make);
const INCLUDED = {
  // Bulk Downloading: every available year, 10 for Mathematics 0580 (owner, 18 Dec 2026).
  compiled: allPapers((p) => m0580("compiled-past-papers", `yr-y10-${p}-v2`)),
  topical: allPapers((p) => m0580("topical-papers", `top-y3-${p}-v2`)),
  solvedTopical: allPapers((p) => m0580("topical-solved-papers", `sol-topical-y3-${p}-v2-pkg-basic`)),
  /** Pro's and Ultra's topicals: the latest 5 years (owner, 17 Dec 2026). */
  topical5: allPapers((p) => m0580("topical-papers", `top-y5-${p}-v2`)),
  solvedTopical5: allPapers((p) => m0580("topical-solved-papers", `sol-topical-y5-${p}-v2-pkg-basic`)),
  solvedYearly: allPapers((p) => m0580("yearly-solved-papers", `sol-yearly-y5-${p}-v2-pkg-basic`)),
  practice: [m0580("practice-papers")],
  notes: [m0580("notes-and-books")],
};
/** What each plan includes for Mathematics 0580 in Variant 2, as the quote lists it (never in a link). */
const PLAN_INCLUDES: Record<PlanId, readonly string[]> = {
  go: [...INCLUDED.compiled, ...INCLUDED.notes],
  plus: [...INCLUDED.compiled, ...INCLUDED.topical, ...INCLUDED.solvedTopical, ...INCLUDED.notes],
  pro: [...INCLUDED.compiled, ...INCLUDED.topical5, ...INCLUDED.solvedTopical5, ...INCLUDED.practice, ...INCLUDED.notes],
  ultra: [...INCLUDED.compiled, ...INCLUDED.topical5, ...INCLUDED.solvedTopical5, ...INCLUDED.solvedYearly, ...INCLUDED.practice, ...INCLUDED.notes],
};
/** A plan's link for IGCSE Mathematics 0580 in Variant 2, with any paid variants: what it includes is never in it. */
const setUp = (more: readonly string[] = []) =>
  new URLSearchParams({ subject: SUBJECT, answers: ANSWERS, ...(more.length ? { variants: more.join(",") } : {}) }).toString();
/**
 * What a plan includes for a plans-page link, worked out again by the demo checkout: the page no longer lists it
 * (owner, 17 Dec 2026: "In review no need to show whats included"), but it is still set up and never charged.
 */
const includedAt = (search: string) => {
  const result = planCheckoutFromParams(new URLSearchParams(`board=caie&${search}`), planAddonOffer);
  if (!result.ok) throw new Error(result.reason);
  return result.snapshot.lines.filter((line) => line.kind === "included-product");
};
/** Each included product once, in order (the checkout has one line per paper and variant set up). */
const productsOf = (lines: readonly { label: string }[]) => [...new Set(lines.map((line) => line.label))];
/** The options set up for one included product. */
const detailsOf = (lines: readonly { label: string; detail?: string }[], label: string) => lines.filter((line) => line.label === label).map((line) => line.detail);
/** A copy of a plan at another price, to check the arithmetic and a missing price. */
const priced = (tier: StudentPlanTier, amount: number | null): StudentPlanTier => ({ ...tier, price: amount === null ? { amount: null, currency: null } : usd(amount) });
/** The four plan cards (the AI add-ons tab has its own cards). */
const planCards = () => [...document.querySelectorAll<HTMLElement>(".spc-card[data-plan]")];
/** A copy of a plan without Predicted Papers at all: every plan offers them as an add-on, but the calculation still handles one that doesn't. */
const offering = (tier: StudentPlanTier, predicted: StudentPlanTier["predicted"]): StudentPlanTier => ({ ...tier, predicted });

function renderPage(search = "", board: string | null = "caie") {
  nav.search = new URLSearchParams(search);
  if (board) window.localStorage.setItem("pc_selected_board", board);
  return render(
    <AppProviders>
      <PricingPage />
    </AppProviders>,
  );
}

describe("level-based Student Plans (owner's pricing reference, 14 Dec 2026)", () => {
  it("says which exams each board's plans run through, from the board's own series ending by the access date (owner brief, 16 Dec 2026)", () => {
    expect(planAccessLine({ slug: "caie", code: "CAIE" })).toBe("Full access through your May June 2027 CAIE exams");
    expect(planAccessLine({ slug: "ib", code: "IB" })).toBe("Full access through your May 2027 IB exams");
    for (const board of EXAM_BOARDS) {
      const series = PLAN_EXAM_SERIES[board.slug];
      expect(series, board.slug).toBeDefined();
      // Each is one of the board's own series (May June, May, Summer or April May), in the year access ends (30 June 2027),
      // named with no slash or hyphen ("May June 2027", owner, 18 Dec 2026), as the board's series are.
      expect(series, board.slug).not.toMatch(/[/-]/);
      expect(board.seriesPattern, board.slug).not.toMatch(/[/-]/);
      const name = series!.slice(0, -5);
      expect(series!.slice(-4), board.slug).toBe("2027");
      expect(board.seriesPattern.split(" · "), board.slug).toContain(name);
      expect(planAccessLine(board), board.slug).toBe(`Full access through your ${series} ${board.code} exams`);
    }
  });

  it("has Go $19, Plus $99, Pro $149 and Ultra $199, each offering Predicted Papers as an add-on and including none (owner, 17 Dec 2026)", () => {
    // The plan's name only, never "PapaCambridge Go" (owner, 14 Dec 2026).
    expect(STUDENT_PLAN_TIERS.map((tier) => tier.name)).toEqual(["Go", "Plus", "Pro", "Ultra"]);
    expect(STUDENT_PLAN_TIERS.map((tier) => tier.price)).toEqual([usd(19), usd(99), usd(149), usd(199)]);
    // Every plan is a one-time payment, Go included (owner brief "Pricing Card Payment & Exam Access Wording", 16 Dec 2026: "Restore One-Time Payment Wording").
    expect(STUDENT_PLAN_TIERS.map((tier) => tier.priceUnit)).toEqual(["USD · one-time", "USD · one-time", "USD · one-time", "USD · one-time"]);
    expect(STUDENT_PLAN_TIERS.map((tier) => tier.billing)).toEqual(["one-time", "one-time", "one-time", "one-time"]);
    expect(JSON.stringify([STUDENT_PLAN_TIERS, PLAN_FAQS, PLAN_NOTES])).not.toMatch(/per session|with a Go account|payment terms/i);
    expect(STUDENT_PLAN_TIERS.map((tier) => tier.summary)).toEqual([
      "Access revision notes, Bulk Downloading of past papers and essential AI study tools in an ad-free learning experience.",
      "Master your syllabus with full video courses and 3 years of topical past papers, solutions and video walkthroughs, with enhanced AI usage.",
      "Everything in Plus with 5 years of topical past papers, solutions and video walkthroughs, plus mock papers, a 24/7 AI instructor and higher AI usage limits.",
      "Unlock our most complete exam preparation experience with yearly solved past papers, yearly video solutions and advanced AI reasoning.",
    ]);
    // The headings name the plan below; "Free" is the free access, not a fifth plan (owner, 16 Dec 2026).
    expect(STUDENT_PLAN_TIERS.map((tier) => tier.listHeading)).toEqual([
      "Everything in Free, and:",
      "Everything in Go, and:",
      "Everything in Plus, and:",
      "Everything in Pro, and:",
    ]);
    // No plan includes Predicted Papers; every plan offers them as an add-on, in step 3, at their shop prices (owner, 17 Dec 2026).
    expect(STUDENT_PLAN_TIERS.map((tier) => tier.predicted)).toEqual(["add-on", "add-on", "add-on", "add-on"]);
    expect(predictedPapersInPlans()).toBe("Predicted Papers are an add-on with every plan, each variant priced on its own.");
    for (const tier of STUDENT_PLAN_TIERS) {
      const { own, also } = planBenefits(tier);
      expect([...own, ...also].filter((feature) => feature.icon === "predicted-papers"), tier.id).toEqual([]);
    }
    expect(PLAN_NOTES.map((note) => note.label)).toEqual(["AI usage limits", "Access period", "PapaCambridge AI"]);
    expect(PLAN_NOTES.map((note) => note.n)).toEqual([1, 2, 3]);
    expect(JSON.stringify([STUDENT_PLAN_TIERS, PLAN_NOTES])).not.toMatch(/Predicted Papers variant|(Basic|Pro|Premium) Predicted Papers/);
    expect(JSON.stringify([PLAN_FAQS, PLAN_NOTES, AI_ADDONS])).not.toMatch(/\$(49|59|109|129|169|219|249)\b/);
    // The approved date stays; the matrix's "30 June 2022" is not used.
    expect(PLAN_ACCESS_UNTIL).toBe("30 June 2027");
    for (const [id, amount] of [["go", 19], ["plus", 99], ["pro", 149], ["ultra", 199]] as const) {
      const quote = planQuote(studentPlan(id), { subject: SUBJECT, included: null, added: [] }, offerFor(id));
      expect(quote.total, id).toEqual(usd(amount));
      expect(quote.lines.map((line) => line.kind), id).toEqual(["plan"]);
      expect(quote.selection.included, id).toBeNull();
      expect(quote.problems, id).toEqual([]);
    }
  });

  it("keeps each plan's own benefits as the owner's matrix adds them, and builds each plan on the one below it", () => {
    const [go, plus, pro, ultra] = STUDENT_PLAN_TIERS;
    const names = (tier: (typeof STUDENT_PLAN_TIERS)[number]) => tier.features.map((feature) => feature.name);
    // Ad-Free Study Experience sits directly under Revision Notes wherever Go is shown (owner brief, 18 Dec 2026).
    expect(names(go!)).toEqual([
      "Revision Notes",
      "Ad-Free Study Experience",
      "Bulk Downloading",
      "Write Papers Online",
      "Full Featured Annotation",
      "MCQ Solver",
      "Mark My Answers",
      "Study Assistant",
      "Track Your Progress",
      "Parent / Guardian Dashboard",
    ]);
    expect(go!.features.find((feature) => feature.name === "Ad-Free Study Experience")!.detail).toBe(
      "Study without advertising interruptions and enjoy a seamless learning experience",
    );
    // Each later plan holds only what it adds; the rest comes from the plans below (`planBenefits`). Pro lists Practice/Mock
    // Papers first (owner brief, 18 Dec 2026), then its own 5-year topicals, AI Instructor 24/7 Calling and Higher AI Usage Limits.
    expect(names(plus!)).toEqual([
      "Full Syllabus Video Courses",
      "Topical Past Papers",
      "Topical Solved Past Papers",
      "Topical Solved Past Papers Video Courses",
      "Enhanced AI Usage",
    ]);
    expect(names(pro!)).toEqual(["Practice/Mock Papers", ...TOPICAL_BENEFITS, "AI Instructor 24/7 Calling", "Higher AI Usage Limits"]);
    expect(names(ultra!)).toEqual(["Yearly Solved Past Papers", "Yearly Solved Past Papers Video Courses", "Ultra AI Reasoning", "Near-Unlimited AI Usage"]);
    expect(TOPICAL_YEARS).toEqual({ go: null, plus: 3, pro: 5, ultra: 5 });
    for (const name of TOPICAL_BENEFITS) {
      expect(plus!.features.find((feature) => feature.name === name)!.detail).toMatch(/^3 years of /);
      expect(pro!.features.find((feature) => feature.name === name)!.detail).toMatch(/^5 years of /);
    }
    // No benefit is written twice across the plans, but the topicals, which Plus and Pro both name at their own years.
    const written = STUDENT_PLAN_TIERS.flatMap(names).filter((name) => !TOPICAL_BENEFITS.includes(name));
    expect(new Set(written).size).toBe(written.length);
    for (const [lower, higher] of [[go, plus], [plus, pro], [pro, ultra]] as const) {
      for (const name of lower!.includes) expect(higher!.includes, `${higher!.name} has ${name}`).toContain(name);
    }
    for (const tier of STUDENT_PLAN_TIERS) expect(new Set(tier.includes).size, tier.id).toBe(tier.includes.length);
    // Yearly Solved Past Papers and Yearly Video Solutions are Ultra's only; Practice/Mock Papers, AI Instructor 24/7 Calling
    // and Higher AI Usage Limits start at Pro (owner, 17 Dec 2026).
    for (const name of ["Practice/Mock Papers", "AI Instructor 24/7 Calling", "Higher AI Usage Limits"]) {
      expect(plus!.includes, name).not.toContain(name);
      expect(pro!.includes, name).toContain(name);
    }
    expect(pro!.includes).not.toContain("Yearly Solved Past Papers");
    expect(pro!.includes).not.toContain("Yearly Solved Past Papers Video Courses");
    expect(pro!.includes).not.toContain("Near-Unlimited AI Usage");
    // The headings are the plan's own data, never a shared "What's included" (owner, 16 Dec 2026).
    const code = (path: string) => read(path).replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "");
    expect(code("components/pricing/plan-cards.tsx")).toContain("{tier.listHeading}");
    expect(code("data/student-plans.ts") + code("components/pricing/plan-cards.tsx")).not.toMatch(/What’s included|Everything in \w+ and more/);
    // The old matrix is gone from the plans.
    const all = STUDENT_PLAN_TIERS.flatMap(names).join("|");
    expect(all).not.toMatch(/Crash Courses|Flash Cards|Flash Reveal|Exam Guide|Grade Thresholds|Grading Calculator|Answer Paper Checking|AI Voice Calling|AI Speak|AI usage$|Until 30 June/);
  });

  it("gives every plan its complete package: what it adds, then each benefit of the plans below once (owner, 15 Dec 2026)", () => {
    const full = (id: StudentPlanTier["id"]) => {
      const { own, also } = planBenefits(studentPlan(id));
      return { own: own.map((feature) => feature.name), also: also.map((feature) => feature.name) };
    };
    const GO = [
      "Revision Notes",
      "Ad-Free Study Experience",
      "Bulk Downloading",
      "Write Papers Online",
      "Full Featured Annotation",
      "MCQ Solver",
      "Mark My Answers",
      "Study Assistant",
      "Track Your Progress",
      "Parent / Guardian Dashboard",
    ];
    const PLUS = [
      "Full Syllabus Video Courses",
      "Topical Past Papers",
      "Topical Solved Past Papers",
      "Topical Solved Past Papers Video Courses",
      "Enhanced AI Usage",
    ];
    // Practice/Mock Papers first among Pro's own (owner brief, 18 Dec 2026).
    const PRO = ["Practice/Mock Papers", ...TOPICAL_BENEFITS, "AI Instructor 24/7 Calling", "Higher AI Usage Limits"];
    const ULTRA = ["Yearly Solved Past Papers", "Yearly Solved Past Papers Video Courses", "Ultra AI Reasoning", "Near-Unlimited AI Usage"];
    const but = (list: readonly string[], ...out: string[]) => list.filter((name) => !out.includes(name));
    expect(full("go")).toEqual({ own: GO, also: [] });
    expect(full("plus")).toEqual({ own: PLUS, also: GO });
    // Pro's 5-year topicals take the place of Plus's 3-year ones, by name: each is listed once, at Pro's years.
    // Its Higher AI Usage Limits take the place of Plus's Enhanced AI Usage.
    expect(full("pro")).toEqual({ own: PRO, also: [...but(PLUS, ...TOPICAL_BENEFITS, "Enhanced AI Usage"), ...GO] });
    expect(planBenefits(studentPlan("pro")).own.map((feature) => feature.detail).slice(1, 4)).toEqual([
      "5 years of questions and mark schemes, grouped by syllabus topic",
      "5 years of written solutions, grouped by syllabus topic",
      "5 years of video walkthroughs, grouped by syllabus topic",
    ]);
    // Ultra's Near-Unlimited AI Usage is the same benefit at a higher level again: its card lists only that one.
    expect(full("ultra")).toEqual({ own: ULTRA, also: [...but(PRO, "Higher AI Usage Limits"), ...but(PLUS, ...TOPICAL_BENEFITS, "Enhanced AI Usage"), ...GO] });
    for (const tier of STUDENT_PLAN_TIERS) {
      const { own, also } = full(tier.id);
      const listed = [...own, ...also];
      // Once each, Parent / Guardian Dashboard last, and nothing the plan doesn't include.
      expect(new Set(listed).size, tier.id).toBe(listed.length);
      expect(listed.at(-1), tier.id).toBe("Parent / Guardian Dashboard");
      for (const name of listed) expect(tier.includes, `${tier.id} ${name}`).toContain(name);
      // Everything it includes, but a benefit a higher one replaces.
      const replaced = { go: [], plus: [], pro: ["Enhanced AI Usage"], ultra: ["Enhanced AI Usage", "Higher AI Usage Limits"] }[tier.id];
      expect(tier.includes.filter((name) => !listed.includes(name)).sort(), tier.id).toEqual([...replaced].sort());
    }
    expect([full("go"), full("plus"), full("pro"), full("ultra")].map(({ own, also }) => own.length + also.length)).toEqual([10, 15, 17, 20]);
  });

  it("offers Predicted Papers as the one add-on with every plan, never the AI Pro pass or AI credits, with no price invented (owner, 17 Dec 2026)", () => {
    expect(AI_ADDONS.map((addon) => addon.title)).toEqual(["AI Pro pass", "AI credits", "Predicted Papers"]);
    expect(AI_ADDONS.map((addon) => addon.price)).toEqual([usd(19), null, null]);
    expect(STUDENT_PLAN_IDS).not.toContain("ai-pro-pass");
    // Owner, 17 Dec 2026: Predicted Papers are step 3's one add-on, with every plan, each variant at its shop price.
    for (const id of STUDENT_PLAN_IDS) expect(addonsFor(studentPlan(id)).map((addon) => addon.id), id).toEqual(["predicted-variants"]);
    expect(AI_ADDONS.filter((addon) => addon.id !== "predicted-variants").every((addon) => addon.plans.length === 0)).toBe(true);
    expect(creditPacks()).toEqual([]);
  });

  it("offers CAIE's five levels in the owner's order, and other boards only their own qualifications", () => {
    expect(planLevels("caie").map((level) => level.name)).toEqual(["O Level", "IGCSE", "AS Level", "A Level", "Both AS & A Level"]);
    for (const board of ["edexcel", "aqa", "ocr", "ib"] as const) {
      expect(planLevels(board).map((level) => level.id)).toEqual(getQualifications(board).map((qualification) => qualification.slug));
    }
  });

  it("offers every subject of each board's level from the curriculum catalogue, not only those sold in the shop (owner brief, 18 Dec 2026)", () => {
    for (const board of EXAM_BOARDS.map((entry) => entry.slug)) {
      for (const level of planLevels(board)) {
        const catalogue = getSubjects(board, level.qualification);
        const offered = planSubjects(board, level);
        // The same subjects, each once, by its catalogue slug, its code shown where the catalogue has one, A to Z.
        expect(offered.map((subject) => subject.id).sort(), `${board} ${level.id}`).toEqual(catalogue.map((subject) => subject.slug).sort());
        expect(new Set(offered.map((subject) => subject.id)).size, `${board} ${level.id}`).toBe(offered.length);
        for (const subject of catalogue) {
          expect(offered.find((entry) => entry.id === subject.slug)!.label).toBe(subject.code ? `${subject.name} ${subject.code}` : subject.name);
        }
        expect(offered.map((subject) => subject.label)).toEqual([...offered.map((subject) => subject.label)].sort((x, y) => x.localeCompare(y)));
      }
    }
    // Boards whose subjects have no shop products yet are offered too (Edexcel International GCSE had none before).
    expect(planSubjects("edexcel", planLevels("edexcel").find((level) => level.id === "international-gcse")!).length).toBeGreaterThan(1);
    // No subject list is kept anywhere else in the plans flow.
    expect(read("components/pricing/plan-configurator.tsx")).toMatch(/planSubjects\(board\.slug, level\)/);
  });

  it("offers no Predicted Papers variant until the shop's options and prices are confirmed", () => {
    const igcse = planLevels("caie").find((level) => level.id === "igcse")!;
    const predicted = planPredictedCatalogue("caie", igcse);
    expect(predicted.map((entry) => entry.slug)).toContain(PRED);
    expect(predicted.every((entry) => entry.config === null)).toBe(true);
    // So no variant can be priced.
    expect(resolvePlanProducts("caie", igcse, [fixtureVariant("v1", "pkg-basic")])).toEqual([]);
  });

  it("includes no Predicted Papers in any plan, as a variant, a package or a product set up for the subject (owner, 17 and 18 Dec 2026)", () => {
    for (const tier of STUDENT_PLAN_TIERS) {
      expect(tier.predicted, tier.id).toBe("add-on");
      expect(Object.keys(tier), tier.id).not.toContain("predictedDepth");
      expect(planSlots(tier).map((slot) => slot.rule.category), tier.id).not.toContain("predicted-papers");
      expect(planCoverageRules(tier).map((rule) => rule.category), tier.id).not.toContain("predicted-papers");
    }
    // The earlier per-plan packages (Basic, Pro and Premium Predicted Papers) are gone from the model, not just unused.
    expect(read("data/student-plans.ts")).not.toMatch(/PREDICTED_DEPTH|includes-one|includedPackage|isIncludableVariant/);
    expect(read("lib/plan-included.ts")).not.toMatch(/PREDICTED_SLOT|choosePredicted/);
  });
});

describe("the shared plan price calculation", () => {

  it("charges every Predicted Papers variant at its own price: no plan includes one (owner, 17 and 18 Dec 2026)", () => {
    const ultra = studentPlan("ultra");
    // An older offer or link naming a variant as included is ignored: that variant is charged like any other.
    const quote = planQuote(ultra, { subject: SUBJECT, included: vid("ultra", "v1"), added: [vid("ultra", "v1"), vid("ultra", "v2"), vid("ultra", "v3")] }, offerFor("ultra", [], vid("ultra", "v1")));
    expect(quote.selection.included).toBeNull();
    expect(quote.total).toEqual(usd(199 + 25 + 25 + 30));
    expect(quote.addonTotal).toEqual(usd(80));
    expect(quote.variantCount).toBe(3);
    expect(quote.lines.map((line) => [line.kind, line.label, line.included ?? false, line.price])).toEqual([
      ["plan", "Ultra plan", false, usd(199)],
      ["variant", "Predicted Papers: Mathematics 0580", false, usd(25)],
      ["variant", "Predicted Papers: Mathematics 0580", false, usd(25)],
      ["variant", "Predicted Papers: Mathematics 0580", false, usd(30)],
    ]);
    expect(quote.lines.slice(1).map((line) => line.category)).toEqual(["predicted-papers", "predicted-papers", "predicted-papers"]);
    // Without any chosen, nothing is added and checkout is not held up: the plan price is the total.
    for (const id of STUDENT_PLAN_IDS) {
      const none = planQuote(studentPlan(id), { subject: SUBJECT, included: vid(id, "v3"), added: [] }, offerFor(id, [], vid(id, "v1")));
      expect(none.lines.map((line) => line.kind), id).toEqual(["plan"]);
      expect(none.selection.included, id).toBeNull();
      expect(none.problems, id).toEqual([]);
      expect(quoteReady(none), id).toBe(true);
      expect(none.total, id).toEqual(studentPlan(id).price);
    }
  });

  it("never selects or charges a variant twice", () => {
    const v = (variant: "v1" | "v2" | "v3") => vid("ultra", variant);
    const quote = planQuote(studentPlan("ultra"), { subject: SUBJECT, included: null, added: [v("v1"), v("v2"), v("v2"), "nope"] }, offerFor("ultra"));
    expect(quote.selection).toMatchObject({ included: null, added: [v("v1"), v("v2")] });
    expect(quote.total).toEqual(usd(249));
  });

  it("asks for the plan's subject, then its variants, before checkout, showing the total so far (owner brief \"Simplify Student Plan Checkout\", 17 Dec 2026)", () => {
    for (const tier of STUDENT_PLAN_TIERS) {
      const offer = offerFor(tier.id);
      // Nothing is assumed: no subject and no variant are chosen for the student.
      const none = planQuote(tier, NO_ADDONS, offer);
      expect(none.selection.subject, tier.id).toBeNull();
      expect(none.total, tier.id).toEqual(tier.price);
      expect(none.problems, tier.id).toEqual(["subject-required"]);
      // The subject chosen, its variants still to choose: what the plan includes isn't known yet.
      const subjectOnly = planQuote(tier, { ...NO_ADDONS, subject: SUBJECT }, { ...offer, detailsMissing: true });
      expect(subjectOnly.problems, tier.id).toEqual(["details-required"]);
      expect(setupComplete(subjectOnly), tier.id).toBe(false);
      expect(addonsOpen(subjectOnly), tier.id).toBe(false);
      expect(subjectOnly.total, tier.id).toEqual(tier.price);
      // Given: nothing is left to choose, and no Predicted Papers are needed to check out.
      const ready = planQuote(tier, { ...NO_ADDONS, subject: SUBJECT }, offer);
      expect(ready.problems, tier.id).toEqual([]);
      expect(ready.total, tier.id).toEqual(tier.price);
      expect(ready.lines.map((line) => line.kind), tier.id).toEqual(["plan"]);
      expect(quoteReady(ready), tier.id).toBe(true);
      // An unknown or malformed subject is dropped, never kept.
      expect(planQuote(tier, { ...NO_ADDONS, subject: "<x>" }, offer).selection.subject, tier.id).toBeNull();
      expect(planQuote(tier, { ...NO_ADDONS, subject: "biology-0610" }, offer).selection.subject, tier.id).toBeNull();
      // With nothing on sale (a normal build today), the plan price is the total and nothing is asked.
      expect(planQuote(tier, NO_ADDONS, {}).total, tier.id).toEqual(tier.price);
      expect(planQuote(tier, NO_ADDONS, {}).problems, tier.id).toEqual([]);
    }
  });

  it("adds each plan's Predicted Papers on top of its price, and takes none on a plan without them", () => {
    const plus = planQuote(studentPlan("plus"), { subject: SUBJECT, included: null, added: [vid("plus", "v3")] }, offerFor("plus"));
    expect(plus.total).toEqual(usd(129));
    expect(plus.lines.filter((line) => line.included)).toEqual([]);
    expect(planQuote(studentPlan("go"), { subject: SUBJECT, included: null, added: [vid("go", "v1"), vid("go", "v3")] }, offerFor("go")).total).toEqual(usd(74));
    // A plan without Predicted Papers would take none.
    const without = planQuote(offering(studentPlan("go"), "none"), { included: vid("go", "v1"), added: [vid("go", "v3")] }, offerFor("go"));
    expect(without.selection).toEqual(NO_ADDONS);
    expect(without.total).toEqual(usd(19));
  });

  it("never charges the AI Pro pass or AI credits with any plan, even when asked to (owner, 15 Dec 2026)", () => {
    const packs = [{ id: "c1", label: "Credits A", price: usd(7.5) }];
    for (const tier of STUDENT_PLAN_TIERS) {
      const quote = planQuote(tier, { ...NO_ADDONS, pass: true, credits: "c1" }, { packs });
      expect(quote.selection.pass, tier.id).toBe(false);
      expect(quote.selection.credits, tier.id).toBeNull();
      expect(quote.lines.map((line) => line.kind)).toEqual(["plan"]);
      expect(quote.total).toEqual(tier.price);
    }
    // Plus with one Predicted Papers variant: the plan and the variant only.
    const plus = planQuote(studentPlan("plus"), { subject: SUBJECT, included: null, added: [vid("plus", "v2")], pass: true, credits: "c1" }, { ...offerFor("plus"), packs });
    expect(plus.total).toEqual(usd(124));
  });

  it("shows no total while a price is missing or the currencies differ, never a misleading figure", () => {
    const unset = planQuote(priced(studentPlan("plus"), null), { included: null, added: [vid("plus", "v1")] }, offerFor("plus"));
    expect(unset.total).toBeNull();
    expect(unset.problems).toContain("plan-price-missing");
    const unpriced = { lines: [pred("v1", "pkg-premium", null), pred("v2", "pkg-premium", 20)], subjects: [SUBJECT] };
    expect(planQuote(studentPlan("ultra"), { subject: SUBJECT, included: null, added: [vid("ultra", "v1")] }, unpriced).problems).toContain("addon-price-missing");
    const gbp = (variant: string) => pred(variant, "pkg-premium", 20, { price: { amount: 20, currency: "GBP" } });
    const mixed = planQuote(studentPlan("ultra"), { subject: SUBJECT, included: null, added: [vid("ultra", "v2")] }, { lines: [gbp("v1"), gbp("v2")], subjects: [SUBJECT] });
    expect(mixed.total).toBeNull();
    expect(mixed.problems).toEqual(["mixed-currency"]);
  });

  it("adds in whole cents", () => {
    const cents = { lines: [pred("v1", "pkg-basic", 0.1), pred("v2", "pkg-basic", 0.2), pred("v3", "pkg-basic", 5)], subjects: [SUBJECT] };
    expect(planQuote(priced(studentPlan("plus"), 0), { subject: SUBJECT, included: null, added: [vid("plus", "v1"), vid("plus", "v2")] }, cents).total).toEqual(usd(0.3));
  });

  it("keeps the paid variants and the answers in the URL, never the included variant (owner brief \"Simplify Student Plan Checkout\", 17 Dec 2026)", () => {
    const selection = { included: vid("pro", "v2"), added: [vid("pro", "v1"), vid("pro", "v3")] };
    expect(selectionToParam(selection)).toBe(`${vid("pro", "v1")},${vid("pro", "v3")}`);
    expect(selectionFromParam(selectionToParam(selection))).toEqual({ included: null, added: selection.added });
    // An earlier link's included variant (marked +) is ignored: no plan includes one (owner, 17 and 18 Dec 2026).
    expect(selectionFromParam(`+${vid("pro", "v2")},${vid("pro", "v1")}`)).toEqual({ included: null, added: [vid("pro", "v1")] });
    // Anything that isn't a shop line id is dropped before it is looked up.
    expect(selectionFromParam(`+bad id,<x>,${vid("pro", "v1")}`)).toEqual({ included: null, added: [vid("pro", "v1")] });
    expect(selectionToParam(NO_ADDONS)).toBeNull();
    expect(selectionFromParam(null)).toEqual(NO_ADDONS);
    // The answers, in general: short lowercase ids and values only, each once.
    expect(answersToParam({ tier: ["extended"], papers: ["p1", "p2"] })).toBe("tier:extended,papers:p1.p2");
    expect(answersFromParam("tier:extended,papers:p1.p2")).toEqual({ tier: ["extended"], papers: ["p1", "p2"] });
    expect(answersFromParam("tier:Extended,<x>:y,papers:p1.p1.<b>")).toEqual({ papers: ["p1"] });
    expect(answersToParam({})).toBeNull();
    // The one question asked since 17 Dec 2026: the variants, several at once.
    expect(VARIANTS_QUESTION).toBe("variants");
    expect(answersToParam({ [VARIANTS_QUESTION]: ["v1", "v2"] })).toBe("variants:v1.v2");
    expect(answersFromParam("variants:v1.v2.v1")).toEqual({ variants: ["v1", "v2"] });
  });

  it("charges the plan's full price again for each chosen variant: Plus $198 and Ultra $398 for two (owner, 17 Dec 2026)", () => {
    expect(variantCount({ variants: [] })).toBe(1);
    expect(variantCount({ variants: [null] })).toBe(1);
    expect(variantCount({ variants: ["v1", "v2"] })).toBe(2);
    const two = (id: PlanId) => planQuote(studentPlan(id), { subject: SUBJECT, included: null, added: [] }, { ...offerFor(id), variants: 2 });
    for (const [id, amount] of [["go", 38], ["plus", 198], ["pro", 298], ["ultra", 398]] as const) {
      const quote = two(id);
      expect(quote.planVariants, id).toBe(2);
      expect(quote.planPrice, id).toEqual(usd(amount));
      expect(quote.total, id).toEqual(usd(amount));
      expect(quote.lines[0], id).toMatchObject({ kind: "plan", price: usd(amount), detail: `2 × $${amount / 2}` });
    }
    // One variant: the plan's own price, and no detail on its line.
    const one = planQuote(studentPlan("plus"), { subject: SUBJECT, included: null, added: [] }, { ...offerFor("plus"), variants: 1 });
    expect(one.planPrice).toEqual(usd(99));
    expect(one.lines[0]!.detail).toBeUndefined();
    // Predicted Papers come on top, at their full shop price, never multiplied by the variants or discounted.
    const withPred = planQuote(studentPlan("plus"), { subject: SUBJECT, included: null, added: [vid("plus", "v3")] }, { ...offerFor("plus"), variants: 2 }, [{ id: "t", label: "Test discount", kind: "percent", value: 50 }]);
    expect(withPred.addonTotal).toEqual(usd(30));
    expect(withPred.savings).toBeNull();
    expect(withPred.total).toEqual(usd(228));
    // A purchase adds each subject's own plan price: Plus for two variants and Ultra for one.
    const purchase = purchaseQuote(studentPlan("plus"), [two("plus"), planQuote(studentPlan("ultra"), { subject: SUBJECT, included: null, added: [] }, offerFor("ultra"))]);
    expect(purchase.planTotal).toEqual(usd(397));
    expect(purchase.total).toEqual(usd(397));
  });
});

describe("what a plan includes, Predicted Papers as the one add-on, and no discount on them (owner briefs, 16 and 17 Dec 2026)", () => {
  /** Test-only products in US dollars; the real ones come from the shop's catalogue. */
  const product = (id: string, category: ProductType, amount: number, values: VariationFacts["values"] = {}): PlanProductAddon => ({
    id,
    product: id.split("~")[0]!,
    category,
    board: "caie",
    qualification: "igcse",
    label: `Product ${id}`,
    subject: "Mathematics 0580",
    subjectId: SUBJECT,
    detail: "Option A",
    price: usd(amount),
    facts: { product: id.split("~")[0]!, category, values },
    bundle: false,
  });
  /** Yearly and Topical Solved Past Papers: two products since 18 Dec 2026, each with its own options. */
  const SOLVED = { topical: "topical-solved-papers", yearly: "yearly-solved-papers" } as const;
  const solvedValues = (years: string, pkg: Pkg = "pkg-basic"): VariationFacts["values"] => ({ years: [years], paper: ["p1"], variant: ["v1"], package: [pkg] });
  const solvedFacts = (type: keyof typeof SOLVED, years: string, pkg: Pkg = "pkg-basic"): VariationFacts => ({ product: `s-${type}`, category: SOLVED[type], values: solvedValues(years, pkg) });
  const PRODUCTS = [product("topical~a", "topical-papers", 9.5), product("practice", "practice-papers", 9), product("solved~b", "yearly-solved-papers", 11, solvedValues("y5"))];
  const IGCSE = () => planLevels("caie").find((level) => level.id === "igcse")!;

  it("reads what a plan includes per product option, never for a whole category", () => {
    expect(PLAN_PRODUCT_CATEGORIES).toEqual(["compiled-past-papers", "topical-papers", "topical-solved-papers", "yearly-solved-papers", "practice-papers", "notes-and-books"]);
    // Whole categories only where a benefit is the whole category. Compiled, Topical and the two Solved Past Papers never are:
    // every plan includes every available year of compiled papers (owner, 18 Dec 2026), Plus 3 years of topicals and Pro
    // and Ultra 5 (owner, 17 Dec 2026), and Ultra 5 years of Yearly Solved Past Papers (owner, 18 Dec 2026).
    const whole = (id: PlanId) => PLAN_PRODUCT_CATEGORIES.filter((category) => planIncludesCategory(studentPlan(id), category));
    expect(whole("go")).toEqual(["notes-and-books"]);
    expect(whole("plus")).toEqual(["notes-and-books"]);
    expect(whole("pro")).toEqual(["practice-papers", "notes-and-books"]);
    // Practice/Mock Papers are Ultra's only (owner, 17 Dec 2026).
    expect(whole("ultra")).toEqual(whole("pro"));
    const years = (id: PlanId, category: ProductType) => planCoverageRules(studentPlan(id)).filter((rule) => rule.category === category).map((rule) => rule.where?.years);
    // Compiled papers: no years limit, the most years sold for each paper (`allYears`).
    expect(years("go", "compiled-past-papers")).toEqual([undefined]);
    expect(planCoverageRules(studentPlan("go")).find((rule) => rule.category === "compiled-past-papers")?.allYears).toBe(true);
    expect(years("plus", "topical-papers")).toEqual([["y3"]]);
    expect(years("plus", "topical-solved-papers")).toEqual([["y3"]]);
    expect(years("plus", "yearly-solved-papers")).toEqual([]);
    expect(years("pro", "topical-papers")).toEqual([["y5"]]);
    expect(years("pro", "topical-solved-papers")).toEqual([["y5"]]);
    expect(years("pro", "yearly-solved-papers")).toEqual([]);
    expect(years("ultra", "topical-solved-papers")).toEqual([["y5"]]);
    expect(years("ultra", "yearly-solved-papers")).toEqual([["y5"]]);
    // A plan covers one subject, and includes the products worked out for it from the subject and its answers (owner
    // brief "Simplify Student Plan Checkout", 17 Dec 2026). Until those are given, the subject's own
    // product of a kind the plan includes is "pending": never sold, as the plan may give it.
    const setup = (included: readonly VariationFacts[] = [], ready = true): PlanSetup => ({ subject: SUBJECT, included, ready });
    const kind = (id: PlanId, facts: VariationFacts, given: PlanSetup = setup(), subjectId = SUBJECT) => planCoverKind(studentPlan(id), { subjectId, facts }, given);
    const waiting = setup([], false);
    expect(kind("pro", solvedFacts("topical", "y3"), waiting)).toBe("pending");
    expect(kind("pro", solvedFacts("topical", "y5"), waiting)).toBe("pending");
    expect(kind("go", solvedFacts("topical", "y3"), waiting)).toBe("extra");
    // Pro: the latest 5 years of Topical Solved, Basic package. Once worked out it is "included", never sold again,
    // and so are fewer years of it; longer or fuller options hold that and more, at full price; Yearly is extra.
    const proSet = setup([solvedFacts("topical", "y5")]);
    expect(kind("pro", solvedFacts("topical", "y5"), proSet)).toBe("included");
    expect(kind("pro", solvedFacts("topical", "y3"), proSet)).toBe("included");
    expect(kind("pro", solvedFacts("topical", "y10"), proSet)).toBe("coverage");
    expect(kind("pro", solvedFacts("topical", "y5", "pkg-pro"), proSet)).toBe("upgrade");
    expect(kind("pro", solvedFacts("topical", "y10", "pkg-premium"), proSet)).toBe("upgrade");
    expect(kind("pro", solvedFacts("yearly", "y3"), proSet)).toBe("extra");
    // Ultra adds 5 years of Yearly Solved (owner, 18 Dec 2026; was 3), and so fewer years of it; 10 years, or a fuller package, are still for sale.
    const ultraSet = setup([solvedFacts("topical", "y5"), solvedFacts("yearly", "y5")]);
    expect(kind("ultra", solvedFacts("yearly", "y5"), ultraSet)).toBe("included");
    expect(kind("ultra", solvedFacts("yearly", "y3"), ultraSet)).toBe("included");
    expect(kind("ultra", solvedFacts("yearly", "y10"), ultraSet)).toBe("coverage");
    expect(kind("ultra", solvedFacts("topical", "y5", "pkg-premium"), ultraSet)).toBe("upgrade");
    expect(kind("go", solvedFacts("topical", "y3"))).toBe("extra");
    // Plus includes 3 years of Topical Solved too, so 5 years are more coverage of it.
    expect(kind("plus", solvedFacts("topical", "y5"))).toBe("coverage");
    expect(kind("plus", solvedFacts("yearly", "y3"))).toBe("extra");
    // Another subject's products (its own shop product) are add-ons at their own prices.
    const physics = { subjectId: "physics-0625", facts: { ...solvedFacts("topical", "y3"), product: "physics-s" } };
    expect(planCoverKind(studentPlan("pro"), physics, proSet)).toBe("extra");
    // Before the subject is chosen, a product the plan includes is never an add-on (owner brief "Fix Incorrect
    // Charges for Included Student Plan Products", 16 Dec 2026); one it doesn't is extra.
    const noSubject: PlanSetup = { subject: null, included: [], ready: false };
    expect(kind("pro", solvedFacts("topical", "y3"), noSubject)).toBe("pending");
    expect(kind("ultra", solvedFacts("yearly", "y10"), noSubject)).toBe("pending");
    expect(kind("plus", solvedFacts("topical", "y3"), noSubject)).toBe("pending");
    // Pro never includes Yearly Solved Past Papers. Until 18 Dec 2026 it shared a category with Topical Solved, so it
    // waited for the subject too; as its own product it is plainly one Pro doesn't include.
    expect(kind("pro", solvedFacts("yearly", "y10"), noSubject)).toBe("extra");
    expect(kind("go", solvedFacts("topical", "y3"), noSubject)).toBe("extra");
    // What a plan includes is never charged. No other product is ever added to a plan (owner, 17 Dec 2026: Predicted
    // Papers are the one add-on): one from an earlier link that the plan includes is left out and named; any other is left out.
    // Only what the plan's rules give is included (Ultra's Yearly Solved is the latest 5 years, so `solved~b` is and 10 years is not).
    const y10 = product("solved~y10", "yearly-solved-papers", 10, solvedValues("y10"));
    const ultraOffer = { ...offerFor("ultra", [...PRODUCTS, y10]), included: [vid("ultra", "v1"), y10.id, "practice", "solved~b"] };
    const ultra = planQuote(studentPlan("ultra"), { subject: SUBJECT, included: null, added: [], products: [y10.id, "solved~b", "practice"] }, ultraOffer);
    // An older offer naming a Predicted Papers variant as included is ignored: none is ever included (owner, 18 Dec 2026).
    expect(ultra.selection.included).toBeNull();
    expect(ultra.selection.includes).not.toContain(vid("ultra", "v1"));
    expect(ultra.selection.products).toEqual([]);
    expect(ultra.selection.includes).toEqual(["practice", "solved~b"]);
    expect(ultra.alreadyIncluded.map((line) => line.id)).toEqual(["solved~b", "practice"]);
    expect(ultra.lines.filter((line) => line.kind === "product")).toEqual([]);
    expect(ultra.total).toEqual(usd(199));
    // Another subject's same products are never charged either.
    const elsewhere = planQuote(studentPlan("ultra"), { subject: "physics-0625", included: null, added: [], products: [y10.id] }, { ...ultraOffer, subjects: [SUBJECT, "physics-0625"] });
    expect(elsewhere.selection.includes).toEqual([]);
    expect(elsewhere.selection.products).toEqual([]);
    expect(elsewhere.total).toEqual(usd(199));
    // Before the subject's variants are given, a Predicted Papers add-on waits, uncharged; checkout waits too.
    const early = planQuote(studentPlan("ultra"), { subject: SUBJECT, included: null, added: [vid("ultra", "v2")] }, { ...offerFor("ultra"), detailsMissing: true });
    expect(early.total).toEqual(usd(199));
    expect(early.held.map((line) => line.id)).toEqual([`added-${vid("ultra", "v2")}`]);
    expect(quoteReady(early)).toBe(false);
    // And never through the products list: a Predicted Papers line there is dropped.
    expect(planQuote(studentPlan("go"), { ...NO_ADDONS, products: [vid("go", "v3")] }, offerFor("go")).selection.products).toEqual([]);
  });

  it("charges each chosen Predicted Papers variant once at its own shop price, never another product, and ignores unknown ones (owner, 17 Dec 2026)", () => {
    const selection = { subject: SUBJECT, included: null, added: [vid("go", "v3"), vid("go", "v3"), "nope", vid("go", "v1")], products: ["topical~a", "topical~a", "practice"] };
    const go = planQuote(studentPlan("go"), selection, offerFor("go", PRODUCTS));
    expect(go.selection.added).toEqual([vid("go", "v3"), vid("go", "v1")]);
    expect(go.selection.products).toEqual([]);
    expect(go.lines.map((line) => [line.kind, line.price])).toEqual([
      ["plan", usd(19)],
      ["variant", usd(30)],
      ["variant", usd(25)],
    ]);
    expect(go.addonTotal).toEqual(usd(55));
    expect(go.savings).toBeNull();
    expect(go.total).toEqual(usd(74));
  });

  it("never lets an add-on discount reach Predicted Papers, by their category id, in the calculation itself", () => {
    // No discount is approved: none is configured and none applies.
    expect(ADDON_DISCOUNTS).toEqual([]);
    expect(NO_DISCOUNT_CATEGORIES).toEqual(["predicted-papers"]);
    const selection = { subject: SUBJECT, included: null, added: [vid("go", "v2"), vid("go", "v3")], products: ["topical~a", "practice"] };
    // A synthetic 10% discount: Predicted Papers stay whole, and no other product reaches the quote to be lowered.
    const percent = planQuote(studentPlan("go"), selection, offerFor("go", PRODUCTS), [{ id: "t", label: "Test discount", kind: "percent", value: 10 }]);
    expect(percent.savings).toBeNull();
    expect(percent.addonTotal).toEqual(usd(55));
    expect(percent.total).toEqual(usd(74));
    expect(percent.lines.filter(discountEligible)).toEqual([]);
    expect(percent.lines.filter((line) => line.category === "predicted-papers")).toHaveLength(2);
    expect(percent.lines.filter((line) => line.category === "predicted-papers").every((line) => !discountEligible(line))).toBe(true);
    // An amount discount larger than everything: still nothing off Predicted Papers.
    const amount = planQuote(studentPlan("go"), selection, offerFor("go", PRODUCTS), [{ id: "t", label: "Test discount", kind: "amount", value: 100 }]);
    expect(amount.savings).toBeNull();
    expect(amount.total).toEqual(usd(19 + 55));
    // The rule itself: a charged shop product could be lowered; a Predicted Papers line never, whatever its kind.
    expect(discountEligible({ id: "product-x", kind: "product", label: "X", category: "topical-papers", price: usd(9) })).toBe(true);
    expect(discountEligible({ id: "product-y", kind: "product", label: "Y", category: "predicted-papers", price: usd(9) })).toBe(false);
    // The calculation enforces it: the rule is a category id in data, not a label on the page.
    expect(read("data/student-plans.ts")).toContain('export const NO_DISCOUNT_CATEGORIES: readonly ProductType[] = ["predicted-papers"];');
  });

  it("reads products from the URL safely: shop line ids only, each once", () => {
    expect(productsFromParam("caie-igcse-maths-0580-topical-papers~0580-top-p1-y3,bad id,<x>,caie-igcse-maths-0580-topical-papers~0580-top-p1-y3")).toEqual([
      "caie-igcse-maths-0580-topical-papers~0580-top-p1-y3",
    ]);
    expect(productsFromParam(Array.from({ length: 40 }, (_, i) => `p${i}`).join(","))).toHaveLength(30);
    expect(productsFromParam(null)).toEqual([]);
  });

  it("lists Topical and Yearly Solved Past Papers as two products, never the old combined type, and finds only the level's own products", () => {
    vi.stubEnv("PC_FIXTURES", "1");
    const catalogue = planAddonCatalogue("caie", IGCSE());
    expect(catalogue.map((category) => category.title)).toEqual([
      "Compiled Past Papers",
      "Topical Past Papers",
      "Topical Solved Past Papers",
      "Yearly Solved Past Papers",
      "Practice/Mock Papers",
      "Revision Notes",
    ]);
    for (const category of catalogue) for (const entry of category.products) expect(entry.slug, entry.slug).toMatch(/^caie-igcse-/);
    // Each solved category is its own product with its own options (Topical 3 or 5 years; Yearly 3, 5 or 10).
    const solved = (title: string, slug: string) => catalogue.find((category) => category.title === title)!.products.find((entry) => entry.slug === slug)!;
    const yearsOf = (entry: ReturnType<typeof solved>) => new Set(entry.view!.variations.map((variation) => variation.options.years));
    expect(yearsOf(solved("Topical Solved Past Papers", "caie-igcse-mathematics-0580-topical-solved-papers"))).toEqual(new Set(["y3", "y5"]));
    expect(yearsOf(solved("Yearly Solved Past Papers", "caie-igcse-mathematics-0580-yearly-solved-papers"))).toEqual(new Set(["y3", "y5", "y10"]));
    // A solved line is named by its product.
    const [line] = resolvePlanProducts("caie", IGCSE(), ["caie-igcse-mathematics-0580-topical-solved-papers~0580-sol-topical-y5-p1-v1-pkg-basic"]);
    expect(line).toMatchObject({ label: "Mathematics 0580 Topical Solved Past Papers", detail: "Latest 5 years · Paper 1 · Variant 1 · Basic" });
    expect(line!.facts).toEqual({ product: "caie-igcse-mathematics-0580-topical-solved-papers", category: "topical-solved-papers", values: { years: ["y5"], paper: ["p1"], variant: ["v1"], package: ["pkg-basic"] } });
    // No Type option on either, so no combined "Both" type (owner, 16 Dec 2026): a student who wants both adds
    // Topical and Yearly Solved. A link from before, naming the old combined option, is refused.
    for (const product of getProducts().filter((entry) => entry.type === "yearly-solved-papers" || entry.type === "topical-solved-papers")) {
      const config = productConfiguration(product.slug);
      if (!config) continue;
      expect(config.groups.map((group) => group.attribute), product.slug).not.toContain("type");
    }
    expect(resolvePlanProducts("caie", IGCSE(), productsFromParam("caie-igcse-mathematics-0580-solved-papers~0580-sol-both-y3-p1-v1-pkg-basic"))).toEqual([]);
    // Another level's product is never priced here.
    const oLevel = planAddonCatalogue("caie", planLevels("caie").find((level) => level.id === "o-level")!);
    const foreign = oLevel.find((category) => category.id === "practice-papers")!.products[0]!;
    expect(resolvePlanProducts("caie", IGCSE(), [`${foreign.slug}~${foreign.config!.variations[0]!.id}`, foreign.slug])).toEqual([]);
    // Without fixtures nothing has options or a price, so nothing can be added, and only the two benefit types are listed.
    vi.stubEnv("PC_FIXTURES", "0");
    const plain = planAddonCatalogue("caie", IGCSE());
    expect(plain.every((category) => category.products.every((entry) => entry.config === null))).toBe(true);
    expect(plain.map((category) => category.id)).toContain("topical-solved-papers");
    expect(plain.map((category) => category.id)).toContain("yearly-solved-papers");
  });

  it("keeps an AS & A Level plan to its own level's options", () => {
    vi.stubEnv("PC_FIXTURES", "1");
    const levels = planLevels("caie");
    const as = levels.find((level) => level.id === "as-level")!;
    const both = levels.find((level) => level.id === "as-and-a-level")!;
    const accounting = (level: typeof as) => planPredictedCatalogue("caie", level).find((entry) => entry.slug === "caie-as-a-level-accounting-9706-predicted-papers")!;
    const levelsOf = (level: typeof as) => new Set(accounting(level).view!.variations.map((variation) => variation.options.level));
    expect(levelsOf(as)).toEqual(new Set(["as"]));
    expect(levelsOf(both).size).toBeGreaterThan(1);
  });

  it("asks for the plan's subject, then its variants, and sets up what the plan includes from them, with nothing chosen for the student (owner, 17 Dec 2026; PC_FIXTURES=1)", async () => {
    vi.stubEnv("PC_FIXTURES", "1");
    const checked = (input: HTMLElement) => (input as HTMLInputElement).checked;
    // No subject is assumed. A link to the add-ons without one shows that step only to see it (owner, 18 Dec 2026:
    // any step, any time), with nothing to choose and a way to the subjects step.
    const ahead = renderPage("level=igcse&plan=go&step=add-ons");
    expect(await within(ahead.container).findByText("Choose your subjects first")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Add Predicted Papers for your subjects and aim for an A*" })).toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Choose your subjects" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/pricing?level=igcse&plan=go&step=subjects", { scroll: false });
    ahead.unmount();
    nav.replace.mockClear();
    // The subjects step, with nothing ticked; the student's pick keeps the URL there.
    const first = renderPage("level=igcse&plan=go&step=subjects");
    expect(await screen.findByRole("heading", { level: 2, name: "Choose your subjects" })).toBeInTheDocument();
    expect(screen.getAllByRole("checkbox").filter(checked)).toEqual([]);
    fireEvent.click(screen.getByRole("checkbox", { name: "Mathematics 0580" }));
    expect(nav.replace).toHaveBeenLastCalledWith(`/pricing?level=igcse&plan=go&step=subjects&subject=${SUBJECT}`, { scroll: false });
    first.unmount();
    nav.replace.mockClear();

    // The subject chosen, its variants still to choose: the add-ons wait, and nothing is chosen for the student.
    // The variants are the one question: no zone, no paper and no tier question (owner, 17 Dec 2026).
    const second = renderPage(`level=igcse&plan=go&step=subjects&subject=${SUBJECT}`);
    expect(await screen.findByRole("heading", { level: 2, name: "Choose your subjects" })).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: /zone/i })).toBeNull();
    expect(screen.queryByRole("group", { name: /tier|paper|Core|Extended/i })).toBeNull();
    const variants = screen.getByRole("group", { name: "Select variants for your included study resources. (Mathematics 0580)" });
    const boxes = within(variants).getAllByRole("checkbox");
    expect(boxes.map((box) => box.closest("label")!.textContent)).toEqual(["Variant 1", "Variant 2", "Variant 3"]);
    expect(boxes.filter(checked)).toEqual([]);
    expect(within(variants).queryAllByRole("radio")).toEqual([]);
    // One line under it: the plan's study resources, each variant at Go's price, never Predicted Papers (owner, 18 Dec 2026).
    expect([...variants.querySelectorAll("p")].map((line) => line.textContent)).toEqual([
      "For the study resources Go includes: each variant adds Go's price, $19. Predicted Papers are optional add-ons, chosen separately.",
    ]);
    expect(screen.queryByText(/Included products set up for/)).toBeNull();
    // Continue says what is missing, never moving on to the add-ons.
    fireEvent.click(stepAction("Continue to Predicted Papers"));
    expect(within(variants).getByText("Choose at least one.")).toBeInTheDocument();
    expect(nav.replace).not.toHaveBeenCalled();
    // Each answer is saved in the URL as it is given.
    fireEvent.click(within(variants).getByRole("checkbox", { name: "Variant 2" }));
    expect(nav.replace).toHaveBeenLastCalledWith(`/pricing?level=igcse&plan=go&step=subjects&subject=${SUBJECT}&answers=variants%3Av2`, { scroll: false });
    second.unmount();

    // Given, the subjects step shows the chosen variants ticked and no "Included products set up for" line under them
    // (owner, 17 Dec 2026): what each plan includes is listed in the summary and the review.
    const third = renderPage(`level=igcse&plan=go&step=subjects&${setUp()}`);
    const one = await screen.findByRole("group", { name: "Select variants for your included study resources. (Mathematics 0580)" });
    expect(within(one).getAllByRole("checkbox").map(checked)).toEqual([false, true, false]);
    expect(screen.queryByText(/Included products set up for/)).toBeNull();
    third.unmount();
    const fourth = renderPage(`level=igcse&plan=go&step=subjects&${new URLSearchParams({ subject: SUBJECT, answers: "variants:v1.v2" })}`);
    const both = await screen.findByRole("group", { name: "Select variants for your included study resources. (Mathematics 0580)" });
    expect(within(both).getAllByRole("checkbox").map(checked)).toEqual([true, true, false]);
    expect(screen.queryByText(/Included products set up for/)).toBeNull();
    fourth.unmount();

    // In the add-ons: only Predicted Papers for the subject, open, with no fold and no product cards (owner, 17 Dec 2026).
    renderPage(`level=igcse&plan=go&step=add-ons&${setUp()}`);
    expect(await screen.findByRole("heading", { level: 3, name: "Predicted Papers" })).toBeInTheDocument();
    expect(screen.getByText("Up to 99% accurate predictions for Mathematics 0580.")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Included in your plan" })).toBeNull();
    for (const name of ["Compiled Past Papers", "Topical Past Papers", "Topical Solved Past Papers", "Yearly Solved Past Papers", "Practice/Mock Papers", "Revision Notes"]) expect(screen.queryByRole("region", { name })).toBeNull();
    expect(screen.queryByRole("button", { name: "Predicted Papers" })).toBeNull();
    const main = document.querySelector<HTMLElement>(".spcw-main")!;
    expect(main.querySelector("[aria-expanded], [inert]")).toBeNull();
    expect(main).not.toHaveTextContent(/No add-on discount|full individual price|priced on its own/);
    // The summary beside it names the chosen variant, not a list of what Go includes (owner, 17 Dec 2026).
    const sum = screen.getByRole("complementary", { name: "Your Go plan" });
    expect(within(sum).queryByRole("list", { name: "Included in your plan" })).toBeNull();
    expect(sum.querySelector(".spcw-sum__variants")).toHaveTextContent(/^Study resources for Variant 2$/);
    // What Go includes is still set up for the subject's papers and variant, never charged.
    const setups = includedAt(`plan=go&level=igcse&${setUp()}`);
    expect(productsOf(setups)).toEqual(["Mathematics 0580 Compiled Past Papers", "Mathematics 0580 Revision Notes"]);
    expect(detailsOf(setups, "Mathematics 0580 Compiled Past Papers")).toEqual([1, 2, 3, 4].map((n) => `Latest 10 years · Paper ${n} · Variant 2`));
    for (const line of setups) expect(line).toMatchObject({ included: true, amount: null });
    // Predicted Papers: optional, charged apart from the plan (owner, 18 Dec 2026), at their shop prices.
    expect(screen.getByText("Predicted Papers are optional add-ons and are charged separately from your Student Plan.")).toBeInTheDocument();
    const picker = screen.getByRole("group", { name: "Choose your Predicted Papers" });
    expect(within(picker).queryByRole("combobox", { name: "Subject" })).toBeNull();
    const groupOf = (group: string) => within(picker).getByRole("group", { name: `Mathematics 0580 Predicted Papers: ${group}` });
    const pick = (group: string, value: RegExp) => fireEvent.click(within(groupOf(group)).getByRole("radio", { name: value }));
    // Exam Session, then variant, then plan (owner, 18 Dec 2026), the sessions named with no slash.
    const groups = [...picker.querySelectorAll("fieldset")].map((set) => set.querySelector("legend")?.textContent ?? "");
    expect(groups.filter((name) => /Exam Session|Variant|Plan/.test(name)).map((name) => name.replace(/^Mathematics 0580 Predicted Papers: /, ""))).toEqual(["Exam Session", "Variant", "Plan"]);
    expect(within(groupOf("Exam Session")).getAllByRole("radio").map((radio) => radio.closest("label")!.textContent)).toEqual(["February March 2027", "May June 2027"]);
    const before = nav.replace.mock.calls.length;
    // The plan's study resources are for Variant 2; Predicted Papers for Variant 1, chosen apart (owner, 18 Dec 2026).
    pick("Exam Session", /^May June 2027/);
    pick("Variant", /^Variant 1/);
    pick("Plan", /^Basic/);
    // No add button (owner brief "Checkout Flow & Predicted Papers", 18 Dec 2026): a complete choice is in the purchase
    // at once (owner brief "Fix Real-Time Pricing Updates", 19 Dec 2026), and Continue to review only goes on.
    expect(nav.replace.mock.calls.length).toBe(before + 1);
    expect(nav.replace).toHaveBeenLastCalledWith(`/pricing?level=igcse&plan=go&step=add-ons&${setUp([fixtureVariant("v1", "pkg-basic")])}`, { scroll: false });
    expect(within(picker).queryByRole("button", { name: /Add to purchase|Replace in purchase|^Added$/ })).toBeNull();
    expect(within(picker).getByText("In your purchase")).toBeInTheDocument();
    fireEvent.click(stepAction("Continue to review"));
    expect(nav.replace).toHaveBeenLastCalledWith(`/pricing?level=igcse&plan=go&step=review&${setUp([fixtureVariant("v1", "pkg-basic")])}`, { scroll: false });
  });

  it("puts Predicted Papers in the purchase as they are chosen, replaces the earlier choice rather than adding another, and never changes the plan's own variants (owner briefs \"Checkout Flow & Predicted Papers\", 18 Dec 2026, and \"Fix Real-Time Pricing Updates\", 19 Dec 2026; PC_FIXTURES=1)", async () => {
    vi.stubEnv("PC_FIXTURES", "1");
    const v1 = fixtureVariant("v1", "pkg-basic");
    const first = renderPage(`level=igcse&plan=go&step=add-ons&${setUp([v1])}`);
    let picker = await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    const groupOf = (group: string) => within(picker).getByRole("group", { name: `Mathematics 0580 Predicted Papers: ${group}` });
    // What is added shows as chosen, and says so.
    expect(within(groupOf("Variant")).getByRole("radio", { name: /^Variant 1/ })).toBeChecked();
    expect(within(picker).getByText("In your purchase")).toBeInTheDocument();
    // Another variant: it replaces the first at once, never joins it.
    nav.replace.mockClear();
    fireEvent.click(within(groupOf("Variant")).getByRole("radio", { name: /^Variant 3/ }));
    expect(nav.replace).toHaveBeenCalledTimes(1);
    expect(new URLSearchParams(nav.replace.mock.lastCall![0].split("?")[1]).get("variants")).toBe(fixtureVariant("v3", "pkg-basic"));
    expect(within(picker).getByText("In your purchase")).toBeInTheDocument();
    // The summary's copy of the action does the same as the step's own.
    fireEvent.click(summaryAction("Continue to review", screen.getByRole("complementary", { name: "Your Go plan" })));
    const written = new URLSearchParams(nav.replace.mock.lastCall![0].split("?")[1]);
    expect(written.get("step")).toBe("review");
    expect(written.get("variants")).toBe(fixtureVariant("v3", "pkg-basic"));
    // The plan's own variants (its study resources) are untouched.
    expect(written.get("answers")).toBe(new URLSearchParams(setUp()).get("answers"));
    first.unmount();
    nav.replace.mockClear();

    // Back to the step and on again with nothing changed: still the one line, no duplicate.
    const again = renderPage(`level=igcse&plan=go&step=add-ons&${setUp([fixtureVariant("v3", "pkg-basic")])}`);
    picker = await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    expect(within(groupOf("Variant")).getByRole("radio", { name: /^Variant 3/ })).toBeChecked();
    fireEvent.click(stepAction("Continue to review"));
    expect(nav.replace).toHaveBeenLastCalledWith(`/pricing?level=igcse&plan=go&step=review&${setUp([fixtureVariant("v3", "pkg-basic")])}`, { scroll: false });
    again.unmount();
    nav.replace.mockClear();

    // Predicted Papers stay optional: with none chosen the student goes on without them.
    const none = renderPage(`level=igcse&plan=go&step=add-ons&${setUp()}`);
    await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    fireEvent.click(stepAction("Continue to review"));
    expect(nav.replace).toHaveBeenLastCalledWith(`/pricing?level=igcse&plan=go&step=review&${setUp()}`, { scroll: false });
    none.unmount();
    nav.replace.mockClear();

    // Half a choice: Continue says what is missing and moves there, and Clear choices lets the student go on without them.
    renderPage(`level=igcse&plan=go&step=add-ons&${setUp()}`);
    picker = await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    fireEvent.click(within(groupOf("Exam Session")).getByRole("radio", { name: /^May June 2027/ }));
    fireEvent.click(stepAction("Continue to review"));
    expect(nav.replace).not.toHaveBeenCalled();
    expect(within(picker).getByText(/to add these Predicted Papers, or clear your choices to continue without them\.$/)).toBeInTheDocument();
    await waitFor(() => expect(groupOf("Variant").contains(document.activeElement)).toBe(true));
    fireEvent.click(within(picker).getByRole("button", { name: "Clear choices" }));
    expect(within(groupOf("Exam Session")).getAllByRole("radio").some((radio) => (radio as HTMLInputElement).checked)).toBe(false);
    fireEvent.click(stepAction("Continue to review"));
    expect(nav.replace).toHaveBeenLastCalledWith(`/pricing?level=igcse&plan=go&step=review&${setUp()}`, { scroll: false });
  });

  it("lists each added Predicted Papers variant under the picker with its shop price, removable there (owner, 17 Dec 2026; PC_FIXTURES=1)", async () => {
    vi.stubEnv("PC_FIXTURES", "1");
    const id = fixtureVariant("v1", "pkg-basic");
    const [line] = resolvePlanProducts("caie", IGCSE(), [id]);
    renderPage(`level=igcse&plan=go&step=add-ons&${setUp([id])}`);
    const added = await screen.findByRole("list", { name: "Predicted Papers added" });
    const rows = within(added).getAllByRole("listitem");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toHaveTextContent(line!.detail);
    expect(rows[0]).toHaveTextContent(`$${line!.price.amount!.toFixed(2)}`);
    // The subject's tab marks that it has Predicted Papers added.
    expect(screen.getByRole("tab", { name: "Mathematics 0580, Predicted Papers added" })).toHaveAttribute("data-added");
    fireEvent.click(within(added).getByRole("button", { name: `Remove ${line!.label}` }));
    expect(nav.replace).toHaveBeenLastCalledWith(`/pricing?level=igcse&plan=go&step=add-ons&${setUp()}`, { scroll: false });
  });

  it("keeps a live cart beside step 3: the chosen variants, then each paid Predicted Papers variant with its options and price, removable there, and the total from one quote (PC_FIXTURES=1)", async () => {
    vi.stubEnv("PC_FIXTURES", "1");
    const extraId = fixtureVariant("v1", "pkg-basic");
    // An earlier link's product is never charged or listed (owner, 17 Dec 2026: Predicted Papers are the one add-on).
    const practice = "caie-igcse-mathematics-0580-practice-papers";
    const base = setUp([extraId]);
    renderPage(`level=igcse&plan=go&step=add-ons&${base}&${new URLSearchParams({ products: practice })}`);
    const sum = screen.getByRole("complementary", { name: "Your Go plan" });
    const cart = await within(sum).findByRole("list", { name: "Your Predicted Papers" });
    expect(sum.querySelector(".spcw-sum__subject")).toHaveTextContent("Mathematics 0580");
    const [line] = resolvePlanProducts("caie", IGCSE(), [extraId]);
    // The paid variant, with its options and its own shop price.
    const rows = within(cart).getAllByRole("listitem");
    expect(rows).toHaveLength(1);
    // The subject alone under "Your Predicted Papers" (owner, 19 Dec 2026); its Remove still names the whole line.
    expect(rows[0]!.querySelector(".spcw-line")).toHaveTextContent(/^Mathematics 0580\b/);
    expect(rows[0]).not.toHaveTextContent("Predicted Papers:");
    expect(within(rows[0]!).getByRole("button", { name: /^Remove Predicted Papers: Mathematics 0580/ })).toBeInTheDocument();
    expect(rows[0]).toHaveTextContent(line!.detail);
    expect(rows[0]).toHaveTextContent(`$${line!.price.amount!.toFixed(2)}`);
    expect(within(rows[0]!).getByText("Sample")).toBeInTheDocument();
    expect(cart).not.toHaveTextContent(/Included|Practice/);
    // Above the cart, the plan's chosen variant; no list of what Go includes (owner, 17 Dec 2026).
    expect(within(sum).queryByRole("list", { name: "Included in your plan" })).toBeNull();
    expect(sum.querySelector(".spcw-sum__variants")).toHaveTextContent(/^Study resources for Variant 2$/);
    const addons = line!.price.amount!;
    expect(sum.querySelector(".spcw-totals")).toHaveTextContent(`Go Student Plan$19.00Predicted Papers$${addons.toFixed(2)}DiscountsNone`);
    expect(sum.querySelector(".spcw-totals__total")).toHaveTextContent(`Demo totalSample$${(19 + addons).toFixed(2)}`);
    // Remove from the summary changes the same selection as step 3's own Remove: one URL, one quote.
    // (The earlier link's `products=` is left in the URL as it was; it is never read into a plan.)
    fireEvent.click(within(cart).getByRole("button", { name: `Remove Predicted Papers: Mathematics 0580, ${line!.detail}` }));
    expect(nav.replace).toHaveBeenLastCalledWith(`/pricing?level=igcse&plan=go&step=add-ons&${setUp()}&${new URLSearchParams({ products: practice })}`, { scroll: false });
  });

  it("shows an empty cart until a variant is added; after a change of plan, a product from an earlier link that the new plan includes is named as not charged, and none is ever charged (PC_FIXTURES=1)", async () => {
    vi.stubEnv("PC_FIXTURES", "1");
    const first = renderPage(`level=igcse&plan=go&step=add-ons&${setUp()}`);
    const go = screen.getByRole("complementary", { name: "Your Go plan" });
    expect(await within(go).findByText("No Predicted Papers added yet.")).toBeInTheDocument();
    expect(within(go).queryByRole("list", { name: "Your Predicted Papers" })).toBeNull();
    expect(go.querySelector(".spcw-totals__total")).toHaveTextContent("Total$19.00");
    first.unmount();
    // Products in an earlier link, then the plan changed to Ultra: Ultra includes the latest 5 years of Topical Solved (Basic)
    // for the subject's papers and variant, which hold the latest 3, and Practice/Mock Papers: each is named, never charged.
    const practice = INCLUDED.practice[0]!;
    const chosen = new URLSearchParams({ products: `${INCLUDED.solvedTopical[0]},${practice}` });
    const second = renderPage(`level=igcse&plan=ultra&step=add-ons&${setUp()}&${chosen}`);
    const sum = screen.getByRole("complementary", { name: "Your Ultra plan" });
    const already = await within(sum).findByRole("list", { name: "Already in Ultra, so not charged:" });
    const named = (line: { label: string; detail?: string }) => (line.detail ? `${line.label} · ${line.detail}` : line.label);
    expect(within(already).getAllByRole("listitem").map((row) => row.textContent)).toEqual(resolvePlanProducts("caie", IGCSE(), [INCLUDED.solvedTopical[0]!, practice]).map(named));
    expect(within(sum).queryByRole("list", { name: "Included in your plan" })).toBeNull();
    expect(includedAt(`plan=ultra&level=igcse&${setUp()}`).map((line) => line.label)).toContain("Mathematics 0580 Topical Solved Past Papers");
    expect(within(sum).queryByRole("list", { name: "Your Predicted Papers" })).toBeNull();
    expect(sum.querySelector(".spcw-totals__total")).toHaveTextContent("Total$199.00");
    second.unmount();
    // Back to Go, which includes neither: they are left out, never charged (only Predicted Papers can be added).
    renderPage(`level=igcse&plan=go&step=add-ons&${setUp()}&${chosen}`);
    const back = screen.getByRole("complementary", { name: "Your Go plan" });
    expect(await within(back).findByText("No Predicted Papers added yet.")).toBeInTheDocument();
    expect(within(back).queryByRole("list", { name: "Your Predicted Papers" })).toBeNull();
    expect(back.querySelector(".spcw-totals__total")).toHaveTextContent("Total$19.00");
  });

  it("keeps every sample option's id in the URL, however long its subject's name", () => {
    // O Level Mathematics (Syllabus D) 4024: a 72-character variation id, once dropped by a 60-character limit.
    const variant = "caie-o-level-mathematics-syllabus-d-4024-predicted-papers~caie-o-level-mathematics-syllabus-d-4024-pred-2027-may-jun-v1-pkg-basic";
    const longest = "caie-igcse-information-and-communication-technology-0417-predicted-papers~caie-igcse-information-and-communication-technology-0417-pred-2027-may-jun-all-pkg-premium";
    expect(selectionFromParam(`${variant},${longest}`)).toEqual({ included: null, added: [variant, longest] });
    const product = "caie-o-level-mathematics-syllabus-d-4024-topical-solved-papers~caie-o-level-mathematics-syllabus-d-4024-sol-topical-y3-p1-pkg-basic";
    expect(productsFromParam(product)).toEqual([product]);
    // Ids are still only lowercase letters, digits and hyphens.
    expect(productsFromParam("caie-igcse-x~Bad,a~b c")).toEqual([]);
  });

  it("takes one paid line out of a selection by its quote id, never the plan or its included variant", () => {
    const selection = { included: "inc", added: ["a", "b"], products: ["p", "q"] };
    expect(selectionWithout(selection, "added-a")).toEqual({ ...selection, added: ["b"] });
    expect(selectionWithout(selection, "product-q")).toEqual({ ...selection, products: ["p"] });
    expect(selectionWithout(selection, "included-inc")).toBe(selection);
    expect(selectionWithout({ ...selection, includes: ["i"] }, "includes-i").includes).toEqual(["i"]);
    expect(selectionWithout(selection, "go")).toBe(selection);
  });

  it("never charges what a plan includes: paid Predicted Papers wait, uncharged, for the subject and its variants, then are charged in any order (owner briefs, 16 and 17 Dec 2026)", async () => {
    // The owner's example: Plus ($99 since 17 Dec 2026) includes Compiled Past Papers. Added as a paid product before the subject, it cost $13.
    const compiled = product("compiled~a", "compiled-past-papers", 13, { years: ["y3"], paper: ["p2"], variant: ["v2"] });
    const other = { ...product("physics-topical~a", "topical-papers", 9.5), subject: "Physics 0625", subjectId: "physics-0625" };
    const topical = product("topical~mine", "topical-papers", 9.5, { years: ["y3"], paper: ["p2"], variant: ["v2"] });
    const lines = [pred("v1", PKG.plus, 25), pred("v2", PKG.plus, 25), compiled, other, topical];
    const offer = { lines, subjects: [SUBJECT, "physics-0625"] };
    const plus = studentPlan("plus");
    const before = planQuote(plus, { ...NO_ADDONS, added: [vid("plus", "v1")], products: [compiled.id, other.id] }, offer);
    expect(before.total).toEqual(usd(99));
    expect(before.addonTotal).toEqual(usd(0));
    expect(before.lines.map((line) => line.kind)).toEqual(["plan"]);
    // A Predicted Papers variant is kept and shown, never dropped without a word: it waits for the subject. Products never reach a plan.
    expect(before.selection.products).toEqual([]);
    expect(before.held.map((line) => line.id)).toEqual([`added-${vid("plus", "v1")}`]);
    expect(before.problems).toEqual(["subject-required"]);
    expect(addonsOpen(before)).toBe(false);
    // The subject chosen, its variants still to choose: what Plus includes isn't known yet, so the variant still waits.
    const waiting = planQuote(plus, { ...NO_ADDONS, subject: SUBJECT, added: [vid("plus", "v1")] }, { ...offer, detailsMissing: true });
    expect(waiting.problems).toEqual(["details-required"]);
    expect(waiting.held.map((line) => line.id)).toEqual([`added-${vid("plus", "v1")}`]);
    expect(waiting.total).toEqual(usd(99));
    expect(addonsOpen(waiting)).toBe(false);
    // Given: Plus's own Compiled Past Papers and Topical Past Papers are worked out for the subject (`included`). The paid
    // Compiled Past Papers from the link are what Plus includes, so they are named, at no charge; the other product is left out.
    const given = { ...offer, included: [compiled.id, topical.id] };
    const chosen = planQuote(plus, { ...NO_ADDONS, subject: SUBJECT, added: [vid("plus", "v1")], products: [compiled.id, other.id] }, given);
    expect(chosen.selection.includes).toEqual([compiled.id, topical.id]);
    expect(chosen.selection.products).toEqual([]);
    expect(chosen.alreadyIncluded.map((line) => line.id)).toEqual([compiled.id]);
    expect(chosen.lines.filter((line) => line.kind === "included-product").map((line) => line.price)).toEqual([null, null]);
    expect(chosen.held).toEqual([]);
    expect(chosen.lines.filter((line) => !line.included && line.kind !== "plan").map((line) => line.id)).toEqual([`added-${vid("plus", "v1")}`]);
    expect(chosen.total).toEqual(usd(124));
    expect(chosen.problems).toEqual([]);
    expect(addonsOpen(chosen)).toBe(true);
    expect(quoteReady(chosen)).toBe(true);
    // More variants, in any order (owner, 17 Dec 2026: "anyone can add remove optional items or anything in any order"),
    // each charged at its own price once the details are given; with two plan variants, the plan's price twice.
    const anyOrder = planQuote(plus, { ...NO_ADDONS, subject: SUBJECT, added: [vid("plus", "v2"), vid("plus", "v1")], products: [other.id, topical.id] }, { ...given, variants: 2 });
    expect(anyOrder.selection.added).toEqual([vid("plus", "v2"), vid("plus", "v1")]);
    expect(anyOrder.selection.products).toEqual([]);
    expect(anyOrder.alreadyIncluded.map((line) => line.id)).toEqual([topical.id]);
    expect(anyOrder.lines.filter((line) => !line.included && line.kind !== "plan").map((line) => line.id)).toEqual([`added-${vid("plus", "v2")}`, `added-${vid("plus", "v1")}`]);
    expect(anyOrder.total).toEqual(usd(198 + 50));

    // On the plans page (fixtures) a link with no subject shows the add-ons only to see them (owner, 18 Dec 2026):
    // "Choose your subjects first", no add-ons, no total, nothing charged while no subject is chosen.
    vi.stubEnv("PC_FIXTURES", "1");
    const first = renderPage(`level=igcse&plan=plus&step=add-ons&${new URLSearchParams({ products: INCLUDED.compiled[0]! })}`);
    expect(await within(first.container).findByText("Choose your subjects first")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Add Predicted Papers for your subjects and aim for an A*" })).toBeInTheDocument();
    expect(within(first.container).queryByRole("complementary", { name: /^Your / })).toBeNull();
    expect(document.body.textContent).not.toMatch(/\$0\.00/);
    first.unmount();
    // The subject chosen without its variants: "Finish your subjects first", nothing charged.
    const second = renderPage(`level=igcse&plan=plus&step=add-ons&${new URLSearchParams({ subject: SUBJECT, products: INCLUDED.compiled[0]! })}`);
    expect(await within(second.container).findByText("Finish your subjects first")).toBeInTheDocument();
    expect(within(second.container).queryByRole("complementary", { name: /^Your / })).toBeNull();
    second.unmount();
    // Given: it is Plus's own Compiled Past Papers, included, and the summary says so.
    renderPage(`level=igcse&plan=plus&step=add-ons&${setUp()}&${new URLSearchParams({ products: INCLUDED.compiled[0]! })}`);
    const now = screen.getByRole("complementary", { name: "Your Plus plan" });
    const already = await within(now).findByRole("list", { name: "Already in Plus, so not charged:" });
    expect(already).toHaveTextContent("Mathematics 0580 Compiled Past Papers");
    expect(within(now).queryByRole("list", { name: "Your Predicted Papers" })).toBeNull();
    expect(now.querySelector(".spcw-totals__total")).toHaveTextContent("$99.00");
  });

  it("names Pro's chosen variants in the summary, sets up its 5 years of topicals for every chosen variant, and charges the plan's price for each (owner, 17 Dec 2026; PC_FIXTURES=1)", async () => {
    vi.stubEnv("PC_FIXTURES", "1");
    const chosen = new URLSearchParams({ subject: SUBJECT, answers: "variants:v1.v2" });
    renderPage(`level=igcse&plan=pro&step=add-ons&${chosen}`);
    const sum = screen.getByRole("complementary", { name: "Your Pro plan" });
    // The summary shows the variants chosen, not what Pro includes (owner, 17 Dec 2026).
    await waitFor(() => expect(sum.querySelector(".spcw-sum__variants")).toHaveTextContent(/^Study resources for Variant 1, Variant 2$/));
    expect(within(sum).queryByRole("list", { name: "Included in your plan" })).toBeNull();
    // What Pro includes is still set up, never charged.
    const items = includedAt(`plan=pro&level=igcse&${chosen}`);
    expect(productsOf(items)).toEqual([
      "Mathematics 0580 Compiled Past Papers",
      "Mathematics 0580 Topical Past Papers",
      "Mathematics 0580 Topical Solved Past Papers",
      "Mathematics 0580 Practice/Mock Papers",
      "Mathematics 0580 Revision Notes",
    ]);
    // Pro's topicals are the latest 5 years (owner, 17 Dec 2026), set up in both variants chosen.
    const papersInBoth = [1, 2, 3, 4].flatMap((n) => [1, 2].map((v) => `Paper ${n} · Variant ${v}`));
    expect(detailsOf(items, "Mathematics 0580 Topical Past Papers").sort()).toEqual(papersInBoth.map((paper) => `Latest 5 years · ${paper}`).sort());
    expect(detailsOf(items, "Mathematics 0580 Topical Solved Past Papers").sort()).toEqual(papersInBoth.map((paper) => `Latest 5 years · ${paper} · Basic`).sort());
    for (const item of items) expect(item).toMatchObject({ included: true, amount: null });
    // Each variant is the plan's full price again: Pro for two variants is $298.
    expect(sum.querySelector(".spcw-totals")).toHaveTextContent("Pro Student Plan · 2 variants × $149$298.00");
    expect(sum.querySelector(".spcw-totals__total")).toHaveTextContent("$298.00");
    // Nothing on sale beside it but Predicted Papers.
    for (const name of ["Compiled Past Papers", "Topical Past Papers", "Topical Solved Past Papers", "Yearly Solved Past Papers", "Practice/Mock Papers", "Revision Notes"]) expect(screen.queryByRole("region", { name })).toBeNull();
    expect(screen.getByRole("group", { name: "Choose your Predicted Papers" })).toBeInTheDocument();
  });

  it("carries the subject, its answers and the Predicted Papers into the demo checkout, works out what the plan includes there again, and refuses what the plans page wouldn't allow (PC_FIXTURES=1)", () => {
    vi.stubEnv("PC_FIXTURES", "1");
    const params = (extra: Record<string, string> = {}) =>
      new URLSearchParams({ board: "caie", level: "igcse", plan: "plus", subject: SUBJECT, answers: ANSWERS, ...extra });
    // A Predicted Papers variant: the one add-on, at its shop price (owner, 17 Dec 2026).
    const variant = fixtureVariant("v1", "pkg-basic");
    const [variantLine] = resolvePlanProducts("caie", IGCSE(), [variant]);
    const ok = planCheckoutFromParams(params({ variants: variant }), planAddonOffer);
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.snapshot.subjectName).toBe("Mathematics 0580");
      expect(ok.snapshot.lines[0]).toMatchObject({ kind: "plan", label: "Plus plan · Mathematics 0580", amount: 9900 });
      expect(ok.snapshot.lines.find((line) => line.kind === "included-variant")).toBeUndefined();
      // Each included product with the options worked out for Variant 2, never charged.
      const expected = resolvePlanProducts("caie", IGCSE(), PLAN_INCLUDES.plus).map((line) => [line.label, line.detail || null, null]);
      expect(ok.snapshot.lines.filter((line) => line.kind === "included-product").map((line) => [line.label, line.detail ?? null, line.amount])).toEqual(expected);
      const paid = ok.snapshot.lines.find((line) => line.kind === "variant")!;
      expect(paid).toMatchObject({ id: `added-${variant}`, included: false, sample: true, amount: Math.round(variantLine!.price.amount! * 100) });
      expect(ok.snapshot.total).toBe(9900 + paid.amount!);
      expect(ok.snapshot.sampleTotal).toBe(true);
    }
    // Two variants: the plan's price twice, and the included products set up in both.
    const two = planCheckoutFromParams(params({ answers: "variants:v1.v2" }), planAddonOffer);
    expect(two.ok).toBe(true);
    if (two.ok) {
      expect(two.snapshot.lines[0]).toMatchObject({ kind: "plan", amount: 19800, detail: "Study resources for Variant 1, Variant 2 · 2 × $99" });
      expect(two.snapshot.total).toBe(19800);
      const v1 = PLAN_INCLUDES.plus.map((id) => id.replace(/-v2(-|$)/, "-v1$1"));
      const both = resolvePlanProducts("caie", IGCSE(), [...new Set([...PLAN_INCLUDES.plus, ...v1])]).map((line) => line.id).sort();
      expect(two.snapshot.lines.filter((line) => line.kind === "included-product").map((line) => line.id.replace(/^includes-/, "")).sort()).toEqual(both);
    }
    // What the plan includes is never read from the link: an earlier link's included variant (marked +), set-ups
    // (`includes=`) and zone are ignored for what the subject and its answers give.
    const old = planCheckoutFromParams(params({ variants: `+${fixtureVariant("v1", "pkg-premium")}`, includes: INCLUDED.topical.join(","), zone: "2" }), planAddonOffer);
    expect(old.ok).toBe(true);
    if (old.ok) {
      expect(old.snapshot.lines.find((line) => line.kind === "included-variant")).toBeUndefined();
      expect(old.snapshot.total).toBe(9900);
    }
    // No subject, or no variants: refused, saying what is missing.
    expect(planCheckoutFromParams(params({ subject: "" }), planAddonOffer)).toMatchObject({ ok: false, reason: "Choose the subject your Plus plan covers." });
    const details = "Choose the variants and answer the questions for this subject on the Subjects step.";
    expect(planCheckoutFromParams(params({ answers: "" }), planAddonOffer)).toMatchObject({ ok: false, reason: details });
    expect(planCheckoutFromParams(params({ answers: "", variants: variant }), planAddonOffer)).toMatchObject({ ok: false, reason: details });
    // Unknown, or without the shop's lookup: refused, never dropped silently.
    expect(planCheckoutFromParams(params({ products: "nope" }), planAddonOffer)).toMatchObject({ ok: false, reason: "One of the products isn’t offered with this plan. Review your add-ons." });
    expect(planCheckoutFromParams(params({ variants: variant }))).toMatchObject({ ok: false });
    // Any other product, even one the plan doesn't include, or one it does: only Predicted Papers can be added.
    const only = "Only Predicted Papers can be added to a Student Plan. Review your add-ons.";
    expect(planCheckoutFromParams(params({ products: INCLUDED.solvedYearly[0]! }), planAddonOffer)).toMatchObject({ ok: false, reason: only });
    expect(planCheckoutFromParams(params({ products: INCLUDED.topical[0]! }), planAddonOffer)).toMatchObject({ ok: false, reason: only });
    // An unknown Predicted Papers variant is refused.
    expect(planCheckoutFromParams(params({ variants: `${variant},${PRED}~nope` }), planAddonOffer)).toMatchObject({
      ok: false,
      reason: "One of the Predicted Papers variants isn’t offered with this plan. Review your add-ons.",
    });
  });
});

describe("plans page: step 1, Student Plan", () => {
  it("asks for the exam board first, and shows no plans without one", () => {
    renderPage("", null);
    expect(screen.getByRole("heading", { level: 2, name: /Choose your exam board/ })).toBeInTheDocument();
    expect(screen.queryByRole("radiogroup", { name: "Level" })).toBeNull();
    expect(planCards()).toHaveLength(0);
  });

  it("keeps the plans one screen tall in every state, so the comparison below never moves while the board is read (QA-42)", () => {
    // With a board: the cards, inside the one-screen box under the band.
    const first = renderPage("level=igcse");
    const view = () => document.querySelector("#plans > .wrap > .spc-plans-view");
    expect(view()).not.toBeNull();
    expect(view()!.querySelectorAll(".spc-card")).toHaveLength(4);
    first.unmount();
    // Without one: the prompt, in the same box.
    window.localStorage.removeItem("pc_selected_board");
    renderPage("", null);
    expect(view()!.querySelector(".bprompt")).not.toBeNull();
    // At least one screen, and the prompt's top margin stays inside it, so the band's content never moves.
    expect(read("app/pricing/pricing.css")).toContain(".spc-plans-view { display: flow-root; min-height: 100vh; min-height: 100svh; }");
    // A plain element: a wrapper that reads the board (BoardView) makes the plans hydrate with the browser's
    // board and fail to match the server's placeholder.
    expect(read("app/pricing/page.tsx")).not.toMatch(/<BoardView\b/);
  });

  it("names the compiled product's plan benefit Bulk Downloading in the cards, the table and the questions, while the product keeps Compiled Past Papers (owner, 16 and 18 Dec 2026)", () => {
    expect(COMPILED_PAST_PAPERS_TITLE).toBe("Compiled Past Papers");
    expect(BULK_DOWNLOAD_BENEFIT).toBe("Bulk Downloading");
    renderPage("level=igcse");
    const table = screen.getByRole("table", { name: /feature by feature/ });
    expect(within(table).getByText("Bulk Downloading")).toBeInTheDocument();
    expect(within(table).queryByText("Compiled Past Papers")).toBeNull();
    const summaries = STUDENT_PLAN_TIERS.map((tier) => tier.summary);
    for (const card of planCards()) {
      // Once in each card's benefits; Go's summary names it too ("Bulk Downloading of past papers", owner, 18 Dec 2026).
      const text = summaries.reduce((all, summary) => all.replace(summary, ""), card.textContent!);
      expect(text.split("Bulk Downloading")).toHaveLength(2);
      expect(card.textContent).not.toContain("Compiled Past Papers");
    }
    expect(JSON.stringify(PLAN_FAQS)).toContain("Bulk Downloading");
    expect(JSON.stringify([STUDENT_PLAN_TIERS, PLAN_FAQS])).not.toContain("Compiled Past Papers");
    // The product, its catalogue category and its shop page keep the official name.
    expect(planCoverageRules(studentPlan("go")).find((rule) => rule.category === "compiled-past-papers")?.benefits).toEqual(["Bulk Downloading"]);
    // None of its earlier names, on the page or in the plan data; Yearly Solved Past Papers and Yearly Video Solutions keep theirs.
    const words = [document.body.textContent!, JSON.stringify([STUDENT_PLAN_TIERS, PLAN_FAQS, planComparison()])];
    for (const text of words) {
      for (const name of COMPILED_PAST_PAPERS_FORMER_NAMES) expect(text.toLowerCase()).not.toContain(name.toLowerCase());
      expect(text).toContain("Yearly Solved Past Papers");
    }
  });

  it("chooses a level by default so the plans always show, with no level buttons on the page (owner, 15 Dec 2026)", () => {
    renderPage();
    // The level is chosen from the header's Plans menu, never here.
    expect(screen.queryByRole("radiogroup", { name: "Level" })).toBeNull();
    expect(screen.queryByRole("radio")).toBeNull();
    // The board's first level, with no URL written, named by the hero's title.
    expect(screen.getByRole("heading", { level: 1, name: "O Level plans" })).toBeInTheDocument();
    expect(planCards()).toHaveLength(4);
    expect(nav.replace).not.toHaveBeenCalled();
    // No "Choose your Student Plan" block, and the level is named once (owner, 15 Dec 2026): the hero's title, not a heading above the cards.
    expect(screen.queryByText("Choose your Student Plan")).toBeNull();
    expect(screen.queryByText(/^Plans for /)).toBeNull();
    expect(screen.queryByText(/the level from the Plans menu, in the header/)).toBeNull();
    expect(screen.queryByText("Get more out of")).toBeNull();
    const hero = screen.getByRole("heading", { level: 1 });
    expect(hero).toHaveAttribute("id", PLAN_HERO_ID);
    expect(hero.querySelector(".prc-accent")).toHaveTextContent(/^O Level$/);
    expect(screen.getAllByRole("heading").filter((heading) => /O Level plans/.test(heading.textContent ?? ""))).toEqual([hero]);
    expect(read("app/pricing/pricing.css")).not.toMatch(/\.spc-(top|pick|panel__title)\b/);
    // Before the board is known (the server's HTML), the title reads "Student plans".
    const { container } = render(<h1><PlanTitleWords /></h1>);
    expect(container).toHaveTextContent(/^Student plans$/);
  });

  it("keeps the terms with the payment summary, where a plan is bought (owner, 15 Dec 2026)", () => {
    const { unmount } = renderPage("level=igcse");
    expect(screen.queryByRole("link", { name: "Terms of use" })).toBeNull();
    unmount();
    renderPage("level=igcse&plan=plus&step=review");
    const summary = screen.getByRole("complementary", { name: "Payment summary" });
    expect(within(summary).getByRole("link", { name: "Terms of use" })).toHaveAttribute("href", "/legal/terms");
    expect(within(summary).getByRole("link", { name: "handles your data" })).toHaveAttribute("href", "/legal/privacy");
  });

  it("opens on the level the student last browsed on the board", () => {
    window.localStorage.setItem("pc_recent_qualifications", JSON.stringify({ caie: "igcse" }));
    renderPage();
    expect(screen.getByRole("heading", { level: 1, name: "IGCSE plans" })).toBeInTheDocument();
    window.localStorage.removeItem("pc_recent_qualifications");
  });

  it("shows four steps with the first current, and every later one open to see before a plan is chosen (owner, 18 Dec 2026)", () => {
    renderPage("level=igcse");
    const steps = screen.getByRole("navigation", { name: "Plan steps" });
    expect(within(steps).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["1Student Plan", "2Subjects", "3Predicted Papers", "4Review & checkout"]);
    expect(within(steps).getByText("Student Plan").closest("[aria-current]")).toHaveAttribute("aria-current", "step");
    // "user should click or any time just to see the steps": each later step is a button from the start.
    expect(within(steps).getAllByRole("button").map((button) => button.textContent)).toEqual(["2Subjects", "3Predicted Papers", "4Review & checkout"]);
    fireEvent.click(within(steps).getByRole("button", { name: /Review & checkout/ }));
    expect(nav.replace).toHaveBeenLastCalledWith("/pricing?level=igcse&step=review", { scroll: false });
    // No add-ons tab or add-on cards beside the plans (owner brief, 14 Dec 2026). The comparison table below names the pass.
    expect(screen.queryByRole("tab")).toBeNull();
    expect(within(document.querySelector<HTMLElement>(".spcw")!).queryByText("AI Pro pass")).toBeNull();
  });

  it("shows the four plans by name only, with their prices, benefits and buttons", () => {
    const { container } = renderPage("level=igcse");
    const cards = planCards();
    expect(cards.map((card) => within(card).getByRole("heading", { level: 2 }).textContent)).toEqual(["Go", "Plus", "Pro", "Ultra"]);
    expect(container.textContent).not.toMatch(/PapaCambridge (Go|Plus|Pro|Ultra)\b/);
    expect(cards.map((card) => card.querySelector(".spc-card__amount")?.textContent)).toEqual(["$19", "$99", "$149", "$199"]);
    // The owner's matrix (15 Dec 2026) states no AI usage multiples, so no label or line under the price says one.
    for (const card of cards) {
      expect(card.querySelector(".spc-card__eyebrow, .spc-card__note"), card.dataset.plan).toBeNull();
      expect(card.textContent, card.dataset.plan).not.toMatch(/\b(2|5|10)x\b|Free forever|free account|Standard AI usage/);
    }
    for (const card of cards) {
      expect(card).toHaveTextContent("USD · one-time");
      expect(card).not.toHaveTextContent(/per session|per month|per year/);
      // Under the price, the exam series the plan runs through, for the board chosen (owner brief "Pricing Card Payment & Exam Access Wording", 16 Dec 2026).
      expect(card.querySelector(".spc-card__access")).toHaveTextContent("Full access through your May June 2027 CAIE exams");
    }
    expect(cards[0]).toHaveTextContent("$19USD · one-time");
    // Each card names the plan below it (owner, 16 Dec 2026), then lists its complete package.
    expect(cards.map((card) => card.querySelector(".spc-card__lead")?.textContent)).toEqual([
      "Everything in Free, and:",
      "Everything in Go, and:",
      "Everything in Plus, and:",
      "Everything in Pro, and:",
    ]);
    for (const card of cards) expect(card.textContent, card.dataset.plan).not.toMatch(/What’s included|and more/);
    // Go keeps its neutral look as the entry plan, though it now costs $19.
    expect(cards.map((card) => card.hasAttribute("data-neutral"))).toEqual([true, false, false, false]);
    expect(within(cards[0]!).getByRole("button", { name: "Get started: Go" })).toHaveClass("spc-btn--outline");
    expect(container.textContent).not.toMatch(OLD_PLANS);
  });

  it("chooses a plan and moves to the subjects step, for Go too, without starting checkout", () => {
    renderPage("level=igcse");
    const [, , , ultra] = planCards();
    fireEvent.click(within(ultra!).getByRole("button", { name: "Get started: Ultra" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/pricing?level=igcse&plan=ultra&step=subjects", { scroll: false });
    // The page shows a written URL at once; this test's URL never changes, so step 1 is drawn again: find Go again.
    const [goAgain] = planCards();
    fireEvent.click(within(goAgain!).getByRole("button", { name: "Get started: Go" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/pricing?level=igcse&plan=go&step=subjects", { scroll: false });
  });

  it("lists every benefit on each card, and links See more benefits on every card to the comparison table (owner, 15 Dec 2026)", () => {
    renderPage("level=igcse");
    const named = (card: Element, selector: string) => [...card.querySelectorAll(selector)].map((b) => b.firstChild?.textContent);
    for (const card of planCards()) {
      const tier = studentPlan(card.dataset.plan as StudentPlanTier["id"]);
      const { own, also } = planBenefits(tier);
      // The whole package, none hidden behind the table: the plan's own benefits in full, then the plans below by name.
      expect(named(card, ".spc-card__list > li b"), tier.id).toEqual(own.map((feature) => feature.name));
      expect(named(card, ".spc-card__also > li > b"), tier.id).toEqual(also.map((feature) => feature.name));
      expect(card.querySelectorAll(".spc-card__list > li b + span"), tier.id).toHaveLength(own.length);
      expect(card.querySelectorAll(".spc-card__also li span:not(.spc-sup)"), tier.id).toHaveLength(0);
      if (also.length) expect(within(card).getByRole("list", { name: "Also included" }).children, tier.id).toHaveLength(also.length);
      else expect(within(card).queryByText("Also included"), tier.id).toBeNull();
      const link = within(card).getByRole("link", { name: `See more benefits: ${tier.name}` });
      expect(link).toHaveAttribute("href", `#${COMPARE_ID}`);
      expect(link).not.toHaveAttribute("aria-expanded");
    }
    // Nothing opens in place.
    expect(screen.queryByRole("button", { name: /See (more|fewer) benefits/ })).toBeNull();
    // The link scrolls to the table and moves focus to its heading.
    const scrollIntoView = vi.fn();
    document.getElementById(COMPARE_ID)!.scrollIntoView = scrollIntoView;
    fireEvent.click(within(planCards()[3]!).getByRole("link", { name: "See more benefits: Ultra" }));
    expect(scrollIntoView).toHaveBeenCalledWith(expect.objectContaining({ block: "start" }));
    expect(document.activeElement).toBe(document.getElementById(COMPARE_HEADING_ID));
  });

  it("tags Pro as Popular and Ultra as A* Pass, drawn alike but for Ultra's crown (owner, 15 Dec 2026), and marks a chosen card by its button", () => {
    renderPage("level=igcse&plan=plus");
    const cards = planCards();
    expect(STUDENT_PLAN_TIERS.filter((tier) => tier.tag).map((tier) => [tier.id, tier.tag, tier.tagIcon])).toEqual([
      ["pro", "Popular", undefined],
      ["ultra", "A* Pass", "crown"],
    ]);
    const popular = within(cards[2]!).getByText("Popular");
    const pass = within(cards[3]!).getByText("A* Pass");
    // One class and no style of its own: the same colour, size, weight, padding and radius as Popular; only the crown differs.
    for (const tag of [popular, pass]) {
      expect(tag.className).toBe("spc-card__tag");
      expect(tag).not.toHaveAttribute("data-style");
    }
    expect(popular.querySelector("svg")).toBeNull();
    expect(pass.querySelector("svg.lucide-crown")).not.toBeNull();
    for (const card of [cards[0]!, cards[1]!]) expect(card.querySelector(".spc-card__tag")).toBeNull();
    // The comparison table's Ultra column carries the same tag, as its Pro column carries Popular.
    const table = screen.getByRole("table", { name: /feature by feature/ });
    const tableTag = within(table.querySelector('th[data-plan="ultra"]') as HTMLElement).getByText("A* Pass");
    expect(tableTag.className).toBe(within(table.querySelector('th[data-plan="pro"]') as HTMLElement).getByText("Popular").className);
    expect(tableTag.querySelector("svg.lucide-crown")).not.toBeNull();
    // The earlier larger gradient tag is gone, with its tokens.
    const tokens = readFileSync(resolve(SRC, "../../../packages/theme/src/tokens.css"), "utf8");
    expect(tokens).not.toMatch(/--plan-tag-/);
    expect(read("app/pricing/pricing.css")).not.toMatch(/flagship|spc-tag-sheen/);
    expect(within(cards[1]!).getByRole("button", { name: /Chosen/ })).toBeInTheDocument();
    expect(read("app/pricing/pricing.css")).not.toMatch(/\.spc-card\[data-chosen\]\s*\{/);
  });

  it("sets the marks, notes and line under the cards in Gemini's type, keeping every note (owner, 15 Dec 2026)", () => {
    renderPage("level=igcse");
    // Every note stays, numbered in its own column, with its label and words.
    const notes = screen.getByRole("list", { name: "Notes" });
    const items = within(notes).getAllByRole("listitem");
    expect(items).toHaveLength(PLAN_NOTES.length);
    PLAN_NOTES.forEach((note, index) => {
      expect(items[index]).toHaveAttribute("id", `plan-note-${note.n}`);
      expect(items[index]!.querySelector(".spc-notes__n")).toHaveTextContent(`${note.n}.`);
      expect(items[index]).toHaveTextContent(`${note.label}: ${note.text}`);
    });
    // A benefit's mark still links to its note (Pro's Higher AI Usage Limits to the AI usage note).
    expect(within(planCards()[2]!).getAllByRole("link", { name: "Note 1" })[0]).toHaveAttribute("href", "#plan-note-1");
    // The AI usage note states no multiples or quotas, and never calls Ultra's usage unlimited.
    expect(PLAN_NOTES[0]!.text).not.toMatch(/\b(2|5|10)x\b/);
    expect(PLAN_NOTES[0]!.text).toContain("not unlimited");
    const css = read("app/pricing/pricing.css");
    expect(css).toContain(".spc-sup { position: relative; top: -2px; margin-left: 2px; font-size: .8em; line-height: 1.4; font-weight: 600; vertical-align: top; }");
    expect(css).toMatch(/\.spc-foot \{[^}]*font-size: calc\(14px \* var\(--plan-type-k\)\); line-height: 19\.6px; font-weight: 480; text-align: center;/);
    expect(css).toMatch(/\.spc-notes \{[^}]*gap: 12px;[^}]*font-size: calc\(14px \* var\(--plan-type-k\)\); line-height: 19\.6px;/);
  });

  it("shows Ultra's whole package, its own benefits first, with no grouped summary of the lower plans (owner, 15 Dec 2026)", () => {
    // The complete-benefits brief replaces the earlier "only Ultra's own benefits": every benefit by name, not a summary.
    renderPage("level=igcse");
    const [, , pro, ultra] = planCards();
    expect(ultra!.querySelector(".spc-card__lead")).toHaveTextContent("Everything in Pro, and:");
    expect(ultra!.querySelectorAll(".spc-card__list > li")).toHaveLength(4);
    expect(ultra!.querySelectorAll(".spc-card__also > li")).toHaveLength(16);
    // No plan includes Predicted Papers (owner, 17 Dec 2026).
    for (const card of planCards()) expect(card.textContent, card.dataset.plan).not.toMatch(/Predicted Papers/);
    // Pro's card lists its topicals once, at 5 years, and Plus's at 3.
    expect(within(pro!).getByText("5 years of written solutions, grouped by syllabus topic")).toBeInTheDocument();
    expect(within(pro!).queryByText(/^3 years of/)).toBeNull();
    expect(within(planCards()[1]!).getByText("3 years of written solutions, grouped by syllabus topic")).toBeInTheDocument();
    expect(ultra!.querySelector(".spc-card__list > li b")!.firstChild?.textContent).toBe("Yearly Solved Past Papers");
    // Its AI usage benefit once: Near-Unlimited AI Usage, which Pro's card calls Higher AI Usage Limits and Plus's Enhanced AI Usage.
    expect(within(ultra!).queryByText("Enhanced AI Usage")).toBeNull();
    expect(within(ultra!).queryByText("Higher AI Usage Limits")).toBeNull();
    expect(within(ultra!).getByText("Near-Unlimited AI Usage")).toBeInTheDocument();
    expect(within(pro!).getByText("Higher AI Usage Limits")).toBeInTheDocument();
    expect(within(pro!).queryByText("Enhanced AI Usage")).toBeNull();
    expect(within(planCards()[1]!).getByText("Enhanced AI Usage")).toBeInTheDocument();
    // The comparison table still ticks both for Ultra: Ultra has higher limits than Go too.
    const row = within(screen.getByRole("table", { name: /feature by feature/ })).getByText("Enhanced AI Usage").closest("tr")!;
    expect(row.querySelectorAll("td")[3]).toHaveTextContent("Included");
    expect(read("app/pricing/pricing.css")).not.toMatch(/spc-card__(groups|inherited|count)/);
  });

  it("shows the plans for the level in the URL, as the header's Plans menu links them", () => {
    renderPage("level=as-level");
    expect(screen.getByRole("heading", { level: 1, name: "AS Level plans" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "AS Level plans" })).toBeInTheDocument();
    expect(planCards()).toHaveLength(4);
  });
});

describe("plans page: step 3, Predicted Papers beside a live preview", () => {
  const preview = (name: string) => screen.getByRole("complementary", { name: `Your ${name} plan` });

  it("offers Predicted Papers as the one add-on with every plan, and says so while their prices aren't confirmed (owner, 17 Dec 2026)", async () => {
    renderPage(`level=igcse&plan=go&step=add-ons&subject=${SUBJECT}`);
    expect(screen.getByRole("heading", { level: 2, name: "Add Predicted Papers for your subjects and aim for an A*" })).toBeInTheDocument();
    // What the plan includes is set up for the student; Predicted Papers are optional (owner, 17 Dec 2026).
    expect(screen.getByText("Each subject's plan is set up for you. Add Predicted Papers for any of your subjects if you'd like.")).toBeInTheDocument();
    for (const name of ["AI Pro pass", "AI credits", "More Predicted Paper variants", "Predicted Paper variants", "Included in your plan"]) expect(screen.queryByRole("region", { name })).toBeNull();
    expect(screen.getByRole("heading", { level: 3, name: "Predicted Papers" })).toBeInTheDocument();
    expect(await screen.findByText("The Predicted Papers variants and their prices are not confirmed yet, so none can be chosen here.")).toBeInTheDocument();
    expect(within(preview("Go")).getByText("No Predicted Papers added yet.")).toBeInTheDocument();
    expect(preview("Go").querySelector(".spcw-totals__total")).toHaveTextContent("$19");
  });

  it("shows the plan, its add-ons and the price beside them, with the plan's included features one click away, and reviews the plan, its variants and add-ons without what it includes (owner, 15, 16 and 17 Dec 2026)", () => {
    const { unmount } = renderPage("level=igcse&plan=plus&step=add-ons&variants=v1");
    const sum = preview("Plus");
    expect(within(sum).getByText("Your plan")).toBeInTheDocument();
    expect(within(sum).queryByText("Included with your plan")).toBeNull();
    // Collapsed to one line until asked for.
    const toggle = within(sum).getByRole("button", { name: /^What Plus includes · \d+ features$/ });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(within(sum).getByText("MCQ Solver").closest("ul")).not.toBeVisible();
    fireEvent.click(toggle);
    expect(within(sum).getByRole("button", { name: "Hide what Plus includes" })).toHaveAttribute("aria-expanded", "true");
    expect(within(sum).getByText("MCQ Solver")).toBeVisible();
    expect(within(sum).getByText("Your Predicted Papers")).toBeInTheDocument();
    // Discounts always have a row: none is approved, so none.
    expect(sum.querySelector(".spcw-totals")).toHaveTextContent("DiscountsNone");
    expect(sum.querySelector(".spcw-totals__total")).not.toBeNull();
    unmount();
    // The review shows the plan, its variants and add-ons: no benefits or included products (owner, 17 Dec 2026).
    vi.stubEnv("PC_FIXTURES", "1");
    renderPage(`level=igcse&plan=plus&step=review&${setUp()}`);
    expect(screen.queryByRole("region", { name: "Included benefits" })).toBeNull();
    expect(screen.queryByText("Included with your plan")).toBeNull();
    expect(screen.queryByText(/Included products|Included in your plan/)).toBeNull();
    // The plan's features stay in the page's comparison table, hidden after step 1, never in the review itself.
    const review = document.querySelector<HTMLElement>(".pcfg.spcw")!;
    expect(review).toHaveAttribute("data-step", "review");
    expect(within(review).queryByText("MCQ Solver")).toBeNull();
    const plan = screen.getByRole("region", { name: "Student Plan" });
    const row = within(plan).getByText("Included study resources").parentElement!;
    expect(row).toHaveTextContent(/^Included study resourcesVariant 2$/);
    expect(screen.getByRole("region", { name: "Predicted Papers" })).toBeInTheDocument();
  });

  it("ignores an AI Pro pass or AI credits in the URL: nothing to tick and nothing in the total", () => {
    renderPage("level=igcse&plan=go&step=add-ons&pass=1&credits=c1");
    expect(screen.queryByRole("checkbox", { name: /AI Pro pass/ })).toBeNull();
    expect(screen.queryByRole("group", { name: "AI credits · optional" })).toBeNull();
    const sum = preview("Go");
    expect(within(sum).queryByText("Unlocked through your add-ons")).toBeNull();
    expect(sum).not.toHaveTextContent(/AI Pro pass|AI credits/);
    expect(sum.querySelector(".spcw-totals__total")).toHaveTextContent("$19");
  });

  it("offers Pro and Ultra only Predicted Papers, never the AI Pro pass or the shop's other products, at $149 and $199 (owner, 17 Dec 2026)", async () => {
    const { unmount } = renderPage(`level=igcse&plan=pro&step=add-ons&subject=${SUBJECT}&pass=1`);
    expect(await screen.findByRole("heading", { level: 3, name: "Predicted Papers" })).toBeInTheDocument();
    for (const name of ["AI Pro pass", "AI credits", "More Predicted Paper variants", "Included in your plan", ...["Compiled Past Papers", "Topical Past Papers", "Topical Solved Past Papers", "Yearly Solved Past Papers", "Practice/Mock Papers", "Revision Notes"]]) expect(screen.queryByRole("region", { name })).toBeNull();
    const sum = preview("Pro");
    expect(sum.querySelector(".spcw-totals__total")).toHaveTextContent("$149");
    expect(within(sum).queryByText("Unlocked through your add-ons")).toBeNull();
    unmount();
    renderPage(`level=igcse&plan=ultra&step=add-ons&subject=${SUBJECT}&pass=1`);
    expect(screen.queryByRole("region", { name: "AI Pro pass" })).toBeNull();
    expect(screen.queryByRole("region", { name: "More Predicted Paper variants" })).toBeNull();
    expect(preview("Ultra").querySelector(".spcw-totals__total")).toHaveTextContent("$199");
  });

  it("goes back to the plans and on to the review, keeping every choice", async () => {
    // A normal build has nothing to set up, but a plan still covers a subject: chosen first, in the subjects step.
    // A link to the add-ons without one shows them only to see, with a way there (owner, 18 Dec 2026).
    const ahead = renderPage("level=igcse&plan=plus&step=add-ons&variants=v1");
    expect(await within(ahead.container).findByText("Choose your subjects first")).toBeInTheDocument();
    ahead.unmount();
    const { unmount } = renderPage("level=igcse&plan=plus&step=subjects&variants=v1");
    expect(await screen.findByRole("heading", { level: 2, name: "Choose your subjects" })).toBeInTheDocument();
    fireEvent.click(stepAction("Continue to Predicted Papers"));
    expect(nav.replace).not.toHaveBeenCalled();
    const search = screen.getByRole("searchbox", { name: "Search subjects" });
    await waitFor(() => expect(document.activeElement).toBe(search));
    expect(search).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Choose at least one subject to continue.")).toBeInTheDocument();
    unmount();
    const chosen = `level=igcse&plan=plus&step=add-ons&subject=${SUBJECT}&variants=v1`;
    renderPage(chosen);
    await waitFor(() => expect(screen.queryByText("Loading products…")).toBeNull());
    // Only Predicted Papers on this step: their options and prices aren't confirmed in a normal build, said so, and
    // nothing is chosen in their place. What Plus includes is not a card here (it is in the summary and the review).
    expect(screen.queryByRole("region", { name: "Included in your plan" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Compiled Past Papers" })).toBeNull();
    expect(screen.getByRole("heading", { level: 3, name: "Predicted Papers" })).toBeInTheDocument();
    expect(screen.getByText("The Predicted Papers variants and their prices are not confirmed yet, so none can be chosen here.")).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/nothing to set up/i);
    fireEvent.click(stepAction("Continue to review"));
    expect(nav.replace).toHaveBeenLastCalledWith(`/pricing?${chosen.replace("step=add-ons", "step=review")}`, { scroll: false });
    expect(screen.queryByRole("button", { name: "Change plan" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Back to subjects" }));
    expect(nav.replace).toHaveBeenLastCalledWith(`/pricing?${chosen.replace("step=add-ons", "step=subjects")}`, { scroll: false });
    const steps = screen.getByRole("navigation", { name: "Plan steps" });
    fireEvent.click(within(steps).getByRole("button", { name: /^Student Plan/ }));
    expect(nav.replace).toHaveBeenLastCalledWith(`/pricing?level=igcse&plan=plus&subject=${SUBJECT}&variants=v1`, { scroll: false });
    fireEvent.click(within(steps).getByRole("button", { name: /Review & checkout/ }));
    // Built on the URL just written, so the step comes back at its end.
    expect(nav.replace).toHaveBeenLastCalledWith(`/pricing?level=igcse&plan=plus&subject=${SUBJECT}&variants=v1&step=review`, { scroll: false });
  });

  it("shows Predicted Papers open, with no fold, and takes Continue to whatever is missing: the subject's variants (owner, 17 Dec 2026; PC_FIXTURES=1)", async () => {
    vi.stubEnv("PC_FIXTURES", "1");
    const { unmount } = renderPage(`level=igcse&plan=plus&step=add-ons&${setUp()}`);
    const picker = await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    // Open, with no fold: no toggle and nothing out of reach.
    const main = document.querySelector<HTMLElement>(".spcw-main")!;
    expect(main.querySelector("[aria-expanded], [inert]")).toBeNull();
    expect(screen.queryByRole("button", { name: "Predicted Papers" })).toBeNull();
    expect(within(picker).getByRole("group", { name: "Mathematics 0580 Predicted Papers: Variant" })).toBeVisible();
    // Nothing left to choose: the subject's tab shows its name only (no "Ready for checkout"), and the review can be
    // reached from the steps or with Continue.
    expect(screen.getByRole("tab", { name: /^Mathematics 0580/ })).toHaveTextContent(/^Mathematics 0580$/);
    expect(document.body).not.toHaveTextContent(/Ready for checkout/);
    expect(within(screen.getByRole("navigation", { name: "Plan steps" })).getByRole("button", { name: /Review & checkout/ })).toBeInTheDocument();
    fireEvent.click(stepAction("Continue to review"));
    expect(nav.replace).toHaveBeenLastCalledWith(`/pricing?level=igcse&plan=plus&step=review&${setUp()}`, { scroll: false });
    unmount();
    nav.replace.mockClear();

    // The subject given but not its variants: the add-ons and the review can't be reached yet. Continue says
    // what is missing and moves focus to it.
    // Each step can still be opened to see it (owner, 18 Dec 2026), and neither shows its choices yet.
    const ahead = renderPage(`level=igcse&plan=plus&step=review&${new URLSearchParams({ subject: SUBJECT })}`);
    expect(await within(ahead.container).findByText("Finish your subjects first")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Review your order" })).toBeInTheDocument();
    const aheadSteps = screen.getByRole("navigation", { name: "Plan steps" });
    // Opening a later step early marks no earlier one done: only the chosen plan is.
    expect(within(aheadSteps).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["Student Plan (done)", "2Subjects", "3Predicted Papers", "4Review & checkout"]);
    ahead.unmount();
    renderPage(`level=igcse&plan=plus&step=subjects&${new URLSearchParams({ subject: SUBJECT })}`);
    expect(await screen.findByRole("heading", { level: 2, name: "Choose your subjects" })).toBeInTheDocument();
    const steps = screen.getByRole("navigation", { name: "Plan steps" });
    expect(within(steps).getByRole("button", { name: /Review & checkout/ })).toBeInTheDocument();
    fireEvent.click(stepAction("Continue to Predicted Papers"));
    expect(nav.replace).not.toHaveBeenCalled();
    const question = document.getElementById(`plan-q-${SUBJECT}-${VARIANTS_QUESTION}`)!;
    await waitFor(() => expect(document.activeElement).toBe(question));
    expect(question).toHaveAttribute("aria-invalid", "true");
    expect(within(question).getByText("Choose at least one.")).toBeInTheDocument();
  });

  it("names Ultra's chosen variant in the summary, sets up its products for that variant, and charges a Predicted Papers variant from the link at its shop price, with no AI credits on offer (PC_FIXTURES=1)", async () => {
    vi.stubEnv("PC_FIXTURES", "1");
    const v3 = fixtureVariant("v3", "pkg-premium");
    const [line] = resolvePlanProducts("caie", planLevels("caie").find((level) => level.id === "igcse")!, [v3]);
    renderPage(`level=igcse&plan=ultra&step=add-ons&${setUp([v3])}&credits=c1`);
    const sum = preview("Ultra");
    await waitFor(() => expect(sum.querySelector(".spcw-sum__variants")).toHaveTextContent(/^Study resources for Variant 2$/));
    expect(within(sum).queryByRole("list", { name: "Included in your plan" })).toBeNull();
    // What Ultra includes is still set up for the variant, never charged.
    const items = includedAt(`plan=ultra&level=igcse&${setUp()}`);
    for (const item of items) expect(item).toMatchObject({ included: true, amount: null });
    expect(productsOf(items)).toEqual([
      "Mathematics 0580 Compiled Past Papers",
      "Mathematics 0580 Topical Past Papers",
      "Mathematics 0580 Topical Solved Past Papers",
      "Mathematics 0580 Yearly Solved Past Papers",
      "Mathematics 0580 Practice/Mock Papers",
      "Mathematics 0580 Revision Notes",
    ]);
    // Ultra's topicals are the latest 5 years; its Yearly Solved the latest 3.
    expect(detailsOf(items, "Mathematics 0580 Topical Solved Past Papers")).toEqual([1, 2, 3, 4].map((n) => `Latest 5 years · Paper ${n} · Variant 2 · Basic`));
    expect(detailsOf(items, "Mathematics 0580 Yearly Solved Past Papers")).toEqual([1, 2, 3, 4].map((n) => `Latest 5 years · Paper ${n} · Variant 2 · Basic`));
    expect(screen.queryByRole("region", { name: "More Predicted Paper variants" })).toBeNull();
    // Sample credit packs exist in this build, but credits are not an add-on here (owner, 15 Dec 2026).
    expect(screen.queryByRole("group", { name: "AI credits · optional" })).toBeNull();
    expect(sum).not.toHaveTextContent(/AI credits/);
    // The variant in the link is a Predicted Papers add-on, charged at its full shop price on top of Ultra's $199.
    const cart = within(sum).getByRole("list", { name: "Your Predicted Papers" });
    expect(cart.querySelector(".spcw-line")).toHaveTextContent(/^Mathematics 0580\b/);
    expect(cart).toHaveTextContent(`$${line!.price.amount!.toFixed(2)}`);
    expect(sum.querySelector(".spcw-totals__total")).toHaveTextContent(`$${(199 + line!.price.amount!).toFixed(2)}`);
  });

  it("ignores an earlier link's zone, and sets up each plan's products for the variants the student chose, chosen by no one else (owner, 17 Dec 2026; PC_FIXTURES=1)", async () => {
    vi.stubEnv("PC_FIXTURES", "1");
    // Variant 1 chosen; the old `zone=2` is ignored: the summary names Variant 1, with nothing to choose there.
    const link = new URLSearchParams({ zone: "2", subject: SUBJECT, answers: "variants:v1" });
    renderPage(`level=igcse&plan=pro&step=add-ons&${link}`);
    const sum = preview("Pro");
    await waitFor(() => expect(sum.querySelector(".spcw-sum__variants")).toHaveTextContent(/^Study resources for Variant 1$/));
    expect(within(sum).queryByRole("list", { name: "Included in your plan" })).toBeNull();
    expect(within(sum).queryAllByRole("radio")).toEqual([]);
    expect(within(sum).queryAllByRole("combobox")).toEqual([]);
    // Pro's products are set up for Variant 1 only.
    const lines = includedAt(`plan=pro&level=igcse&${link}`);
    expect(detailsOf(lines, "Mathematics 0580 Compiled Past Papers")).toEqual([1, 2, 3, 4].map((n) => `Latest 10 years · Paper ${n} · Variant 1`));
    for (const line of lines) expect(line.detail ?? "").not.toMatch(/Variant 2/);
    expect(screen.queryByRole("combobox", { name: /zone/i })).toBeNull();
    expect(sum.querySelector(".spcw-totals__total")).toHaveTextContent("$149.00");
  });
});

describe("plans page: step 3, review & checkout", () => {
  it("reviews a paid plan with its board, level, access and add-ons, and starts no checkout", () => {
    // An AI Pro pass left in the URL is never reviewed or charged (owner, 15 Dec 2026).
    const { container } = renderPage("level=as-and-a-level&plan=plus&step=review&pass=1");
    expect(screen.getByRole("heading", { level: 2, name: "Review your order" })).toBeInTheDocument();
    const plan = screen.getByRole("region", { name: "Student Plan" });
    for (const text of ["Plus", "CAIE", "Both AS & A Level", "$99 USD · one-time", "Until 30 June 2027, no automatic renewal"]) expect(plan).toHaveTextContent(text);
    const addons = screen.getByRole("region", { name: "Predicted Papers" });
    expect(addons).not.toHaveTextContent(/AI Pro pass|AI credits/);
    const pay = screen.getByRole("complementary", { name: "Payment summary" });
    expect(pay.querySelector(".spcw-totals__total")).toHaveTextContent("$99");
    expect(within(pay).getByRole("button", { name: "Proceed to checkout" })).toBeDisabled();
    expect(pay).toHaveTextContent(PRICING_AVAILABILITY);
    expect(container.textContent).toContain(PRICING_PAYMENT);
  });

  it("reviews Go at $19 like the other plans, a one-time payment (owner, 16 Dec 2026)", () => {
    renderPage("level=o-level&plan=go&step=review");
    const pay = screen.getByRole("complementary", { name: "Payment summary" });
    expect(pay.querySelector(".spcw-totals__total")).toHaveTextContent("$19");
    expect(within(pay).getByRole("button", { name: "Proceed to checkout" })).toBeDisabled();
    expect(within(pay).queryByRole("link", { name: /free account/ })).toBeNull();
    expect(pay).toHaveTextContent("One-time payment · no automatic renewal.");
    expect(pay).not.toHaveTextContent(/not set yet|per session/);
    const plan = screen.getByRole("region", { name: "Student Plan" });
    expect(plan).toHaveTextContent("$19 USD · one-time");
    expect(plan).toHaveTextContent("AccessUntil 30 June 2027, no automatic renewal");
    expect(plan).not.toHaveTextContent(/Free with|per session|Not set yet/);
  });

  it("goes back to change the plan or the add-ons", () => {
    renderPage("level=igcse&plan=pro&step=review");
    fireEvent.click(screen.getByRole("button", { name: "Change Predicted Papers" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/pricing?level=igcse&plan=pro&step=add-ons", { scroll: false });
    fireEvent.click(screen.getByRole("button", { name: "Change plan" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/pricing?level=igcse&plan=pro", { scroll: false });
  });
});

describe("plans page: comparison table (owner brief, 15 Dec 2026)", () => {
  const rowsOf = (comparison: PlanComparison) => comparison.categories.flatMap((category) => category.rows);
  const rowNamed = (comparison: PlanComparison, name: string) => rowsOf(comparison).find((row) => row.name === name)!;

  it("compares every benefit the plans include, each once, and adds none", () => {
    expect(new Set(COMPARED_NAMES).size).toBe(COMPARED_NAMES.length);
    expect([...COMPARED_NAMES].sort()).toEqual([...new Set(STUDENT_PLAN_TIERS.flatMap((tier) => tier.includes))].sort());
    // The owner's matrix (15 Dec 2026): its four categories and rows, in its order, but Ad-Free directly under Revision Notes as on
    // Go's card (owner brief, 18 Dec 2026). No Predicted Papers row: no plan includes them (owner, 17 Dec 2026).
    expect(planComparison().categories.map((category) => [category.title, category.rows.map((row) => row.name)])).toEqual([
      [
        "Past papers & exam practice",
        ["Bulk Downloading", "Topical Past Papers", "Topical Solved Past Papers", "Yearly Solved Past Papers", "Practice/Mock Papers"],
      ],
      ["Video courses", ["Full Syllabus Video Courses", "Topical Solved Past Papers Video Courses", "Yearly Solved Past Papers Video Courses"]],
      [
        "Study resources",
        [
          "Revision Notes",
          "Ad-Free Study Experience",
          "Write Papers Online",
          "Full Featured Annotation",
          "MCQ Solver",
          "Mark My Answers",
          "Study Assistant",
          "Track Your Progress",
          "Parent / Guardian Dashboard",
        ],
      ],
      ["AI tools", ["AI Instructor 24/7 Calling", "Enhanced AI Usage", "Higher AI Usage Limits", "Ultra AI Reasoning", "Near-Unlimited AI Usage"]],
    ]);
    // The old matrix's rows are gone: no AI usage multiples, AI answer marking, payment or access rows.
    expect(JSON.stringify(planComparison())).not.toMatch(/AI answer marking|"AI usage"|\b(2|5|10)x\b|Until 30 June|Crash Courses|Answer Paper Checking/);
  });

  it("marks a benefit included exactly where the plan includes it, and shows no AI Pro pass or AI credits add-on", () => {
    const comparison = planComparison();
    for (const name of COMPARED_NAMES) {
      for (const tier of STUDENT_PLAN_TIERS) {
        expect(rowNamed(comparison, name).cells[tier.id].kind === "included", `${name} on ${tier.name}`).toBe(tier.includes.includes(name));
      }
    }
    // No add-on in the plans journey (owner, 17 Dec 2026): no AI Pro pass, AI credits or Predicted Papers anywhere.
    expect(rowsOf(comparison).some((row) => Object.values(row.cells).some((cell) => cell.kind === "add-on"))).toBe(false);
    expect(JSON.stringify(comparison)).not.toMatch(/Predicted Papers/);
    expect(JSON.stringify(comparison)).not.toMatch(/AI Pro pass|AI credits/);
    const included = (name: string) => STUDENT_PLAN_TIERS.filter((tier) => rowNamed(comparison, name).cells[tier.id].kind === "included").map((tier) => tier.id);
    expect(included("Parent / Guardian Dashboard")).toEqual(["go", "plus", "pro", "ultra"]);
    expect(included("Ad-Free Study Experience")).toEqual(["go", "plus", "pro", "ultra"]);
    expect(included("Mark My Answers")).toEqual(["go", "plus", "pro", "ultra"]);
    expect(included("Full Syllabus Video Courses")).toEqual(["plus", "pro", "ultra"]);
    expect(included("Topical Solved Past Papers")).toEqual(["plus", "pro", "ultra"]);
    expect(included("Enhanced AI Usage")).toEqual(["plus", "pro", "ultra"]);
    // Practice/Mock Papers, AI Instructor 24/7 Calling and Higher AI Usage Limits start at Pro (owner, 17 Dec 2026).
    expect(included("AI Instructor 24/7 Calling")).toEqual(["pro", "ultra"]);
    expect(included("Practice/Mock Papers")).toEqual(["pro", "ultra"]);
    expect(included("Higher AI Usage Limits")).toEqual(["pro", "ultra"]);
    expect(included("Yearly Solved Past Papers")).toEqual(["ultra"]);
    expect(included("Yearly Solved Past Papers Video Courses")).toEqual(["ultra"]);
    // The topicals say each plan's years: 3 on Plus, 5 on Pro and Ultra (owner, 17 Dec 2026), and the row's detail names none.
    for (const name of TOPICAL_BENEFITS) {
      expect(rowNamed(comparison, name).cells, name).toEqual({ go: { kind: "none" }, plus: { kind: "included", label: "3 years" }, pro: { kind: "included", label: "5 years" }, ultra: { kind: "included", label: "5 years" } });
      expect(rowNamed(comparison, name).detail, name).not.toMatch(/\d+ years/);
    }
    expect(rowNamed(comparison, "Topical Solved Past Papers").detail).toBe("Written solutions, grouped by syllabus topic");
    expect(included("Near-Unlimited AI Usage")).toEqual(["ultra"]);
    expect(included("Ultra AI Reasoning")).toEqual(["ultra"]);
    expect(rowNamed(comparison, "Practice/Mock Papers").cells.go).toEqual({ kind: "none" });
  });

  it("shows a dash where a plan doesn't include a benefit, even where part of it is free to everyone (owner, 16 Dec 2026)", () => {
    // Topical Past Papers is "not in Go" (owner, 16 Dec 2026), not the "Limited free" of 15 Dec 2026.
    expect(rowNamed(planComparison(), "Topical Past Papers").cells.go).toEqual({ kind: "none" });
    expect(rowNamed(planComparison(), "Topical Solved Past Papers").cells.go).toEqual({ kind: "none" });
    expect(rowNamed(planComparison(), "Bulk Downloading").cells.go).toEqual({ kind: "included" });
    const kinds = new Set(planComparison().categories.flatMap((category) => category.rows.flatMap((row) => Object.values(row.cells).map((cell) => cell.kind))));
    expect([...kinds].sort()).toEqual(["included", "none"]);
  });

  it("sits under the plans, with the same prices and the board and level, and folds a category away", () => {
    renderPage("level=igcse");
    expect(screen.getByRole("heading", { level: 2, name: "Compare Student Plans" })).toHaveAttribute("id", COMPARE_HEADING_ID);
    expect(screen.getByText(/^Comparing /)).toHaveTextContent("Comparing CAIE IGCSE plans");
    const table = screen.getByRole("table", { name: /feature by feature/ });
    const headers = within(table).getAllByRole("columnheader");
    expect(headers).toHaveLength(5);
    expect(headers.slice(1).map((header) => header.querySelector(".spc-cmp__price b")?.textContent)).toEqual(
      planCards().map((card) => card.querySelector(".spc-card__amount")?.textContent),
    );
    expect(within(headers[3]!).getByText("Popular")).toBeInTheDocument();
    // The link under the plans points at the table.
    expect(screen.getByRole("link", { name: "Compare all features" })).toHaveAttribute("href", `#${COMPARE_ID}`);
    expect(document.getElementById(COMPARE_ID)).toContainElement(table);
    // Every category starts open and folds on its own.
    const toggle = within(table).getByRole("button", { name: "Study resources" });
    const row = within(table).getByText("MCQ Solver").closest("tr")!;
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(row).toBeVisible();
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(row).not.toBeVisible();
    for (const id of toggle.getAttribute("aria-controls")!.split(" ")) expect(document.getElementById(id)).toHaveAttribute("hidden");
    expect(within(table).getByRole("button", { name: "AI tools" })).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(toggle);
    expect(row).toBeVisible();
  });

  it("names every cell for screen readers, and says plainly what isn't included", () => {
    renderPage("level=igcse");
    const table = screen.getByRole("table", { name: /feature by feature/ });
    const mock = within(table).getByText("Practice/Mock Papers").closest("tr")!;
    const cells = within(mock).getAllByRole("cell");
    expect(cells.map((cell) => cell.textContent)).toEqual(["–Not included", "–Not included", "Included", "Included"]);
    const topical = within(table).getByText("Topical Past Papers").closest("tr")!;
    expect(within(topical).getAllByRole("cell").map((cell) => cell.textContent)).toEqual(["–Not included", "Included3 years", "Included5 years", "Included5 years"]);
    expect(within(table).queryByText("Predicted Papers")).toBeNull();
    expect(within(table).queryByText("AI answer marking")).toBeNull();
    // Every plan column heads with the plan's own price and payment words, Go's $19 too.
    const headers = within(table).getAllByRole("columnheader").slice(1);
    expect(headers.map((header) => header.textContent)).toEqual([
      expect.stringContaining("$19 USD · one-time"),
      expect.stringContaining("$99 USD · one-time"),
      expect.stringContaining("$149 USD · one-time"),
      expect.stringContaining("$199 USD · one-time"),
    ]);
  });
});

describe("plans page: wording", () => {
  it("answers from the pricing reference, with honest wording and metadata", () => {
    const { container } = renderPage("level=igcse&plan=ultra");
    for (const faq of PLAN_FAQS) expect(screen.getByRole("button", { name: faq.q })).toHaveAttribute("aria-expanded", "false");
    const outsideFaq = container.cloneNode(true) as HTMLElement;
    outsideFaq.querySelector("#faq")?.remove();
    // The one monthly figure the owner asked for (brief, 19 Dec 2026): "Equivalent to $14.14/month" under each one-time
    // price, display only (plan-monthly-equivalent.test.tsx). Exactly that line and nothing else is set aside.
    for (const line of outsideFaq.querySelectorAll(".spc-card__monthly")) {
      expect(line.textContent).toMatch(/^Equivalent to \$\d+\.\d{2}\/month a month$/);
      line.remove();
    }
    expect(outsideFaq.textContent).not.toMatch(RECURRING);
    expect(container.textContent).not.toMatch(TRIAL);
    expect(container.textContent).not.toMatch(CLAIMS);
    expect(container.textContent).not.toMatch(/\bpacks?\b/i);
    expect(metadata.description).toMatch(/Go, Plus, Pro and Ultra/);
    expect(metadata.description).not.toMatch(OLD_PLANS);
    expect(metadata).not.toHaveProperty("robots");
    // Every plan a one-time payment (owner, 16 Dec 2026); no free Go and no AI multiples anywhere.
    expect(metadata.description).toContain("Go, Plus, Pro and Ultra, each a one-time payment with no automatic renewal.");
    expect(metadata.description).not.toMatch(/free with an account/i);
    const words = JSON.stringify([PLAN_FAQS, PLAN_NOTES]);
    expect(words).not.toMatch(/\b(2|5|10)x\b|twice|five times|ten times|Flash Cards|Crash Courses|AI Voice Calling|AI Speak/);
    expect(PLAN_FAQS.find((faq) => faq.id === "subscription")!.a).toMatch(/^No\. Each Student Plan is a one-time payment/);
    expect(container.textContent).not.toMatch(/Free forever|free with a PapaCambridge account/i);
  });

  it("never mentions the AI Pro pass or AI credits: not in the notes, the questions or anywhere on the page (owner, 15 Dec 2026)", () => {
    const NOT_SOLD = /AI Pro pass|AI credits|\bcredits?\b/i;
    expect(JSON.stringify(PLAN_NOTES)).not.toMatch(NOT_SOLD);
    expect(JSON.stringify(PLAN_FAQS)).not.toMatch(NOT_SOLD);
    expect(PLAN_FAQS.some((faq) => faq.id === "ai-pro-pass")).toBe(false);
    for (const query of ["level=igcse", "level=igcse&plan=go&step=add-ons&pass=1&credits=c1", "level=igcse&plan=plus&step=review&pass=1"]) {
      const { container, unmount } = renderPage(query);
      expect(container.textContent, query).not.toMatch(NOT_SOLD);
      unmount();
    }
  });

  it("colours each benefit icon by its kind, the same in the cards, the table and step 2, with one thick stroke (owner briefs, 15 Dec 2026)", () => {
    const toneOf = (row: Element) => [...row.querySelector("svg.spc-ic")!.classList].find((name) => name.startsWith("spc-ic--"));
    renderPage("level=igcse");
    const cardRow = (plan: string, name: string) => [...document.querySelectorAll(`.spc-card[data-plan="${plan}"] .spc-card__list li`)].find((li) => li.querySelector("b")?.firstChild?.textContent === name)!;
    // By kind (Gemini-style mixed colours, brought back in place of the covers' colours, owner, 15 Dec 2026):
    // papers and study tools blue, video cyan, AI violet, marking, grades and progress teal, Predicted Papers and access amber.
    // The benefits that are shop categories take the category's own icon and colour instead (tested below).
    for (const [plan, name] of [["go", "Write Papers Online"], ["go", "Full Featured Annotation"]] as const) {
      expect(toneOf(cardRow(plan, name)), name).toBe("spc-ic--paper");
    }
    expect(toneOf(cardRow("plus", "Full Syllabus Video Courses"))).toBe("spc-ic--media");
    expect(toneOf(cardRow("pro", "Topical Solved Past Papers Video Courses"))).toBe("spc-ic--media");
    expect(toneOf(cardRow("ultra", "Yearly Solved Past Papers Video Courses"))).toBe("spc-ic--media");
    expect(toneOf(cardRow("go", "Study Assistant"))).toBe("spc-ic--ai");
    expect(toneOf(cardRow("go", "Track Your Progress"))).toBe("spc-ic--ai");
    expect(toneOf(cardRow("pro", "AI Instructor 24/7 Calling"))).toBe("spc-ic--ai");
    expect(toneOf(cardRow("ultra", "Ultra AI Reasoning"))).toBe("spc-ic--ai");
    expect(toneOf(cardRow("go", "MCQ Solver"))).toBe("spc-ic--check");
    expect(toneOf(cardRow("go", "Mark My Answers"))).toBe("spc-ic--check");
    expect(toneOf(cardRow("go", "Parent / Guardian Dashboard"))).toBe("spc-ic--check");
    // Every card mixes kinds; no icon is left uncoloured (a kind's colour, or a shop category's).
    for (const card of planCards()) {
      const tones = new Set([...card.querySelectorAll(".spc-card__list svg")].map((svg) => [...svg.classList].find((name) => name.startsWith("spc-ic--") || name.startsWith("cover-mark--"))));
      expect(tones.has(undefined), card.dataset.plan).toBe(false);
      expect(tones.size, card.dataset.plan).toBeGreaterThanOrEqual(2);
    }
    // Every icon on the page draws with one thicker stroke: the cards' own icons say so, and the route stylesheet sets it for the rest.
    for (const svg of document.querySelectorAll(".spc-card svg")) expect(svg.getAttribute("stroke-width")).toBe(String(PLAN_ICON_STROKE));
    expect(read("app/pricing/pricing.css")).toContain(`.prc svg.lucide { stroke-width: ${PLAN_ICON_STROKE}; }`);
    // The card text matches Gemini's (owner, 15 Dec 2026): Gemini's px × .961 for Plus Jakarta Sans's taller capitals, its 500 drawn
    // at 600 and its 400 at 480 for the same stroke, on Gemini's line heights; nothing left at the earlier 34/17/40/19 scale.
    const css = read("app/pricing/pricing.css");
    expect(css).toContain(".prc { --plan-type-k: .961; }");
    for (const rule of [
      /\.spc-card__title \{[^}]*font-size: calc\(32px \* var\(--plan-type-k\)\); line-height: 38\.4px; font-weight: 600;/,
      /\.spc-card__desc \{[^}]*font-size: calc\(16px \* var\(--plan-type-k\)\); line-height: 23\.2px; font-weight: 480;/,
      /\.spc-card__amount \{[^}]*font-size: calc\(36px \* var\(--plan-type-k\)\); line-height: 39\.6px; font-weight: 600;/,
      /\.spc-btn \{[^}]*font-size: calc\(18px \* var\(--plan-type-k\)\); line-height: 27px; font-weight: 600;/,
      /\.spc-card__list b \{[^}]*font-size: calc\(16px \* var\(--plan-type-k\)\); line-height: 22\.4px; font-weight: 600;/,
    ]) expect(css).toMatch(rule);
    expect(css).not.toMatch(/\.spc-card__(title|desc|amount)[^{]*\{[^}]*font-size: (34|17|40)px/);
    // The table's rows read the same colours.
    const table = screen.getByRole("table", { name: /feature by feature/ });
    expect(toneOf(within(table).getByText("Full Syllabus Video Courses").closest("th, td")!)).toBe("spc-ic--media");
    expect(toneOf(within(table).getByText("Write Papers Online").closest("th, td")!)).toBe("spc-ic--paper");
    // Every icon has a kind, and every kind a token in both themes, never a colour value in the route stylesheet.
    expect(Object.keys(PLAN_ICON_TONE).length).toBeGreaterThan(0);
    const tokens = readFileSync(resolve(SRC, "../../../packages/theme/src/tokens.css"), "utf8");
    expect(new Set(Object.values(PLAN_ICON_TONE))).toEqual(new Set(["paper", "media", "ai", "check", "addon"]));
    // The earlier mixed colours, light then dark; nothing left from the covers' colours.
    for (const value of ["--plan-ic-paper: var(--accent);", "--plan-ic-media: #0891b2;", "--plan-ic-ai: #7c3aed;", "--plan-ic-check: #0d9488;", "--plan-ic-addon: #d97706;"]) expect(tokens).toContain(value);
    for (const value of ["--plan-ic-media: #22d3ee;", "--plan-ic-ai: #a78bfa;", "--plan-ic-check: #2dd4bf;", "--plan-ic-addon: #fbbf24;"]) expect(tokens).toContain(value);
    expect(tokens).not.toMatch(/--plan-ic-(practice|topical|solved|predicted|compiled|notes):/);
    expect(read("app/pricing/pricing.css")).not.toMatch(/spc-ic--(practice|topical|solved|predicted|compiled|notes)\b/);
    for (const tone of new Set(Object.values(PLAN_ICON_TONE))) {
      expect(tokens.match(new RegExp(`--plan-ic-${tone}:`, "g")) ?? [], tone).toHaveLength(2);
      expect(read("app/pricing/pricing.css")).toContain(`.spc-ic--${tone} { color: var(--plan-ic-${tone}); }`);
    }
  });

  it("draws every benefit that is a shop category with the shop's own icon and cover colour, in the cards and the table (owner, 15 Dec 2026)", () => {
    // The owner: "all icons in our pricing page which are product categories have those product color icon".
    const shopGlyph = (type: ProductType) => {
      const { container, unmount } = render(createElement(PACK_ICONS[type]!));
      const glyph = container.querySelector("svg")!.innerHTML;
      unmount();
      return glyph;
    };
    const expectCategory = (svg: Element | null, type: ProductType, where: string) => {
      expect(svg, where).not.toBeNull();
      expect(svg!.getAttribute("data-category"), where).toBe(type);
      expect([...svg!.classList], where).toContain(`cover-mark--${type}`);
      expect([...svg!.classList].some((name) => name.startsWith("spc-ic--")), where).toBe(false);
      expect(svg!.innerHTML, where).toBe(shopGlyph(type));
    };
    const CATEGORY_BENEFITS: readonly (readonly [string, ProductType])[] = [
      [BULK_DOWNLOAD_BENEFIT, "compiled-past-papers"],
      ["Topical Past Papers", "topical-papers"],
      ["Topical Solved Past Papers", "topical-solved-papers"],
      ["Yearly Solved Past Papers", "yearly-solved-papers"],
      ["Practice/Mock Papers", "practice-papers"],
      // "Revision Notes" is the plans' name for the Revision Notes product (owner, 14 and 18 Dec 2026).
      ["Revision Notes", "notes-and-books"],
    ];
    renderPage("level=igcse");
    // The cards: every card that lists one of these benefits.
    let seen = 0;
    for (const card of planCards()) {
      for (const li of card.querySelectorAll(".spc-card__benefits li")) {
        const name = li.querySelector("b")?.firstChild?.textContent ?? "";
        const type = CATEGORY_BENEFITS.find(([benefit]) => benefit === name)?.[1];
        if (type) {
          expectCategory(li.querySelector("svg"), type, `${card.dataset.plan} ${name}`);
          seen += 1;
        } else {
          expect(li.querySelector("svg")!.hasAttribute("data-category"), name).toBe(false);
        }
      }
    }
    expect(seen).toBe(17); // Go 2, Plus 4, Pro 5, Ultra 6: every card lists its whole package
    // The table: the same rows.
    const table = screen.getByRole("table", { name: /feature by feature/ });
    for (const [name, type] of CATEGORY_BENEFITS) {
      expectCategory(within(table).getByText(name).closest("th")!.querySelector("svg"), type, `table ${name}`);
    }
    // A row sold on its own as a product is drawn as that product's category.
    for (const row of planComparison().categories.flatMap((category) => category.rows)) {
      if (row.soldAs) expect(row.icon, row.name).toBe(row.soldAs.type);
    }
    // The colours: one class per category, beside the covers' own, reading the theme's `--cover-mark-*`.
    const covers = read("app/covers.css");
    const tokens = readFileSync(resolve(SRC, "../../../packages/theme/src/tokens.css"), "utf8");
    const short = (type: string) => (type === "notes-and-books" ? "notes" : type.replace(/-past-papers$|-papers$/, ""));
    const [light, dark] = [tokens.slice(0, tokens.indexOf('[data-theme="dark"]')), tokens.slice(tokens.indexOf('[data-theme="dark"]'))];
    const hex = (block: string, name: string): string => {
      const value = block.match(new RegExp(`${name}: ([^;]+);`))?.[1] ?? light.match(new RegExp(`${name}: ([^;]+);`))![1]!;
      const ref = value.match(/^var\((--[a-z-]+)\)$/);
      return ref ? hex(block, ref[1]!) : value;
    };
    const lum = (value: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const ratio = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
    for (const type of Object.keys(PACK_ICONS)) {
      expect(covers, type).toContain(`.cover-mark--${type} { color: var(--cover-mark-${short(type)}); }`);
      // Light: the cover colour itself (notes: the cover's navy ink); dark: the same hue lighter (notes: the cream cover).
      expect(light, type).toContain(`--cover-mark-${short(type)}: var(--cover-${type === "notes-and-books" ? "ink-notes" : short(type)});`);
      expect(ratio(hex(light, `--cover-mark-${short(type)}`), hex(light, "--card")), `light ${type}`).toBeGreaterThanOrEqual(3);
      expect(ratio(hex(dark, `--cover-mark-${short(type)}`), hex(dark, "--card")), `dark ${type}`).toBeGreaterThanOrEqual(3);
    }
    expect(dark).toContain("--cover-mark-notes: var(--cover-notes);");
    // No second copy of the categories' glyphs or colours in the plans' own data or stylesheet.
    expect(read("app/pricing/pricing.css")).not.toMatch(/cover-mark|--cover-/);
  });

  it("keeps colours in theme tokens: no colour values in the route stylesheet", () => {
    const css = read("app/pricing/pricing.css");
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|oklch\(/i);
    expect(css).toMatch(/prefers-reduced-motion: reduce/);
  });
});
