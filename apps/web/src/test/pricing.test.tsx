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
  PREDICTED_DEPTH,
  planLevels,
  planCoverKind,
  quoteReady,
  setupComplete,
  addonsOpen,
  answersFromParam,
  answersToParam,
  zoneFromParam,
  planCoverageRules,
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
} from "@/data/student-plans";
import { getQualifications } from "@/data/curriculum";
import { EXAM_BOARDS } from "@/data/boards";
import { COMPILED_PAST_PAPERS_FORMER_NAMES, COMPILED_PAST_PAPERS_TITLE } from "@/data/compiled-past-papers";
import { PLAN_ICON_STROKE } from "@/components/pricing/plan-cards";
import { PACK_ICONS } from "@/components/products/pack-icons";
import { getProducts, productConfiguration, type ProductType } from "@/data/products";
import { PLAN_HERO_ID, PlanTitleWords } from "@/components/pricing/plan-configurator";
import { COMPARE_HEADING_ID, COMPARE_ID, COMPARED_NAMES, planComparison, type PlanComparison } from "@/data/plan-comparison";
import { planAddonCatalogue, planAddonOffer, planPredictedCatalogue, predictedIncludable, resolvePlanProducts } from "@/lib/plan-addons";
import { planCheckoutFromParams } from "@/lib/plan-checkout";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createElement } from "react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { chooseOption } from "./select-helpers";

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
 * the plan includes for the subject, if any: worked out from the subject and its zone (lib/plan-included.ts), never
 * chosen by the student (owner brief "Simplify Student Plan Checkout", 17 Dec 2026).
 */
const offerFor = (plan: PlanId, extra: readonly PlanProductAddon[] = [], included: string | null = null) => ({
  lines: [pred("v1", PKG[plan], 25), pred("v2", PKG[plan], 25), pred("v3", PKG[plan], 30), ...extra],
  subjects: [SUBJECT],
  included: included ? [included] : [],
});
/** The real fixture shop lines for IGCSE Mathematics 0580 Predicted Papers, May/June 2027 (PC_FIXTURES=1). */
const fixtureVariant = (variant: "v1" | "v2" | "v3" | "all", pkg: Pkg) => `${PRED}~0580-pred-2027-may-jun-${variant}-${pkg}`;
/** The add-ons step's cards in a group ("Included in your plan", "Optional add-ons"), by name; and one card's fold button. */
const cardNames = (group: string) => within(screen.getByRole("region", { name: group })).getAllByRole("heading", { level: 4 }).map((heading) => heading.textContent);
const cardToggle = (name: string) => within(screen.getByRole("region", { name })).getByRole("button", { name });
/** A sample IGCSE Mathematics 0580 shop line id (PC_FIXTURES=1): its product, and its variation where it has options. */
const m0580 = (product: string, variation?: string) => `caie-igcse-mathematics-0580-${product}${variation ? `~0580-${variation}` : ""}`;
/**
 * The sample zone and answer for IGCSE Mathematics 0580 (data/plan-zone-fixtures.ts, PC_FIXTURES=1): Zone 1 sits
 * Variant 2, and the Extended tier Papers 2 and 4. Every plan's past paper products are then set up for those
 * papers and that variant, the latest 3 years, and its Predicted Papers for Variant 2 at its own package.
 */
const ZONE = "1";
const ANSWERS = "tier:extended";
const INCLUDED = {
  compiled: [m0580("compiled-past-papers", "yr-y3-p2-v2"), m0580("compiled-past-papers", "yr-y3-p4-v2")],
  topical: [m0580("topical-papers", "top-y3-p2-v2"), m0580("topical-papers", "top-y3-p4-v2")],
  solvedTopical: [m0580("solved-papers", "sol-topical-y3-p2-v2-pkg-basic"), m0580("solved-papers", "sol-topical-y3-p4-v2-pkg-basic")],
  solvedYearly: [m0580("solved-papers", "sol-yearly-y3-p2-v2-pkg-basic"), m0580("solved-papers", "sol-yearly-y3-p4-v2-pkg-basic")],
  practice: [m0580("practice-papers")],
  notes: [m0580("notes-and-books")],
};
/** What each plan includes for Mathematics 0580 in Zone 1, Extended, as the quote lists it (never in a link). */
const PLAN_INCLUDES: Record<PlanId, readonly string[]> = {
  go: [...INCLUDED.compiled, ...INCLUDED.notes],
  plus: [...INCLUDED.compiled, ...INCLUDED.topical, ...INCLUDED.notes],
  pro: [...INCLUDED.compiled, ...INCLUDED.topical, ...INCLUDED.solvedTopical, ...INCLUDED.practice, ...INCLUDED.notes],
  ultra: [...INCLUDED.compiled, ...INCLUDED.topical, ...INCLUDED.solvedTopical, ...INCLUDED.solvedYearly, ...INCLUDED.practice, ...INCLUDED.notes],
};
/** A plan's link for IGCSE Mathematics 0580 in the sample Zone 1, Extended, with any paid variants: what it includes is never in it. */
const setUp = (more: readonly string[] = []) =>
  new URLSearchParams({ zone: ZONE, subject: SUBJECT, answers: ANSWERS, ...(more.length ? { variants: more.join(",") } : {}) }).toString();
/** A copy of a plan at another price, to check the arithmetic and a missing price. */
const priced = (tier: StudentPlanTier, amount: number | null): StudentPlanTier => ({ ...tier, price: amount === null ? { amount: null, currency: null } : usd(amount) });
/** The four plan cards (the AI add-ons tab has its own cards). */
const planCards = () => [...document.querySelectorAll<HTMLElement>(".spc-card[data-plan]")];
/** A copy of a plan offering Predicted Papers another way: no plan includes a variant since 15 Dec 2026, but the calculation still handles it. */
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
    expect(planAccessLine({ slug: "caie", code: "CAIE" })).toBe("Full access through your May/June 2027 CAIE exams");
    expect(planAccessLine({ slug: "ib", code: "IB" })).toBe("Full access through your May 2027 IB exams");
    for (const board of EXAM_BOARDS) {
      const series = PLAN_EXAM_SERIES[board.slug];
      expect(series, board.slug).toBeDefined();
      // Each is one of the board's own series (May/Jun, May, Summer or April/May), in the year access ends (30 June 2027).
      const [name, year] = series!.split(" ");
      expect(year, board.slug).toBe("2027");
      expect(board.seriesPattern.split(" · "), board.slug).toContain(name === "May/June" ? "May/Jun" : name);
      expect(planAccessLine(board), board.slug).toBe(`Full access through your ${series} ${board.code} exams`);
    }
  });

  it("has Go $79, Plus $129, Pro $199 and Ultra $249, each with one Predicted Papers variant at its own level (owner, 16 Dec 2026)", () => {
    // The plan's name only, never "PapaCambridge Go" (owner, 14 Dec 2026).
    expect(STUDENT_PLAN_TIERS.map((tier) => tier.name)).toEqual(["Go", "Plus", "Pro", "Ultra"]);
    expect(STUDENT_PLAN_TIERS.map((tier) => tier.price)).toEqual([usd(79), usd(129), usd(199), usd(249)]);
    // Every plan is a one-time payment, Go included (owner brief "Pricing Card Payment & Exam Access Wording", 16 Dec 2026: "Restore One-Time Payment Wording").
    expect(STUDENT_PLAN_TIERS.map((tier) => tier.priceUnit)).toEqual(["USD · one-time", "USD · one-time", "USD · one-time", "USD · one-time"]);
    expect(STUDENT_PLAN_TIERS.map((tier) => tier.billing)).toEqual(["one-time", "one-time", "one-time", "one-time"]);
    expect(JSON.stringify([STUDENT_PLAN_TIERS, PLAN_FAQS, PLAN_NOTES])).not.toMatch(/per session|with a Go account|payment terms/i);
    expect(STUDENT_PLAN_TIERS.map((tier) => tier.summary)).toEqual([
      "Access revision notes, compiled past papers, predicted papers and essential AI study tools in an ad-free learning experience.",
      "Master your syllabus with full video courses, topical past papers, revision notes and AI-powered study tools.",
      "Prepare confidently with topical solutions, video walkthroughs, mock exams and a 24/7 AI instructor.",
      "Unlock our most complete exam preparation experience with yearly solutions, premium predicted papers and advanced AI reasoning.",
    ]);
    // The headings name the plan below; "Free" is the free access, not a fifth plan (owner, 16 Dec 2026).
    expect(STUDENT_PLAN_TIERS.map((tier) => tier.listHeading)).toEqual([
      "Everything in Free, and:",
      "Everything in Go, and:",
      "Everything in Plus, and:",
      "Everything in Pro, and:",
    ]);
    // Every plan includes one variant, matched to the subject and zone (never chosen by the student), deeper on the
    // higher plans; more are bought separately (owner brief "Simplify Student Plan Checkout", 17 Dec 2026).
    expect(STUDENT_PLAN_TIERS.map((tier) => tier.predicted)).toEqual(["includes-one", "includes-one", "includes-one", "includes-one"]);
    expect(STUDENT_PLAN_TIERS.map((tier) => tier.predictedDepth)).toEqual(["basic", "basic", "pro", "premium"]);
    expect(PREDICTED_DEPTH).toEqual({
      basic: { name: "Basic Predicted Papers", content: "Questions with Mark Scheme", package: "pkg-basic" },
      pro: { name: "Pro Predicted Papers", content: "Questions with Mark Scheme and Detailed Answers", package: "pkg-pro" },
      premium: {
        name: "Premium Predicted Papers",
        content: "Questions with Mark Scheme and Detailed Answers plus Latest Cambridge Candidate Responses",
        package: "pkg-premium",
      },
    });
    // Each card names and describes its own level, in the owner's words, and only its own.
    const predicted = (tier: StudentPlanTier) => {
      const { own, also } = planBenefits(tier);
      return [...own, ...also].filter((feature) => feature.icon === "predicted-papers").map((feature) => [feature.name, feature.detail]);
    };
    expect(STUDENT_PLAN_TIERS.map(predicted)).toEqual([
      [["Basic Predicted Papers", "Questions with Mark Scheme"]],
      [["Basic Predicted Papers", "Questions with Mark Scheme"]],
      [["Pro Predicted Papers", "Questions with Mark Scheme and Detailed Answers"]],
      [["Premium Predicted Papers", "Questions with Mark Scheme and Detailed Answers plus Latest Cambridge Candidate Responses"]],
    ]);
    expect(PLAN_NOTES.find((note) => note.n === 2)!.text).toContain(
      "One variant is included with your plan, matched to your subject and zone. Additional variants can be added at their individual prices.",
    );
    expect(JSON.stringify([PLAN_FAQS, PLAN_NOTES, AI_ADDONS])).not.toMatch(/no plan includes a variant|add-on with every plan|\$(49|59|99|109|149|169|219)\b/);
    // The approved date stays; the matrix's "30 June 2022" is not used.
    expect(PLAN_ACCESS_UNTIL).toBe("30 June 2027");
    for (const [id, amount] of [["go", 79], ["plus", 129], ["pro", 199], ["ultra", 249]] as const) {
      const quote = planQuote(studentPlan(id), { subject: SUBJECT, included: null, added: [vid(id, "v2"), vid(id, "v3")] }, offerFor(id, [], vid(id, "v1")));
      expect(quote.total, id).toEqual(usd(amount + 55));
      expect(quote.addonTotal, id).toEqual(usd(55));
      expect(quote.lines.filter((line) => line.included).map((line) => [line.kind, line.price]), id).toEqual([["included-variant", null]]);
      expect(quote.problems, id).toEqual([]);
    }
    // A link from the add-on rule (no subject): nothing is charged before the subject and its details are known
    // (owner, 16 and 17 Dec 2026), so both variants wait, uncharged, and checkout first needs the subject.
    const old = planQuote(studentPlan("ultra"), selectionFromParam(`${vid("ultra", "v1")},${vid("ultra", "v3")}`), offerFor("ultra"));
    expect(old.total).toEqual(usd(249));
    expect(old.held.map((line) => line.id)).toEqual([`added-${vid("ultra", "v1")}`, `added-${vid("ultra", "v3")}`]);
    expect(old.lines.map((line) => line.kind)).toEqual(["plan"]);
    expect(old.problems).toEqual(["subject-required"]);
    expect(quoteReady(old)).toBe(false);
  });

  it("keeps each plan's own benefits as the owner's matrix adds them, and builds each plan on the one below it", () => {
    const [go, plus, pro, ultra] = STUDENT_PLAN_TIERS;
    const names = (tier: (typeof STUDENT_PLAN_TIERS)[number]) => tier.features.map((feature) => feature.name);
    expect(names(go!)).toEqual([
      "Revision Notes",
      "Bulk Download Past Papers",
      "Basic Predicted Papers",
      "Write Papers Online",
      "Full Featured Annotation",
      "MCQ Solver",
      "Mark My Answers",
      "Study Assistant",
      "Track Your Progress",
      "Ad-Free Study Experience",
      "Parent / Guardian Dashboard",
    ]);
    expect(go!.features.find((feature) => feature.name === "Ad-Free Study Experience")!.detail).toBe(
      "Study without advertising interruptions and enjoy a seamless learning experience",
    );
    // Each later plan holds only what it adds, and its own Predicted Papers level; the rest comes from the plans below (`planBenefits`).
    expect(names(plus!)).toEqual(["Full Syllabus Video Course", "Topical Past Papers", "Basic Predicted Papers"]);
    expect(names(pro!)).toEqual(["Topical Solved Past Papers", "Topical Video Solutions", "Practice/Mock Papers", "Pro Predicted Papers", "AI Instructor 24/7 Calling", "Higher AI Usage Limits"]);
    expect(names(ultra!)).toEqual(["Yearly Solved Past Papers", "Yearly Video Solutions", "Premium Predicted Papers", "Ultra AI Reasoning", "Near-Unlimited AI Usage"]);
    // No benefit is written twice across the plans, but Basic Predicted Papers, which Go and Plus both name.
    const written = STUDENT_PLAN_TIERS.flatMap(names).filter((name) => name !== "Basic Predicted Papers");
    expect(new Set(written).size).toBe(written.length);
    for (const [lower, higher] of [[go, plus], [plus, pro], [pro, ultra]] as const) {
      for (const name of lower!.includes) expect(higher!.includes, `${higher!.name} has ${name}`).toContain(name);
    }
    for (const tier of STUDENT_PLAN_TIERS) expect(new Set(tier.includes).size, tier.id).toBe(tier.includes.length);
    // Benefits stay where the matrix lists them: Topical Solved Past Papers in Pro, not Plus.
    expect(plus!.includes).not.toContain("Topical Solved Past Papers");
    expect(plus!.includes).not.toContain("Practice/Mock Papers");
    expect(pro!.includes).not.toContain("Yearly Solved Past Papers");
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
      "Bulk Download Past Papers",
      "Basic Predicted Papers",
      "Write Papers Online",
      "Full Featured Annotation",
      "MCQ Solver",
      "Mark My Answers",
      "Study Assistant",
      "Track Your Progress",
      "Ad-Free Study Experience",
      "Parent / Guardian Dashboard",
    ];
    const PLUS = ["Full Syllabus Video Course", "Topical Past Papers", "Basic Predicted Papers"];
    const PRO = ["Topical Solved Past Papers", "Topical Video Solutions", "Practice/Mock Papers", "Pro Predicted Papers", "AI Instructor 24/7 Calling", "Higher AI Usage Limits"];
    const ULTRA = ["Yearly Solved Past Papers", "Yearly Video Solutions", "Premium Predicted Papers", "Ultra AI Reasoning", "Near-Unlimited AI Usage"];
    const but = (list: readonly string[], ...out: string[]) => list.filter((name) => !out.includes(name));
    expect(full("go")).toEqual({ own: GO, also: [] });
    // Plus names Basic Predicted Papers once, its own; a higher level replaces the one below (never Basic, Pro and Premium together).
    expect(full("plus")).toEqual({ own: PLUS, also: but(GO, "Basic Predicted Papers") });
    expect(full("pro")).toEqual({ own: PRO, also: [...but(PLUS, "Basic Predicted Papers"), ...but(GO, "Basic Predicted Papers")] });
    // Ultra's Near-Unlimited AI Usage is Pro's Higher AI Usage Limits at a higher level: its card lists it once.
    expect(full("ultra")).toEqual({
      own: ULTRA,
      also: [...but(PRO, "Pro Predicted Papers", "Higher AI Usage Limits"), ...but(PLUS, "Basic Predicted Papers"), ...but(GO, "Basic Predicted Papers")],
    });
    for (const tier of STUDENT_PLAN_TIERS) {
      const { own, also } = full(tier.id);
      const listed = [...own, ...also];
      // Once each, Parent / Guardian Dashboard last, and nothing the plan doesn't include.
      expect(new Set(listed).size, tier.id).toBe(listed.length);
      expect(listed.at(-1), tier.id).toBe("Parent / Guardian Dashboard");
      for (const name of listed) expect(tier.includes, `${tier.id} ${name}`).toContain(name);
      // Everything it includes, but a benefit a higher one replaces.
      const replaced = { go: [], plus: [], pro: ["Basic Predicted Papers"], ultra: ["Basic Predicted Papers", "Pro Predicted Papers", "Higher AI Usage Limits"] }[tier.id];
      expect(tier.includes.filter((name) => !listed.includes(name)).sort(), tier.id).toEqual([...replaced].sort());
    }
    expect([full("go"), full("plus"), full("pro"), full("ultra")].map(({ own, also }) => own.length + also.length)).toEqual([11, 13, 18, 21]);
  });

  it("offers paper variants as the only add-on, never the AI Pro pass or AI credits, with no price invented", () => {
    expect(AI_ADDONS.map((addon) => addon.title)).toEqual(["AI Pro pass", "AI credits", "Predicted Paper variants"]);
    expect(AI_ADDONS.map((addon) => addon.price)).toEqual([usd(19), null, null]);
    expect(STUDENT_PLAN_IDS).not.toContain("ai-pro-pass");
    // Owner, 15 Dec 2026: step 2 offers paper variants only, and they go with every plan, Go too.
    for (const id of STUDENT_PLAN_IDS) expect(addonsFor(studentPlan(id)).map((addon) => addon.id)).toEqual(["predicted-variants"]);
    expect(AI_ADDONS.filter((addon) => addon.id !== "predicted-variants").every((addon) => addon.plans.length === 0)).toBe(true);
    expect(creditPacks()).toEqual([]);
  });

  it("offers CAIE's five levels in the owner's order, and other boards only their own qualifications", () => {
    expect(planLevels("caie").map((level) => level.name)).toEqual(["O Level", "IGCSE", "AS Level", "A Level", "Both AS & A Level"]);
    for (const board of ["edexcel", "aqa", "ocr", "ib"] as const) {
      expect(planLevels(board).map((level) => level.id)).toEqual(getQualifications(board).map((qualification) => qualification.slug));
    }
  });

  it("offers no Predicted Papers variant until the shop's options and prices are confirmed", () => {
    const igcse = planLevels("caie").find((level) => level.id === "igcse")!;
    const predicted = planPredictedCatalogue("caie", igcse);
    expect(predicted.map((entry) => entry.slug)).toContain(PRED);
    expect(predicted.every((entry) => entry.config === null)).toBe(true);
    // So no plan asks for its included variant, and no variant can be priced.
    expect(STUDENT_PLAN_TIERS.some((tier) => predictedIncludable(predicted, tier))).toBe(false);
    expect(resolvePlanProducts("caie", igcse, [fixtureVariant("v1", "pkg-basic")])).toEqual([]);
  });
});

describe("the shared plan price calculation", () => {

  it("charges only the additional variants, never the included one", () => {
    const ultra = studentPlan("ultra");
    // The included variant is the one worked out for the subject and its zone (owner brief "Simplify Student Plan Checkout", 17 Dec 2026).
    const quote = planQuote(ultra, { subject: SUBJECT, included: null, added: [vid("ultra", "v2"), vid("ultra", "v3")] }, offerFor("ultra", [], vid("ultra", "v1")));
    expect(quote.total).toEqual(usd(304));
    expect(quote.addonTotal).toEqual(usd(55));
    expect(quote.variantCount).toBe(3);
    // The included variant names the plan's level; the extra ones are Predicted Papers at their full prices.
    expect(quote.lines.map((line) => [line.label, line.included ?? false, line.price])).toEqual([
      ["Ultra plan", false, usd(249)],
      ["Premium Predicted Papers: Mathematics 0580", true, null],
      ["Predicted Papers: Mathematics 0580", false, usd(25)],
      ["Predicted Papers: Mathematics 0580", false, usd(30)],
    ]);
    // Its own options, then the plan's level of content in place of the shop's package name.
    expect(quote.lines[1]!.detail).toBe("Variant 1 · Questions with Mark Scheme and Detailed Answers plus Latest Cambridge Candidate Responses");
    expect(quote.lines[2]!.detail).toBe("Variant 2");
    expect(quote.lines.slice(1).map((line) => line.category)).toEqual(["predicted-papers", "predicted-papers", "predicted-papers"]);
    expect(planQuote(ultra, { subject: SUBJECT, included: null, added: [] }, offerFor("ultra", [], vid("ultra", "v2"))).total).toEqual(usd(249));
    expect(planQuote(studentPlan("pro"), { subject: SUBJECT, included: null, added: [vid("pro", "v3")] }, offerFor("pro", [], vid("pro", "v2"))).total).toEqual(usd(229));
    // Never chosen by the student: a selection naming an included variant of its own is ignored for the one worked out.
    expect(planQuote(ultra, { subject: SUBJECT, included: vid("ultra", "v3"), added: [] }, offerFor("ultra", [], vid("ultra", "v1"))).selection.included).toBe(vid("ultra", "v1"));
    expect(planQuote(ultra, { subject: SUBJECT, included: vid("ultra", "v3"), added: [] }, offerFor("ultra")).selection.included).toBeNull();
  });

  it("includes one variant at the plan's own level only, never a bundle, and never sells it again (owner brief, 16 Dec 2026)", () => {
    const basic = pred("v1", "pkg-basic", 11.5);
    const pro = pred("v1", "pkg-pro", 16.5);
    const premium = pred("v1", "pkg-premium", 21.5);
    const bundle = pred("all", "pkg-pro", 39, { bundle: true, facts: { product: PRED, category: "predicted-papers", values: { variant: ["all"], package: ["pkg-pro"] } } });
    // The variant worked out for the subject and its zone (`included`) is taken only when the plan may include it.
    const offer = (included: string) => ({ lines: [basic, pro, premium, bundle], subjects: [SUBJECT], included: [included] });
    const plan = studentPlan("pro");
    // Pro includes the Pro package: not Basic, not Premium, not "All variants".
    for (const wrong of [basic, premium, bundle]) expect(planQuote(plan, { subject: SUBJECT, included: null, added: [] }, offer(wrong.id)).selection.included, wrong.id).toBeNull();
    expect(planQuote(plan, { subject: SUBJECT, included: null, added: [] }, offer(pro.id)).selection.included).toBe(pro.id);
    // Never charged again: the same variant at the same or a lower package is dropped. One that holds it
    // and more (Premium, or all variants) is a different product option, sold at its full price.
    const quote = planQuote(plan, { subject: SUBJECT, included: null, added: [basic.id, pro.id, premium.id, bundle.id] }, offer(pro.id));
    expect(quote.selection.added).toEqual([premium.id, bundle.id]);
    expect(quote.total).toEqual(usd(199 + 21.5 + 39));
    // Go and Plus include Basic.
    expect(planQuote(studentPlan("go"), { subject: SUBJECT, included: null, added: [] }, offer(basic.id)).selection.included).toBe(basic.id);
    expect(planQuote(studentPlan("plus"), { subject: SUBJECT, included: null, added: [] }, offer(pro.id)).selection.included).toBeNull();
  });

  it("never selects or charges a variant twice", () => {
    const v = (variant: "v1" | "v2" | "v3") => vid("ultra", variant);
    const quote = planQuote(studentPlan("ultra"), { subject: SUBJECT, included: null, added: [v("v1"), v("v2"), v("v2"), "nope"] }, offerFor("ultra", [], v("v1")));
    expect(quote.selection).toMatchObject({ included: v("v1"), added: [v("v2")] });
    expect(quote.total).toEqual(usd(274));
  });

  it("asks for the plan's subject, then its zone and answers, before checkout, showing the total so far (owner brief \"Simplify Student Plan Checkout\", 17 Dec 2026)", () => {
    for (const tier of STUDENT_PLAN_TIERS) {
      const offer = offerFor(tier.id);
      // Nothing is assumed: no subject and no variant are chosen for the student.
      const none = planQuote(tier, NO_ADDONS, offer);
      expect(none.selection.subject, tier.id).toBeNull();
      expect(none.selection.included, tier.id).toBeNull();
      expect(none.total, tier.id).toEqual(tier.price);
      expect(none.problems, tier.id).toEqual(["subject-required"]);
      // The subject chosen, its zone or an essential answer still to give: what the plan includes isn't known yet.
      const subjectOnly = planQuote(tier, { ...NO_ADDONS, subject: SUBJECT }, { ...offer, detailsMissing: true });
      expect(subjectOnly.problems, tier.id).toEqual(["details-required"]);
      expect(subjectOnly.selection.included, tier.id).toBeNull();
      expect(setupComplete(subjectOnly), tier.id).toBe(false);
      expect(addonsOpen(subjectOnly), tier.id).toBe(false);
      expect(subjectOnly.total, tier.id).toEqual(tier.price);
      // Given: what the plan includes is worked out (here Variant 3), and nothing is left to choose.
      const ready = planQuote(tier, { ...NO_ADDONS, subject: SUBJECT }, offerFor(tier.id, [], vid(tier.id, "v3")));
      expect(ready.problems, tier.id).toEqual([]);
      expect(ready.total, tier.id).toEqual(tier.price);
      expect(ready.selection.included, tier.id).toBe(vid(tier.id, "v3"));
      expect(ready.lines[1], tier.id).toMatchObject({ id: `included-${vid(tier.id, "v3")}`, kind: "included-variant", price: null, included: true });
      expect(quoteReady(ready), tier.id).toBe(true);
      // Another subject's variant is never the included one, and nothing is swapped in for it.
      const other = planQuote(tier, { ...NO_ADDONS, subject: "physics-0625" }, { ...offerFor(tier.id, [], vid(tier.id, "v3")), subjects: [SUBJECT, "physics-0625"] });
      expect(other.selection.included, tier.id).toBeNull();
      expect(other.lines.map((line) => line.kind), tier.id).toEqual(["plan"]);
      // An unknown or malformed subject is dropped, never kept.
      expect(planQuote(tier, { ...NO_ADDONS, subject: "<x>" }, offer).selection.subject, tier.id).toBeNull();
      expect(planQuote(tier, { ...NO_ADDONS, subject: "biology-0610" }, offer).selection.subject, tier.id).toBeNull();
      // With nothing on sale (a normal build today), the plan price is the total and nothing is asked.
      expect(planQuote(tier, NO_ADDONS, {}).total, tier.id).toEqual(tier.price);
      expect(planQuote(tier, NO_ADDONS, {}).problems, tier.id).toEqual([]);
    }
  });

  it("adds Go's and Plus's further variants on top of the one they include", () => {
    const plus = planQuote(studentPlan("plus"), { subject: SUBJECT, included: null, added: [vid("plus", "v3")] }, offerFor("plus", [], vid("plus", "v1")));
    expect(plus.total).toEqual(usd(159));
    expect(plus.lines.filter((line) => line.included)).toHaveLength(1);
    expect(planQuote(studentPlan("go"), { subject: SUBJECT, included: null, added: [vid("go", "v1"), vid("go", "v3")] }, offerFor("go", [], vid("go", "v2"))).total).toEqual(usd(134));
    // A plan without Predicted Papers would take none, and one selling them only as add-ons would charge every variant.
    const without = planQuote(offering(studentPlan("go"), "none"), { included: vid("go", "v1"), added: [vid("go", "v3")] }, offerFor("go", [], vid("go", "v1")));
    expect(without.selection).toEqual(NO_ADDONS);
    expect(without.total).toEqual(usd(79));
    const addOnOnly = planQuote(offering(studentPlan("plus"), "add-on"), { subject: SUBJECT, included: null, added: [vid("plus", "v1"), vid("plus", "v3")] }, offerFor("plus", [], vid("plus", "v1")));
    expect(addOnOnly.selection).toMatchObject({ included: null, added: [vid("plus", "v1"), vid("plus", "v3")] });
    expect(addOnOnly.total).toEqual(usd(184));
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
    // Plus with its included variant and one more: the plan and the extra variant only.
    const plus = planQuote(studentPlan("plus"), { subject: SUBJECT, included: vid("plus", "v1"), added: [vid("plus", "v2")], pass: true, credits: "c1" }, { ...offerFor("plus"), packs });
    expect(plus.total).toEqual(usd(154));
  });

  it("shows no total while a price is missing or the currencies differ, never a misleading figure", () => {
    const unset = planQuote(priced(studentPlan("plus"), null), { included: vid("plus", "v2"), added: [vid("plus", "v1")] }, offerFor("plus"));
    expect(unset.total).toBeNull();
    expect(unset.problems).toContain("plan-price-missing");
    const unpriced = { lines: [pred("v1", "pkg-premium", null), pred("v2", "pkg-premium", 20)], subjects: [SUBJECT] };
    expect(planQuote(studentPlan("ultra"), { subject: SUBJECT, included: vid("ultra", "v2"), added: [vid("ultra", "v1")] }, unpriced).problems).toContain("addon-price-missing");
    const gbp = (variant: string) => pred(variant, "pkg-premium", 20, { price: { amount: 20, currency: "GBP" } });
    const mixed = planQuote(studentPlan("ultra"), { subject: SUBJECT, included: vid("ultra", "v1"), added: [vid("ultra", "v2")] }, { lines: [gbp("v1"), gbp("v2")], subjects: [SUBJECT] });
    expect(mixed.total).toBeNull();
    expect(mixed.problems).toEqual(["mixed-currency"]);
  });

  it("adds in whole cents", () => {
    const cents = { lines: [pred("v1", "pkg-basic", 0.1), pred("v2", "pkg-basic", 0.2), pred("v3", "pkg-basic", 5)], subjects: [SUBJECT] };
    expect(planQuote(priced(studentPlan("plus"), 0), { subject: SUBJECT, included: vid("plus", "v3"), added: [vid("plus", "v1"), vid("plus", "v2")] }, cents).total).toEqual(usd(0.3));
  });

  it("keeps the paid variants, the zone and the answers in the URL, never the included variant (owner brief \"Simplify Student Plan Checkout\", 17 Dec 2026)", () => {
    const selection = { included: vid("pro", "v2"), added: [vid("pro", "v1"), vid("pro", "v3")] };
    expect(selectionToParam(selection)).toBe(`${vid("pro", "v1")},${vid("pro", "v3")}`);
    expect(selectionFromParam(selectionToParam(selection))).toEqual({ included: null, added: selection.added });
    // An earlier link's included variant (marked +) is ignored: the subject and zone decide it now.
    expect(selectionFromParam(`+${vid("pro", "v2")},${vid("pro", "v1")}`)).toEqual({ included: null, added: [vid("pro", "v1")] });
    // Anything that isn't a shop line id is dropped before it is looked up.
    expect(selectionFromParam(`+bad id,<x>,${vid("pro", "v1")}`)).toEqual({ included: null, added: [vid("pro", "v1")] });
    expect(selectionToParam(NO_ADDONS)).toBeNull();
    expect(selectionFromParam(null)).toEqual(NO_ADDONS);
    // The answers and the zone: short lowercase ids and values only, each once.
    expect(answersToParam({ tier: ["extended"], papers: ["p1", "p2"] })).toBe("tier:extended,papers:p1.p2");
    expect(answersFromParam("tier:extended,papers:p1.p2")).toEqual({ tier: ["extended"], papers: ["p1", "p2"] });
    expect(answersFromParam("tier:Extended,<x>:y,papers:p1.p1.<b>")).toEqual({ papers: ["p1"] });
    expect(answersToParam({})).toBeNull();
    expect(zoneFromParam("2")).toBe("2");
    expect(zoneFromParam("<x>")).toBeNull();
    expect(zoneFromParam(null)).toBeNull();
  });
});

describe("study products as add-ons, and no discount on Predicted Papers (owner brief, 16 Dec 2026)", () => {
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
  const solvedFacts = (type: string, years: string, pkg: Pkg = "pkg-basic"): VariationFacts["values"] => ({ type: [type], years: [years], paper: ["p1"], variant: ["v1"], package: [pkg] });
  const PRODUCTS = [product("topical~a", "topical-papers", 9.5), product("practice", "practice-papers", 9), product("solved~b", "solved-papers", 11, solvedFacts("yearly", "y5"))];
  const IGCSE = () => planLevels("caie").find((level) => level.id === "igcse")!;

  it("reads what a plan includes per product option, never for a whole category", () => {
    expect(PLAN_PRODUCT_CATEGORIES).toEqual(["compiled-past-papers", "topical-papers", "solved-papers", "practice-papers", "notes-and-books"]);
    // Whole categories only where a benefit is the whole category. Compiled, Topical and Solved Past Papers never are:
    // every plan includes the latest 3 years of them (owner brief "Simplify Student Plan Checkout", 17 Dec 2026).
    const whole = (id: PlanId) => PLAN_PRODUCT_CATEGORIES.filter((category) => planIncludesCategory(studentPlan(id), category));
    expect(whole("go")).toEqual(["notes-and-books"]);
    expect(whole("plus")).toEqual(["notes-and-books"]);
    expect(whole("pro")).toEqual(["practice-papers", "notes-and-books"]);
    expect(whole("ultra")).toEqual(whole("pro"));
    const years = (id: PlanId, category: ProductType) => planCoverageRules(studentPlan(id)).filter((rule) => rule.category === category).map((rule) => rule.where?.years);
    expect(years("go", "compiled-past-papers")).toEqual([["y3"]]);
    expect(years("plus", "topical-papers")).toEqual([["y3"]]);
    expect(years("ultra", "solved-papers")).toEqual([["y3"], ["y3"]]);
    // A plan covers one subject, and includes the products worked out for it from the subject, its zone and its
    // answers (owner brief "Simplify Student Plan Checkout", 17 Dec 2026). Until those are given, the subject's own
    // product of a kind the plan includes is "pending": never sold, as the plan may give it.
    const facts = (values: VariationFacts["values"]): VariationFacts => ({ product: "s", category: "solved-papers", values });
    const setup = (included: readonly VariationFacts["values"][] = [], ready = true): PlanSetup => ({ subject: SUBJECT, included: included.map(facts), ready });
    const kind = (id: PlanId, values: VariationFacts["values"], given: PlanSetup = setup(), subjectId = SUBJECT) => planCoverKind(studentPlan(id), { subjectId, facts: facts(values) }, given);
    const waiting = setup([], false);
    expect(kind("pro", solvedFacts("topical", "y3"), waiting)).toBe("pending");
    expect(kind("pro", solvedFacts("topical", "y5"), waiting)).toBe("pending");
    expect(kind("go", solvedFacts("topical", "y3"), waiting)).toBe("extra");
    // Pro: the latest 3 years of Topical Solved, Basic package. Once worked out it is "included", never sold again;
    // longer or fuller options hold that and more, at full price; Yearly is extra.
    const proSet = setup([solvedFacts("topical", "y3")]);
    expect(kind("pro", solvedFacts("topical", "y3"), proSet)).toBe("included");
    expect(kind("pro", solvedFacts("topical", "y5"), proSet)).toBe("coverage");
    expect(kind("pro", solvedFacts("topical", "y3", "pkg-pro"), proSet)).toBe("upgrade");
    expect(kind("pro", solvedFacts("topical", "y5", "pkg-premium"), proSet)).toBe("upgrade");
    expect(kind("pro", solvedFacts("yearly", "y3"), proSet)).toBe("extra");
    // Ultra adds 3 years of Yearly Solved; 5 and 10 years, or a fuller package, are still for sale.
    const ultraSet = setup([solvedFacts("topical", "y3"), solvedFacts("yearly", "y3")]);
    expect(kind("ultra", solvedFacts("yearly", "y3"), ultraSet)).toBe("included");
    expect(kind("ultra", solvedFacts("yearly", "y10"), ultraSet)).toBe("coverage");
    expect(kind("ultra", solvedFacts("topical", "y5", "pkg-premium"), ultraSet)).toBe("upgrade");
    expect(kind("go", solvedFacts("topical", "y3"))).toBe("extra");
    expect(kind("plus", solvedFacts("topical", "y3"))).toBe("extra");
    // Another subject's products (its own shop product) are add-ons at their own prices.
    const physics = { subjectId: "physics-0625", facts: { ...facts(solvedFacts("topical", "y3")), product: "physics-s" } };
    expect(planCoverKind(studentPlan("pro"), physics, proSet)).toBe("extra");
    // Before the subject is chosen, a product the plan includes is never an add-on (owner brief "Fix Incorrect
    // Charges for Included Student Plan Products", 16 Dec 2026); one it doesn't is extra.
    const noSubject: PlanSetup = { subject: null, included: [], ready: false };
    expect(kind("pro", solvedFacts("topical", "y3"), noSubject)).toBe("pending");
    expect(kind("pro", solvedFacts("yearly", "y10"), noSubject)).toBe("pending");
    expect(kind("plus", solvedFacts("topical", "y3"), noSubject)).toBe("extra");
    // What a plan includes is never charged, even when the URL asks for it as an add-on: it is left out and named.
    // Only what the plan's rules give is included (Ultra's Yearly Solved is the latest 3 years, so 5 years is sold).
    const y3 = product("solved~y3", "solved-papers", 10, solvedFacts("yearly", "y3"));
    const ultraOffer = { ...offerFor("ultra", [...PRODUCTS, y3]), included: [vid("ultra", "v1"), y3.id, "practice", "solved~b"] };
    const ultra = planQuote(studentPlan("ultra"), { subject: SUBJECT, included: null, added: [], products: [y3.id, "solved~b", "practice"] }, ultraOffer);
    expect(ultra.selection.included).toBe(vid("ultra", "v1"));
    expect(ultra.selection.products).toEqual(["solved~b"]);
    expect(ultra.selection.includes).toEqual([y3.id, "practice"]);
    expect(ultra.alreadyIncluded.map((line) => line.id)).toEqual([y3.id, "practice"]);
    expect(ultra.total).toEqual(usd(260));
    // Another subject's same products are add-ons, charged once that subject's details are known.
    const elsewhere = planQuote(studentPlan("ultra"), { subject: "physics-0625", included: null, added: [], products: [y3.id] }, { ...ultraOffer, subjects: [SUBJECT, "physics-0625"] });
    expect(elsewhere.selection.includes).toEqual([]);
    expect(elsewhere.selection.products).toEqual([y3.id]);
    expect(elsewhere.total).toEqual(usd(259));
    // Before they are (its zone or an essential answer still to give), the same add-on waits, uncharged, as the
    // plan may include it; checkout waits too.
    const early = planQuote(studentPlan("ultra"), { subject: "physics-0625", included: null, added: [], products: [y3.id] }, { ...offerFor("ultra", [y3]), subjects: [SUBJECT, "physics-0625"], detailsMissing: true });
    expect(early.total).toEqual(usd(249));
    expect(early.held.map((line) => line.id)).toEqual([`product-${y3.id}`]);
    expect(quoteReady(early)).toBe(false);
    // And never through the products list: a Predicted Papers line there is dropped.
    expect(planQuote(studentPlan("go"), { ...NO_ADDONS, products: [vid("go", "v3")] }, offerFor("go")).selection.products).toEqual([]);
  });

  it("charges each chosen product once at its own price, and ignores unknown ones", () => {
    const selection = { subject: SUBJECT, included: null, added: [vid("go", "v3")], products: ["topical~a", "topical~a", "nope", "practice"] };
    const go = planQuote(studentPlan("go"), selection, offerFor("go", PRODUCTS, vid("go", "v1")));
    expect(go.selection.products).toEqual(["topical~a", "practice"]);
    expect(go.lines.map((line) => [line.kind, line.price])).toEqual([
      ["plan", usd(79)],
      ["included-variant", null],
      ["variant", usd(30)],
      ["product", usd(9.5)],
      ["product", usd(9)],
    ]);
    expect(go.addonTotal).toEqual(usd(48.5));
    expect(go.savings).toBeNull();
    expect(go.total).toEqual(usd(127.5));
  });

  it("never lets an add-on discount reach Predicted Papers, by their category id, in the calculation itself", () => {
    // No discount is approved: none is configured and none applies.
    expect(ADDON_DISCOUNTS).toEqual([]);
    expect(NO_DISCOUNT_CATEGORIES).toEqual(["predicted-papers"]);
    const selection = { subject: SUBJECT, included: vid("go", "v1"), added: [vid("go", "v2"), vid("go", "v3")], products: ["topical~a", "practice"] };
    // A synthetic 10% discount: only the two products are lowered; the $55 of Predicted Papers stay whole.
    const percent = planQuote(studentPlan("go"), selection, offerFor("go", PRODUCTS), [{ id: "t", label: "Test discount", kind: "percent", value: 10 }]);
    expect(percent.savings).toEqual(usd(1.85));
    expect(percent.addonTotal).toEqual(usd(73.5));
    expect(percent.total).toEqual(usd(150.65));
    expect(percent.lines.filter(discountEligible).map((line) => line.id)).toEqual(["product-topical~a", "product-practice"]);
    expect(percent.lines.filter((line) => line.category === "predicted-papers").every((line) => !discountEligible(line))).toBe(true);
    // An amount discount larger than the products is capped at them: still nothing off Predicted Papers.
    const amount = planQuote(studentPlan("go"), selection, offerFor("go", PRODUCTS), [{ id: "t", label: "Test discount", kind: "amount", value: 100 }]);
    expect(amount.savings).toEqual(usd(18.5));
    expect(amount.total).toEqual(usd(79 + 55));
    // Extra Predicted Papers alone: a discount finds nothing to lower.
    const only = planQuote(studentPlan("go"), { subject: SUBJECT, included: vid("go", "v1"), added: [vid("go", "v3")] }, offerFor("go"), [{ id: "t", label: "Test discount", kind: "percent", value: 50 }]);
    expect(only.savings).toBeNull();
    expect(only.total).toEqual(usd(109));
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

  it("splits Solved Past Papers into Topical and Yearly, never the shop's combined type, and finds only the level's own products", () => {
    vi.stubEnv("PC_FIXTURES", "1");
    const catalogue = planAddonCatalogue("caie", IGCSE());
    expect(catalogue.map((category) => category.title)).toEqual([
      "Compiled Past Papers",
      "Topical Past Papers",
      "Topical Solved Past Papers",
      "Yearly Solved Past Papers",
      "Practice/Mock Papers",
      "Premium Notes/Books",
    ]);
    for (const category of catalogue) for (const entry of category.products) expect(entry.slug, entry.slug).toMatch(/^caie-igcse-/);
    // Each solved category offers only its own type, with the Type option fixed.
    const solved = (title: string) => catalogue.find((category) => category.title === title)!.products.find((entry) => entry.slug === "caie-igcse-mathematics-0580-solved-papers")!;
    expect(new Set(solved("Topical Solved Past Papers").view!.variations.map((variation) => variation.options.type))).toEqual(new Set(["topical"]));
    expect(new Set(solved("Yearly Solved Past Papers").view!.variations.map((variation) => variation.options.years))).toEqual(new Set(["y3", "y5", "y10"]));
    // A solved line is named by its type.
    const [line] = resolvePlanProducts("caie", IGCSE(), ["caie-igcse-mathematics-0580-solved-papers~0580-sol-topical-y5-p1-v1-pkg-basic"]);
    expect(line).toMatchObject({ label: "Mathematics 0580 Topical Solved Past Papers", detail: "Latest 5 years · Paper 1 · Variant 1 · Basic" });
    expect(line!.facts.values).toMatchObject({ type: ["topical"], years: ["y5"], package: ["pkg-basic"] });
    // No combined "Both" solved type, on any shop product or in a plan (owner, 16 Dec 2026): a student who
    // wants both adds Topical and Yearly Solved. A link from before, naming the old combined option, is refused.
    for (const product of getProducts().filter((entry) => entry.type === "solved-papers")) {
      const config = productConfiguration(product.slug);
      if (!config) continue;
      const types = config.groups.find((group) => group.attribute === "type")!.values.map((value) => value.id);
      expect(types, product.slug).toEqual(["yearly", "topical"]);
      expect(config.variations.every((variation) => variation.options.type !== "both"), product.slug).toBe(true);
    }
    expect(resolvePlanProducts("caie", IGCSE(), ["caie-igcse-mathematics-0580-solved-papers~0580-sol-both-y3-p1-v1-pkg-basic"])).toEqual([]);
    // Another level's product is never priced here.
    const oLevel = planAddonCatalogue("caie", planLevels("caie").find((level) => level.id === "o-level")!);
    const foreign = oLevel.find((category) => category.id === "practice-papers")!.products[0]!;
    expect(resolvePlanProducts("caie", IGCSE(), [`${foreign.slug}~${foreign.config!.variations[0]!.id}`, foreign.slug])).toEqual([]);
    // Without fixtures nothing has options or a price, so nothing can be added, and only the two benefit types are listed.
    vi.stubEnv("PC_FIXTURES", "0");
    const plain = planAddonCatalogue("caie", IGCSE());
    expect(plain.every((category) => category.products.every((entry) => entry.config === null))).toBe(true);
    expect(plain.map((category) => category.id)).toContain("solved-topical");
    expect(plain.map((category) => category.id)).toContain("solved-yearly");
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

  it("asks for the plan's subject, then its zone and answers, and sets up what the plan includes from them, with nothing chosen for the student (owner brief \"Simplify Student Plan Checkout\", 17 Dec 2026; PC_FIXTURES=1)", async () => {
    vi.stubEnv("PC_FIXTURES", "1");
    const checked = (input: HTMLElement) => (input as HTMLInputElement).checked;
    const first = renderPage("level=igcse&plan=go&step=add-ons");
    // No subject is assumed: a link to the add-ons without one opens the subjects step (owner brief "Separate
    // Subject Selection", 17 Dec 2026) with nothing ticked, and the student's pick keeps the URL there.
    expect(await screen.findByRole("heading", { level: 2, name: "Choose your subjects" })).toBeInTheDocument();
    expect(screen.getAllByRole("checkbox").filter(checked)).toEqual([]);
    fireEvent.click(screen.getByRole("checkbox", { name: "Mathematics 0580" }));
    expect(nav.replace).toHaveBeenLastCalledWith(`/pricing?level=igcse&plan=go&step=subjects&subject=${SUBJECT}`, { scroll: false });
    first.unmount();
    nav.replace.mockClear();

    // The subject chosen, its zone and its questions are still to give: the add-ons wait for them, and nothing is
    // chosen for the student (no zone, no tier).
    const second = renderPage(`level=igcse&plan=go&step=add-ons&subject=${SUBJECT}`);
    expect(await screen.findByRole("heading", { level: 2, name: "Choose your subjects" })).toBeInTheDocument();
    const zone = screen.getByRole("combobox", { name: "Your administrative zone" });
    expect(zone).toHaveTextContent("Choose your zone");
    const tier = screen.getByRole("group", { name: /^Which tier do you sit\?/ });
    expect(within(tier).getAllByRole("radio").filter(checked)).toEqual([]);
    expect(screen.queryByText(/Included products set up for/)).toBeNull();
    // Continue says what is missing and moves there, never on to the add-ons.
    fireEvent.click(screen.getByRole("button", { name: "Continue to add-ons" }));
    expect(screen.getByText("Choose your zone to continue.")).toBeInTheDocument();
    expect(nav.replace).not.toHaveBeenCalledWith(expect.stringContaining("step=add-ons"), expect.anything());
    // The zone once for the purchase, then the subject's answer: each saved in the URL as it is given.
    chooseOption(zone, "Zone 1");
    expect(nav.replace).toHaveBeenLastCalledWith(`/pricing?level=igcse&plan=go&step=add-ons&subject=${SUBJECT}&zone=1`, { scroll: false });
    fireEvent.click(within(tier).getByRole("radio", { name: "Extended" }));
    expect(nav.replace).toHaveBeenLastCalledWith(`/pricing?level=igcse&plan=go&step=add-ons&subject=${SUBJECT}&zone=1&answers=tier%3Aextended`, { scroll: false });
    second.unmount();

    // Given, the subjects step says what the plan's included products are set up for.
    const third = renderPage(`level=igcse&plan=go&step=subjects&${setUp()}`);
    expect(await screen.findByText("Included products set up for Paper 2 and Paper 4, Variant 2")).toBeInTheDocument();
    third.unmount();

    // In the add-ons: what Go includes, set up for the subject and zone, read-only; then one card per product
    // (owner brief "Individual Product Cards", 16 Dec 2026), each optional, with no set-up to make.
    renderPage(`level=igcse&plan=go&step=add-ons&${setUp()}`);
    const included = await screen.findByRole("region", { name: "Included in your plan" });
    expect(included).toHaveTextContent("Set up for Mathematics 0580 in Zone 1, for the May/June 2027 exams. Nothing to choose here.");
    expect(cardNames("Included in your plan")).toEqual(["Go includes for Mathematics 0580"]);
    const list = within(included).getByRole("list", { name: "Included with Go" });
    const items = within(list).getAllByRole("listitem");
    expect(items.map((item) => item.querySelector(".spcw-incl-item__name")?.textContent)).toEqual(["Basic Predicted Papers", "Compiled Past Papers", "Premium Notes/Books"]);
    expect(items[0]).toHaveTextContent("Exam sessionMay/Jun 2027VariantVariant 2");
    expect(items[1]).toHaveTextContent("CoverageLatest 3 yearsPapersPaper 2, Paper 4VariantVariant 2");
    for (const item of items) expect(item).toHaveTextContent("Included");
    expect(within(included).queryAllByRole("button")).toEqual([]);
    expect(within(included).queryAllByRole("radio")).toEqual([]);
    expect(cardNames("Optional add-ons")).toEqual([
      "More Predicted Paper variants",
      "Compiled Past Papers",
      "Topical Past Papers",
      "Topical Solved Past Papers",
      "Yearly Solved Past Papers",
      "Practice/Mock Papers",
      "Premium Notes/Books",
    ]);
    expect(screen.queryByRole("region", { name: "Study products" })).toBeNull();
    expect(screen.queryByRole("group", { name: "Product category" })).toBeNull();
    expect(screen.queryByText(/Needs options|included products configured|Select options/)).toBeNull();
    // Each says whether the plan includes some of it, to add more, or is optional.
    expect(screen.getByRole("region", { name: "Compiled Past Papers" })).toHaveTextContent("Priced per productPart of Go · add more");
    expect(screen.getByRole("region", { name: "Compiled Past Papers" })).toHaveTextContent("Multi-year paper bundles organized cleanly by component.");
    expect(screen.getByRole("region", { name: "Practice/Mock Papers" })).toHaveTextContent("Priced per productOptional add-on");
    // Nothing to set up, so every card is folded until the student opens one.
    for (const name of cardNames("Optional add-ons")) expect(cardToggle(name!)).toHaveAttribute("aria-expanded", "false");
    // A product Go doesn't include is an add-on at its own price, in its own card, added only with "Add to plan".
    const again = screen.getByRole("region", { name: "Practice/Mock Papers" });
    fireEvent.click(cardToggle("Practice/Mock Papers"));
    const optional = within(again).getByRole("group", { name: "Practice/Mock Papers · optional" });
    // The open subject's tab decides the product (owner brief "Multi-Subject Student Plans", 16 Dec 2026): no subject to pick.
    expect(within(optional).queryByRole("combobox", { name: "Subject" })).toBeNull();
    expect(optional.querySelector(".spcw-prod__verdict")).toHaveTextContent("Optional add-on");
    fireEvent.click(within(optional).getByRole("button", { name: "Add to plan" }));
    expect(nav.replace).toHaveBeenLastCalledWith(`/pricing?level=igcse&plan=go&step=add-ons&${setUp()}&products=caie-igcse-mathematics-0580-practice-papers`, { scroll: false });
  });

  it("lists an added product in its own card and counts it there, folded or open (owner brief, 16 Dec 2026; PC_FIXTURES=1)", async () => {
    vi.stubEnv("PC_FIXTURES", "1");
    const solved = "caie-igcse-mathematics-0580-solved-papers~0580-sol-topical-y5-p1-v1-pkg-basic";
    renderPage(`level=igcse&plan=go&step=add-ons&${setUp()}&${new URLSearchParams({ products: `${solved},caie-igcse-mathematics-0580-practice-papers` })}`);
    const topicalSolved = await screen.findByRole("region", { name: "Topical Solved Past Papers" });
    // A solved product goes to its own type's card, never to another solved card.
    expect(topicalSolved).toHaveTextContent("Optional add-on · 1 added");
    expect(within(topicalSolved).getByRole("list", { name: "Topical Solved Past Papers added to your plan" })).toHaveTextContent("Latest 5 years · Paper 1 · Variant 1 · Basic");
    expect(screen.getByRole("region", { name: "Yearly Solved Past Papers" }).querySelector(".spcw-addon__sum")).toHaveTextContent(/^Optional add-on$/);
    expect(screen.getByRole("region", { name: "Practice/Mock Papers" })).toHaveTextContent("Optional add-on · 1 added");
  });

  it("keeps a live cart beside step 2: what the plan includes apart from each paid add-on with its options and price, removable there, and the total from one quote (PC_FIXTURES=1)", async () => {
    vi.stubEnv("PC_FIXTURES", "1");
    // Go includes Variant 2 in Zone 1; Variant 1 is an add-on at its own price.
    const extraId = fixtureVariant("v1", "pkg-basic");
    const solved = "caie-igcse-mathematics-0580-solved-papers~0580-sol-topical-y5-p1-v1-pkg-basic";
    const practice = "caie-igcse-mathematics-0580-practice-papers";
    const base = setUp([extraId]);
    renderPage(`level=igcse&plan=go&step=add-ons&${base}&${new URLSearchParams({ products: `${solved},${practice}` })}`);
    const sum = screen.getByRole("complementary", { name: "Your Go plan" });
    const cart = await within(sum).findByRole("list", { name: "Your add-ons" });
    expect(sum.querySelector(".spcw-sum__subject")).toHaveTextContent("Mathematics 0580");
    const [extra, ...lines] = resolvePlanProducts("caie", IGCSE(), [extraId, solved, practice]);
    // Every paid line, in the order chosen, with its options and its own price.
    const rows = within(cart).getAllByRole("listitem");
    expect(rows).toHaveLength(3);
    [extra!, ...lines].forEach((line, index) => {
      if (line.detail) expect(rows[index]).toHaveTextContent(line.detail);
      expect(rows[index]).toHaveTextContent(`$${line.price.amount!.toFixed(2)}`);
      expect(within(rows[index]!).getByText("Sample")).toBeInTheDocument();
    });
    expect(rows[0]).toHaveTextContent("Predicted Papers: Mathematics 0580");
    expect(cart).not.toHaveTextContent("Included");
    // What Go includes, set up for the subject and zone: each "Included", one row per product, with nothing to change or remove.
    const included = within(sum).getByRole("list", { name: "Included in your plan" });
    const setups = within(included).getAllByRole("listitem");
    expect(setups).toHaveLength(3);
    expect(setups[0]).toHaveTextContent(/Basic Predicted Papers: Mathematics 0580.*May\/Jun 2027 · Variant 2.*Included/);
    expect(setups[1]).toHaveTextContent(/Mathematics 0580 Compiled Past Papers.*Latest 3 years · Paper 2, Paper 4 · Variant 2.*Included/);
    expect(setups[2]).toHaveTextContent(/Mathematics 0580 Premium Notes\/Books.*Included/);
    expect(within(included).queryAllByRole("button")).toEqual([]);
    const addons = [extra!, ...lines].reduce((all, line) => all + Math.round(line.price.amount! * 100), 0) / 100;
    expect(sum.querySelector(".spcw-totals")).toHaveTextContent(`Go plan$79.00Add-ons$${addons.toFixed(2)}DiscountsNone`);
    expect(sum.querySelector(".spcw-totals__total")).toHaveTextContent(`Demo totalSample$${(79 + addons).toFixed(2)}`);
    // Remove from the summary changes the same selection as step 2's own Remove: one URL, one quote.
    const practiceName = lines[1]!.detail ? `Remove ${lines[1]!.label}, ${lines[1]!.detail}` : `Remove ${lines[1]!.label}`;
    fireEvent.click(within(cart).getByRole("button", { name: practiceName }));
    expect(nav.replace).toHaveBeenLastCalledWith(`/pricing?level=igcse&plan=go&step=add-ons&${base}&${new URLSearchParams({ products: solved })}`, { scroll: false });
    // A second change builds on the first, so neither is lost.
    fireEvent.click(within(cart).getByRole("button", { name: `Remove Predicted Papers: Mathematics 0580, ${extra!.detail}` }));
    expect(nav.replace).toHaveBeenLastCalledWith(`/pricing?level=igcse&plan=go&step=add-ons&${setUp()}&${new URLSearchParams({ products: solved })}`, { scroll: false });
  });

  it("shows an empty cart until something is added; after a change of plan, an add-on the new plan includes is left out, uncharged and named, and one it doesn't is charged (PC_FIXTURES=1)", async () => {
    vi.stubEnv("PC_FIXTURES", "1");
    const first = renderPage(`level=igcse&plan=go&step=add-ons&${setUp()}`);
    const go = screen.getByRole("complementary", { name: "Your Go plan" });
    expect(await within(go).findByText("No add-ons yet. Predicted Papers variants and study products you add show here, with their prices.")).toBeInTheDocument();
    expect(within(go).queryByRole("list", { name: "Your add-ons" })).toBeNull();
    expect(go.querySelector(".spcw-totals__total")).toHaveTextContent("Total$79.00");
    first.unmount();
    // Chosen with Go, then the plan changed to Pro: Pro includes the latest 3 years of Topical Solved (Basic) for the
    // subject's papers and variant, and Practice/Mock Papers, so neither add-on is charged: each is named.
    const practice = INCLUDED.practice[0]!;
    const chosen = new URLSearchParams({ products: `${INCLUDED.solvedTopical[0]},${practice}` });
    const second = renderPage(`level=igcse&plan=pro&step=add-ons&${setUp()}&${chosen}`);
    const sum = screen.getByRole("complementary", { name: "Your Pro plan" });
    const already = await within(sum).findByRole("list", { name: "Already in Pro, so not charged:" });
    const named = (line: { label: string; detail?: string }) => (line.detail ? `${line.label} · ${line.detail}` : line.label);
    expect(within(already).getAllByRole("listitem").map((row) => row.textContent)).toEqual(resolvePlanProducts("caie", IGCSE(), [INCLUDED.solvedTopical[0]!, practice]).map(named));
    expect(within(sum).getByRole("list", { name: "Included in your plan" })).toHaveTextContent("Mathematics 0580 Topical Solved Past Papers");
    expect(within(sum).queryByRole("list", { name: "Your add-ons" })).toBeNull();
    expect(sum.querySelector(".spcw-totals__total")).toHaveTextContent("Total$199.00");
    second.unmount();
    // Back to Go, which includes neither: both are add-ons again, each at its own price, never dropped.
    renderPage(`level=igcse&plan=go&step=add-ons&${setUp()}&${chosen}`);
    const back = screen.getByRole("complementary", { name: "Your Go plan" });
    const cart = await within(back).findByRole("list", { name: "Your add-ons" });
    expect(within(cart).getAllByRole("listitem")).toHaveLength(2);
    expect(within(back).queryByRole("list", { name: "Already in Go, so not charged:" })).toBeNull();
    const paid = resolvePlanProducts("caie", IGCSE(), [INCLUDED.solvedTopical[0]!, practice]).reduce((all, line) => all + Math.round(line.price.amount! * 100), 0) / 100;
    expect(back.querySelector(".spcw-totals__total")).toHaveTextContent(`$${(79 + paid).toFixed(2)}`);
  });

  it("keeps every sample option's id in the URL, however long its subject's name", () => {
    // O Level Mathematics (Syllabus D) 4024: a 72-character variation id, once dropped by a 60-character limit.
    const variant = "caie-o-level-mathematics-syllabus-d-4024-predicted-papers~caie-o-level-mathematics-syllabus-d-4024-pred-2027-may-jun-v1-pkg-basic";
    const longest = "caie-igcse-information-and-communication-technology-0417-predicted-papers~caie-igcse-information-and-communication-technology-0417-pred-2027-may-jun-all-pkg-premium";
    expect(selectionFromParam(`${variant},${longest}`)).toEqual({ included: null, added: [variant, longest] });
    const product = "caie-o-level-mathematics-syllabus-d-4024-solved-papers~caie-o-level-mathematics-syllabus-d-4024-sol-topical-y3-p1-pkg-basic";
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

  it("never charges what a plan includes: paid add-ons wait, uncharged, for the subject and its details, then are charged in any order (owner briefs, 16 and 17 Dec 2026)", async () => {
    // The owner's example: Plus ($129) includes Compiled Past Papers. Added as a paid product before the subject, it cost $13.
    const compiled = product("compiled~a", "compiled-past-papers", 13, { years: ["y3"], paper: ["p2"], variant: ["v2"] });
    const other = { ...product("physics-topical~a", "topical-papers", 9.5), subject: "Physics 0625", subjectId: "physics-0625" };
    const topical = product("topical~mine", "topical-papers", 9.5, { years: ["y3"], paper: ["p2"], variant: ["v2"] });
    const lines = [pred("v1", PKG.plus, 25), pred("v2", PKG.plus, 25), compiled, other, topical];
    const offer = { lines, subjects: [SUBJECT, "physics-0625"] };
    const before = planQuote(studentPlan("plus"), { ...NO_ADDONS, products: [compiled.id, other.id] }, offer);
    expect(before.total).toEqual(usd(129));
    expect(before.addonTotal).toEqual(usd(0));
    expect(before.lines.map((line) => line.kind)).toEqual(["plan"]);
    // Kept and shown, never dropped without a word: they wait for the subject.
    expect(before.selection.products).toEqual([compiled.id, other.id]);
    expect(before.held.map((line) => line.id)).toEqual([`product-${compiled.id}`, `product-${other.id}`]);
    expect(before.problems).toEqual(["subject-required"]);
    expect(addonsOpen(before)).toBe(false);
    // The subject chosen, its zone or an essential answer still to give: what Plus includes isn't known yet, so they still wait.
    const waiting = planQuote(studentPlan("plus"), { ...NO_ADDONS, subject: SUBJECT, products: [compiled.id, other.id] }, { ...offer, detailsMissing: true });
    expect(waiting.problems).toEqual(["details-required"]);
    expect(waiting.held.map((line) => line.id)).toEqual([`product-${compiled.id}`, `product-${other.id}`]);
    expect(waiting.total).toEqual(usd(129));
    expect(addonsOpen(waiting)).toBe(false);
    // Given: Plus's own Compiled Past Papers and Topical Past Papers are worked out for the subject (`included`). The paid
    // Compiled Past Papers are what Plus includes, so they are left out, at no charge, and named; the genuine extra is charged.
    const given = { ...offer, included: [vid("plus", "v1"), compiled.id, topical.id] };
    const chosen = planQuote(studentPlan("plus"), { ...NO_ADDONS, subject: SUBJECT, products: [compiled.id, other.id] }, given);
    expect(chosen.selection.includes).toEqual([compiled.id, topical.id]);
    expect(chosen.selection.products).toEqual([other.id]);
    expect(chosen.alreadyIncluded.map((line) => line.id)).toEqual([compiled.id]);
    expect(chosen.lines.filter((line) => line.kind === "included-product").map((line) => line.price)).toEqual([null, null]);
    expect(chosen.held).toEqual([]);
    expect(chosen.lines.filter((line) => line.kind === "product").map((line) => line.id)).toEqual([`product-${other.id}`]);
    expect(chosen.total).toEqual(usd(138.5));
    expect(chosen.problems).toEqual([]);
    expect(addonsOpen(chosen)).toBe(true);
    expect(quoteReady(chosen)).toBe(true);
    // More variants and products, in any order (owner, 17 Dec 2026: "anyone can add remove optional items or anything
    // in any order"): each charged once the details are given, never the included variant again.
    const anyOrder = planQuote(studentPlan("plus"), { ...NO_ADDONS, subject: SUBJECT, added: [vid("plus", "v2"), vid("plus", "v1")], products: [other.id, topical.id] }, given);
    expect(anyOrder.selection.added).toEqual([vid("plus", "v2")]);
    expect(anyOrder.selection.products).toEqual([other.id]);
    expect(anyOrder.alreadyIncluded.map((line) => line.id)).toEqual([topical.id]);
    expect(anyOrder.lines.filter((line) => !line.included && line.kind !== "plan").map((line) => line.id)).toEqual([`added-${vid("plus", "v2")}`, `product-${other.id}`]);
    expect(anyOrder.total).toEqual(usd(163.5));

    // On the plans page (fixtures) a paid product with no subject opens the subjects step first (owner brief "Separate
    // Subject Selection", 17 Dec 2026): nothing is charged while no subject is chosen. (A purchase for a child, one
    // subject chosen beside the add-ons, keeps the add-ons waiting: parent-plan.test.tsx.)
    vi.stubEnv("PC_FIXTURES", "1");
    const first = renderPage(`level=igcse&plan=plus&step=add-ons&${new URLSearchParams({ products: INCLUDED.compiled[0]! })}`);
    expect(await screen.findByRole("heading", { level: 2, name: "Choose your subjects" })).toBeInTheDocument();
    const none = screen.getByRole("complementary", { name: "Your purchase" });
    expect(none).toHaveTextContent("No subjects selected yet");
    expect(none.querySelector(".spcw-totals__total")).toHaveTextContent(/^TotalNone yet$/);
    expect(document.body.textContent).not.toMatch(/\$0\.00/);
    first.unmount();
    // The subject chosen without its zone: still the subjects step, nothing charged.
    const second = renderPage(`level=igcse&plan=plus&step=add-ons&${new URLSearchParams({ subject: SUBJECT, products: INCLUDED.compiled[0]! })}`);
    expect(await screen.findByRole("heading", { level: 2, name: "Choose your subjects" })).toBeInTheDocument();
    second.unmount();
    // Given: it is Plus's own Compiled Past Papers, included, and the summary says so.
    renderPage(`level=igcse&plan=plus&step=add-ons&${setUp()}&${new URLSearchParams({ products: INCLUDED.compiled[0]! })}`);
    const now = screen.getByRole("complementary", { name: "Your Plus plan" });
    const already = await within(now).findByRole("list", { name: "Already in Plus, so not charged:" });
    expect(already).toHaveTextContent("Mathematics 0580 Compiled Past Papers");
    expect(within(now).queryByRole("list", { name: "Your add-ons" })).toBeNull();
    expect(now.querySelector(".spcw-totals__total")).toHaveTextContent("$129.00");
  });

  it("tells Pro what it includes for the subject, and still sells more coverage and upgrades at their full prices (PC_FIXTURES=1)", async () => {
    vi.stubEnv("PC_FIXTURES", "1");
    const proSet = renderPage(`level=igcse&plan=pro&step=add-ons&${setUp()}`);
    // What Pro includes for Mathematics 0580 in Zone 1, Extended: set up for the student, read-only.
    const list = await screen.findByRole("list", { name: "Included with Pro" });
    const items = within(list).getAllByRole("listitem");
    expect(items.map((item) => item.querySelector(".spcw-incl-item__name")?.textContent)).toEqual([
      "Pro Predicted Papers",
      "Compiled Past Papers",
      "Topical Past Papers",
      "Topical Solved Past Papers",
      "Practice/Mock Papers",
      "Premium Notes/Books",
    ]);
    expect(items[3]).toHaveTextContent("CoverageLatest 3 yearsPapersPaper 2, Paper 4VariantVariant 2PackageBasic");
    // Every product is still on sale for more: Pro's own say so; Yearly Solved, which Pro doesn't include, is optional.
    expect(cardNames("Optional add-ons")).toEqual([
      "More Predicted Paper variants",
      "Compiled Past Papers",
      "Topical Past Papers",
      "Topical Solved Past Papers",
      "Yearly Solved Past Papers",
      "Practice/Mock Papers",
      "Premium Notes/Books",
    ]);
    for (const name of ["Compiled Past Papers", "Topical Past Papers", "Topical Solved Past Papers", "Practice/Mock Papers", "Premium Notes/Books"]) {
      expect(screen.getByRole("region", { name }).querySelector(".spcw-addon__sum"), name).toHaveTextContent(/^Part of Pro · add more$/);
    }
    expect(screen.getByRole("region", { name: "Yearly Solved Past Papers" }).querySelector(".spcw-addon__sum")).toHaveTextContent(/^Optional add-on$/);
    // Each option says what it is to Pro: included, more coverage, an upgrade, or an add-on.
    const setProducts = screen.getByRole("region", { name: "Topical Solved Past Papers" });
    expect(setProducts).toHaveTextContent("What Pro includes is listed under Included in your plan. Longer coverage, other papers or variants are charged at their full prices.");
    fireEvent.click(cardToggle("Topical Solved Past Papers"));
    const more = within(setProducts).getByRole("group", { name: "Topical Solved Past Papers · optional" });
    expect(within(more).queryByRole("combobox", { name: "Subject" })).toBeNull();
    const pick = (title: string, group: string, value: RegExp) =>
      fireEvent.click(within(within(more).getByRole("group", { name: `Mathematics 0580 ${title}: ${group}` })).getByRole("radio", { name: value }));
    for (const [group, value] of [["Years", /3 years/], ["Paper", /^Paper 2/], ["Variant", /^Variant 2/], ["Package", /^Basic/]] as const) pick("Topical Solved Past Papers", group, value);
    expect(within(more).getByRole("button", { name: "Included" })).toBeDisabled();
    expect(more.querySelector(".spcw-prod__price")).toHaveTextContent("Included with Pro");
    pick("Topical Solved Past Papers", "Years", /5 years/);
    expect(more.querySelector(".spcw-prod__verdict")).toHaveTextContent("Additional coverage");
    expect(more).toHaveTextContent("More than Pro includes (longer coverage, or other papers or variants), charged at its full price: no upgrade price is set.");
    expect(within(more).getByRole("button", { name: "Add to plan" })).toBeEnabled();
    // Another paper than the ones Pro includes is more coverage too.
    pick("Topical Solved Past Papers", "Years", /3 years/);
    pick("Topical Solved Past Papers", "Paper", /^Paper 1/);
    expect(more.querySelector(".spcw-prod__verdict")).toHaveTextContent("Additional coverage");
    pick("Topical Solved Past Papers", "Paper", /^Paper 2/);
    pick("Topical Solved Past Papers", "Package", /^Pro/);
    expect(more.querySelector(".spcw-prod__verdict")).toHaveTextContent("Upgrade");
    expect(more).toHaveTextContent("A fuller package than Pro includes, charged at its full price: no upgrade price is set.");
    expect(within(more).getByRole("button", { name: "Add to plan" })).toBeEnabled();
    fireEvent.click(cardToggle("Yearly Solved Past Papers"));
    const yearly = within(screen.getByRole("region", { name: "Yearly Solved Past Papers" })).getByRole("group", { name: "Yearly Solved Past Papers · optional" });
    expect(within(yearly).queryByRole("combobox", { name: "Subject" })).toBeNull();
    for (const [group, value] of [["Years", /3 years/], ["Paper", /^Paper 1/], ["Variant", /^Variant 1/], ["Package", /^Basic/]] as const)
      fireEvent.click(within(within(yearly).getByRole("group", { name: `Mathematics 0580 Yearly Solved Past Papers: ${group}` })).getByRole("radio", { name: value }));
    expect(yearly.querySelector(".spcw-prod__verdict")).toHaveTextContent("Optional add-on");
    proSet.unmount();

    // Ultra: its 3 years of Yearly Solved are included and never sold again; 10 years are, at full price.
    renderPage(`level=igcse&plan=ultra&step=add-ons&${setUp()}`);
    const ultra = await screen.findByRole("region", { name: "Yearly Solved Past Papers" });
    // Ultra includes every product IGCSE sells (no combined Topical & Yearly card): each card adds more of it.
    for (const name of cardNames("Optional add-ons").slice(1)) {
      expect(screen.getByRole("region", { name: name! }).querySelector(".spcw-addon__sum"), name!).toHaveTextContent(/^Part of Ultra · add more$/);
    }
    fireEvent.click(cardToggle("Yearly Solved Past Papers"));
    const add = within(ultra).getByRole("group", { name: "Yearly Solved Past Papers · optional" });
    expect(within(add).queryByRole("combobox", { name: "Subject" })).toBeNull();
    const choose = (group: string, value: RegExp) =>
      fireEvent.click(within(within(add).getByRole("group", { name: `Mathematics 0580 Yearly Solved Past Papers: ${group}` })).getByRole("radio", { name: value }));
    choose("Paper", /^Paper 2/);
    choose("Variant", /^Variant 2/);
    choose("Package", /^Basic/);
    choose("Years", /3 years/);
    expect(within(add).getByRole("button", { name: "Included" })).toBeDisabled();
    expect(add).toHaveTextContent("Included with Ultra");
    choose("Years", /10 years/);
    const button = within(add).getByRole("button", { name: "Add to plan" });
    expect(button).toBeEnabled();
    expect(add.querySelector(".spcw-prod__verdict")).toHaveTextContent("Additional coverage");
    fireEvent.click(button);
    const longer = new URLSearchParams({ products: "caie-igcse-mathematics-0580-solved-papers~0580-sol-yearly-y10-p2-v2-pkg-basic" }).toString();
    expect(nav.replace).toHaveBeenLastCalledWith(expect.stringContaining(longer), { scroll: false });
  });

  it("carries the subject, its zone and answers and the add-ons into the demo checkout, works out what the plan includes there again, and refuses what the plans page wouldn't allow (PC_FIXTURES=1)", () => {
    vi.stubEnv("PC_FIXTURES", "1");
    const params = (extra: Record<string, string> = {}) =>
      new URLSearchParams({ board: "caie", level: "igcse", plan: "plus", zone: ZONE, subject: SUBJECT, answers: ANSWERS, ...extra });
    const practice = "caie-igcse-mathematics-0580-practice-papers";
    const ok = planCheckoutFromParams(params({ products: practice }), planAddonOffer);
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.snapshot.subjectName).toBe("Mathematics 0580");
      expect(ok.snapshot.lines[0]).toMatchObject({ kind: "plan", label: "Plus plan · Mathematics 0580", amount: 12900 });
      expect(ok.snapshot.lines.find((line) => line.kind === "included-variant")).toMatchObject({ id: `included-${fixtureVariant("v2", "pkg-basic")}`, label: "Basic Predicted Papers: Mathematics 0580", amount: null, included: true });
      // Each included product with the options worked out for Zone 1, Extended, never charged.
      const expected = resolvePlanProducts("caie", IGCSE(), PLAN_INCLUDES.plus).map((line) => [line.label, line.detail || null, null]);
      expect(ok.snapshot.lines.filter((line) => line.kind === "included-product").map((line) => [line.label, line.detail ?? null, line.amount])).toEqual(expected);
      const productLine = ok.snapshot.lines.find((line) => line.kind === "product")!;
      expect(productLine).toMatchObject({ label: "Mathematics 0580 Practice/Mock Papers", included: false, sample: true });
      expect(ok.snapshot.total).toBe(12900 + productLine.amount!);
      expect(ok.snapshot.sampleTotal).toBe(true);
    }
    // What the plan includes is never read from the link: an earlier link's included variant (marked +) or set-ups
    // (`includes=`) are ignored for what the subject and zone give.
    const old = planCheckoutFromParams(params({ variants: `+${fixtureVariant("v1", "pkg-premium")}`, includes: INCLUDED.topical.join(",") }), planAddonOffer);
    expect(old.ok).toBe(true);
    if (old.ok) {
      expect(old.snapshot.lines.find((line) => line.kind === "included-variant")).toMatchObject({ id: `included-${fixtureVariant("v2", "pkg-basic")}` });
      expect(old.snapshot.total).toBe(12900);
    }
    // No subject, or no zone or answer: refused, saying what is missing.
    expect(planCheckoutFromParams(params({ subject: "" }), planAddonOffer)).toMatchObject({ ok: false, reason: "Choose the subject your Plus plan covers." });
    const details = "Choose your zone and answer the questions for this subject on the Subjects step.";
    expect(planCheckoutFromParams(params({ zone: "" }), planAddonOffer)).toMatchObject({ ok: false, reason: details });
    expect(planCheckoutFromParams(params({ answers: "" }), planAddonOffer)).toMatchObject({ ok: false, reason: details });
    expect(planCheckoutFromParams(params({ zone: "", products: practice }), planAddonOffer)).toMatchObject({ ok: false, reason: details });
    // Unknown, or without the shop's lookup: refused, never dropped silently.
    expect(planCheckoutFromParams(params({ products: "nope" }), planAddonOffer)).toMatchObject({ ok: false, reason: "One of the products isn’t offered with this plan. Review your add-ons." });
    expect(planCheckoutFromParams(params({ products: practice }))).toMatchObject({ ok: false });
    // A product the plan already includes, asked for again as an add-on.
    expect(planCheckoutFromParams(params({ products: INCLUDED.topical[0]! }), planAddonOffer)).toMatchObject({ ok: false, reason: "One of the products is already part of this plan. Review your add-ons." });
    // The included variant asked for as a paid one, or an unknown one: refused.
    expect(planCheckoutFromParams(params({ variants: fixtureVariant("v2", "pkg-basic") }), planAddonOffer)).toMatchObject({
      ok: false,
      reason: "One of the Predicted Papers variants is already part of this plan. Review your add-ons.",
    });
    expect(planCheckoutFromParams(params({ variants: `${fixtureVariant("v1", "pkg-basic")},${PRED}~nope` }), planAddonOffer)).toMatchObject({
      ok: false,
      reason: "One of the Predicted Papers variants isn’t offered with this plan. Review your add-ons.",
    });
    // A paid variant that isn't the included one is charged at its own price.
    const extra = planCheckoutFromParams(params({ variants: fixtureVariant("v1", "pkg-basic") }), planAddonOffer);
    expect(extra.ok).toBe(true);
    if (extra.ok) expect(extra.snapshot.lines.filter((line) => line.kind === "variant").map((line) => line.id)).toEqual([`added-${fixtureVariant("v1", "pkg-basic")}`]);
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

  it("names the compiled product's plan benefit Bulk Download Past Papers in the cards, the table and the questions, while the product keeps Compiled Past Papers (owner, 16 Dec 2026)", () => {
    expect(COMPILED_PAST_PAPERS_TITLE).toBe("Compiled Past Papers");
    expect(BULK_DOWNLOAD_BENEFIT).toBe("Bulk Download Past Papers");
    renderPage("level=igcse");
    const table = screen.getByRole("table", { name: /feature by feature/ });
    expect(within(table).getByText("Bulk Download Past Papers")).toBeInTheDocument();
    expect(within(table).queryByText("Compiled Past Papers")).toBeNull();
    for (const card of planCards()) {
      expect(card.textContent!.split("Bulk Download Past Papers")).toHaveLength(2);
      expect(card.textContent).not.toContain("Compiled Past Papers");
    }
    expect(JSON.stringify(PLAN_FAQS)).toContain("Bulk Download Past Papers");
    expect(JSON.stringify([STUDENT_PLAN_TIERS, PLAN_FAQS])).not.toContain("Compiled Past Papers");
    // The product, its catalogue category and its shop page keep the official name.
    expect(planCoverageRules(studentPlan("go")).find((rule) => rule.category === "compiled-past-papers")?.benefits).toEqual(["Bulk Download Past Papers"]);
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

  it("shows four steps with the first current, and the later ones closed until a plan is chosen (owner brief \"Separate Subject Selection\", 17 Dec 2026)", () => {
    renderPage("level=igcse");
    const steps = screen.getByRole("navigation", { name: "Plan steps" });
    expect(within(steps).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["1Student Plan", "2Subjects", "3Add-ons", "4Review & checkout"]);
    expect(within(steps).getByText("Student Plan").closest("[aria-current]")).toHaveAttribute("aria-current", "step");
    expect(within(steps).queryAllByRole("button")).toHaveLength(0);
    // No add-ons tab or add-on cards beside the plans (owner brief, 14 Dec 2026). The comparison table below names the pass.
    expect(screen.queryByRole("tab")).toBeNull();
    expect(within(document.querySelector<HTMLElement>(".spcw")!).queryByText("AI Pro pass")).toBeNull();
  });

  it("shows the four plans by name only, with their prices, benefits and buttons", () => {
    const { container } = renderPage("level=igcse");
    const cards = planCards();
    expect(cards.map((card) => within(card).getByRole("heading", { level: 2 }).textContent)).toEqual(["Go", "Plus", "Pro", "Ultra"]);
    expect(container.textContent).not.toMatch(/PapaCambridge (Go|Plus|Pro|Ultra)\b/);
    expect(cards.map((card) => card.querySelector(".spc-card__amount")?.textContent)).toEqual(["$79", "$129", "$199", "$249"]);
    // The owner's matrix (15 Dec 2026) states no AI usage multiples, so no label or line under the price says one.
    for (const card of cards) {
      expect(card.querySelector(".spc-card__eyebrow, .spc-card__note"), card.dataset.plan).toBeNull();
      expect(card.textContent, card.dataset.plan).not.toMatch(/\b(2|5|10)x\b|Free forever|free account|Standard AI usage/);
    }
    for (const card of cards) {
      expect(card).toHaveTextContent("USD · one-time");
      expect(card).not.toHaveTextContent(/per session|per month|per year/);
      // Under the price, the exam series the plan runs through, for the board chosen (owner brief "Pricing Card Payment & Exam Access Wording", 16 Dec 2026).
      expect(card.querySelector(".spc-card__access")).toHaveTextContent("Full access through your May/June 2027 CAIE exams");
    }
    expect(cards[0]).toHaveTextContent("$79USD · one-time");
    // Each card names the plan below it (owner, 16 Dec 2026), then lists its complete package.
    expect(cards.map((card) => card.querySelector(".spc-card__lead")?.textContent)).toEqual([
      "Everything in Free, and:",
      "Everything in Go, and:",
      "Everything in Plus, and:",
      "Everything in Pro, and:",
    ]);
    for (const card of cards) expect(card.textContent, card.dataset.plan).not.toMatch(/What’s included|and more/);
    // Go keeps its neutral look as the entry plan, though it now costs $79.
    expect(cards.map((card) => card.hasAttribute("data-neutral"))).toEqual([true, false, false, false]);
    expect(within(cards[0]!).getByRole("button", { name: "Get started: Go" })).toHaveClass("spc-btn--outline");
    expect(container.textContent).not.toMatch(OLD_PLANS);
  });

  it("chooses a plan and moves to the subjects step, for Go too, without starting checkout", () => {
    renderPage("level=igcse");
    const [go, , , ultra] = planCards();
    fireEvent.click(within(ultra!).getByRole("button", { name: "Get started: Ultra" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/pricing?level=igcse&plan=ultra&step=subjects", { scroll: false });
    fireEvent.click(within(go!).getByRole("button", { name: "Get started: Go" }));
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
    expect(ultra!.querySelectorAll(".spc-card__list > li")).toHaveLength(5);
    expect(ultra!.querySelectorAll(".spc-card__also > li")).toHaveLength(16);
    // Its own Predicted Papers level only: never Basic and Pro beside Premium.
    expect(within(ultra!).getByText("Premium Predicted Papers")).toBeInTheDocument();
    expect(within(ultra!).queryByText(/^(Basic|Pro) Predicted Papers$/)).toBeNull();
    expect(ultra!.querySelector(".spc-card__list > li b")!.firstChild?.textContent).toBe("Yearly Solved Past Papers");
    // Its AI usage benefit once: Near-Unlimited AI Usage, which Pro's card calls Higher AI Usage Limits.
    expect(within(ultra!).queryByText("Higher AI Usage Limits")).toBeNull();
    expect(within(ultra!).getByText("Near-Unlimited AI Usage")).toBeInTheDocument();
    expect(within(pro!).getByText("Higher AI Usage Limits")).toBeInTheDocument();
    // The comparison table still ticks both for Ultra: Ultra has higher limits than Plus too.
    const row = within(screen.getByRole("table", { name: /feature by feature/ })).getByText("Higher AI Usage Limits").closest("tr")!;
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

describe("plans page: step 2, add-ons beside a live preview", () => {
  const preview = (name: string) => screen.getByRole("complementary", { name: `Your ${name} plan` });

  it("offers Go the Predicted Paper variants like every plan, and nothing else (owner, 15 Dec 2026)", async () => {
    renderPage(`level=igcse&plan=go&step=add-ons&subject=${SUBJECT}`);
    expect(screen.getByRole("heading", { level: 2, name: "Add-ons for Go" })).toBeInTheDocument();
    // What the plan includes is set up for the student; add-ons are optional (owner brief "Simplify Student Plan
    // Checkout", 17 Dec 2026). The subjects are chosen in a step of their own before this one (owner brief "Separate
    // Subject Selection", 17 Dec 2026).
    expect(screen.getByText("Each subject's plan is set up for you. See what it includes, then add any optional products you'd like.")).toBeInTheDocument();
    expect(screen.queryByText(/All optional/)).toBeNull();
    for (const name of ["AI Pro pass", "AI credits"]) expect(screen.queryByRole("region", { name })).toBeNull();
    // Go includes one variant at its level for the plan's subject (owner, 16 Dec 2026); more are charged at their full prices.
    const predicted = await screen.findByRole("region", { name: "More Predicted Paper variants" });
    expect(predicted).toHaveTextContent("Your included variant is listed under Included in your plan. More variants are charged at their full individual prices.");
    // A normal build has no confirmed Predicted Papers variant: none is set up, and nothing is chosen in its place.
    const included = screen.getByRole("region", { name: "Included in your plan" });
    await waitFor(() => expect(included).toHaveTextContent("Basic Predicted Papers · Its options and prices aren’t confirmed yet."));
    expect(included).toHaveTextContent("These aren’t charged, and nothing is chosen in their place.");
    expect(screen.queryByText(/Predicted Papers aren’t part of Go/)).toBeNull();
    expect(within(preview("Go")).getByText("No add-ons yet. Predicted Papers variants and study products you add show here, with their prices.")).toBeInTheDocument();
    expect(preview("Go").querySelector(".spcw-totals__total")).toHaveTextContent("$79");
  });

  it("shows the plan, its add-ons and the price beside them, with the plan's included features one click away (owner, 15 and 16 Dec 2026)", () => {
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
    expect(within(sum).getByText("Your add-ons")).toBeInTheDocument();
    // Discounts always have a row: none is approved, so none.
    expect(sum.querySelector(".spcw-totals")).toHaveTextContent("DiscountsNone");
    expect(sum.querySelector(".spcw-totals__total")).not.toBeNull();
    unmount();
    // The review still lists what the plan includes.
    renderPage("level=igcse&plan=plus&step=review&variants=v1");
    const included = screen.getByRole("region", { name: "Included benefits" });
    expect(within(included).getByText("Included with your plan")).toBeInTheDocument();
    expect(within(included).getByText("MCQ Solver")).toBeInTheDocument();
  });

  it("ignores an AI Pro pass or AI credits in the URL: nothing to tick and nothing in the total", () => {
    renderPage("level=igcse&plan=go&step=add-ons&pass=1&credits=c1");
    expect(screen.queryByRole("checkbox", { name: /AI Pro pass/ })).toBeNull();
    expect(screen.queryByRole("group", { name: "AI credits · optional" })).toBeNull();
    const sum = preview("Go");
    expect(within(sum).queryByText("Unlocked through your add-ons")).toBeNull();
    expect(sum).not.toHaveTextContent(/AI Pro pass|AI credits/);
    expect(sum.querySelector(".spcw-totals__total")).toHaveTextContent("$79");
  });

  it("offers Pro and Ultra only paper variants, one included at the plan's depth and more priced on their own", async () => {
    const { unmount } = renderPage(`level=igcse&plan=pro&step=add-ons&subject=${SUBJECT}&pass=1`);
    expect(screen.queryByRole("region", { name: "AI Pro pass" })).toBeNull();
    expect(screen.queryByRole("region", { name: "AI credits" })).toBeNull();
    expect(await screen.findByRole("region", { name: "More Predicted Paper variants" })).toHaveTextContent("More variants are charged at their full individual prices.");
    // The one Pro includes is at Pro's own depth (here not yet confirmed for sale in a normal build).
    const notSetUp = (name: string) => expect(screen.getByRole("region", { name: "Included in your plan" })).toHaveTextContent(`${name} · Its options and prices aren’t confirmed yet.`);
    await waitFor(() => notSetUp("Pro Predicted Papers"));
    const sum = preview("Pro");
    expect(sum.querySelector(".spcw-totals__total")).toHaveTextContent("$199");
    expect(within(sum).queryByText("Unlocked through your add-ons")).toBeNull();
    unmount();
    renderPage(`level=igcse&plan=ultra&step=add-ons&subject=${SUBJECT}&pass=1`);
    await waitFor(() => notSetUp("Premium Predicted Papers"));
    expect(screen.queryByRole("region", { name: "AI Pro pass" })).toBeNull();
    expect(preview("Ultra").querySelector(".spcw-totals__total")).toHaveTextContent("$249");
  });

  it("goes back to the plans and on to the review, keeping every choice", async () => {
    // A normal build has nothing to set up, but a plan still covers a subject: chosen first, in the subjects step,
    // which a link to the add-ons without one opens (owner brief "Separate Subject Selection", 17 Dec 2026).
    const { unmount } = renderPage("level=igcse&plan=plus&step=add-ons&variants=v1");
    expect(await screen.findByRole("heading", { level: 2, name: "Choose your subjects" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Continue to add-ons" }));
    expect(nav.replace).not.toHaveBeenCalled();
    const search = screen.getByRole("searchbox", { name: "Search subjects" });
    await waitFor(() => expect(document.activeElement).toBe(search));
    expect(search).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Choose at least one subject to continue.")).toBeInTheDocument();
    unmount();
    const chosen = `level=igcse&plan=plus&step=add-ons&subject=${SUBJECT}&variants=v1`;
    renderPage(chosen);
    await waitFor(() => expect(screen.queryByText("Loading products…")).toBeNull());
    // Plus's products are sold for the subject, but their options and prices aren't confirmed in a normal build:
    // said so, never "nothing to set up" (owner brief "Individual Product Cards", 16 Dec 2026), and nothing is
    // chosen in their place.
    const included = screen.getByRole("region", { name: "Included in your plan" });
    expect(included).toHaveTextContent("Not set up for Mathematics 0580");
    expect(included).toHaveTextContent("Compiled Past Papers · Its options and prices aren’t confirmed yet.");
    expect(included).toHaveTextContent("These aren’t charged, and nothing is chosen in their place.");
    expect(document.body).not.toHaveTextContent(/nothing to set up/i);
    expect(screen.getByRole("region", { name: "Compiled Past Papers" })).toHaveTextContent("Part of Plus · add more");
    expect(screen.getByRole("region", { name: "Compiled Past Papers" })).toHaveTextContent("This product’s options and price aren’t confirmed yet, so it can’t be added.");
    fireEvent.click(screen.getByRole("button", { name: "Continue to review" }));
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

  it("folds each card away with its choices kept, says what is added, and takes Continue to whatever is missing: the subject's zone or answers (owner briefs, 16 and 17 Dec 2026; PC_FIXTURES=1)", async () => {
    vi.stubEnv("PC_FIXTURES", "1");
    const { unmount } = renderPage(`level=igcse&plan=plus&step=add-ons&${setUp()}`);
    const products = await screen.findByRole("region", { name: "Topical Past Papers" });
    const toggle = cardToggle("Topical Past Papers");
    // Nothing to set up: every card starts folded.
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(document.getElementById(toggle.getAttribute("aria-controls")!)).toHaveAttribute("inert");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    const years = within(products).getByRole("group", { name: "Mathematics 0580 Topical Past Papers: Years" });
    fireEvent.click(within(years).getByRole("radio", { name: /5 years/ }));
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    // Folded: what it is to Plus and what is added, in one line; the choices stay, out of reach until it opens again.
    expect(products.querySelector(".spcw-addon__sum")).toHaveTextContent(/^Part of Plus · add more$/);
    expect(document.getElementById(toggle.getAttribute("aria-controls")!)).toHaveAttribute("inert");
    fireEvent.click(toggle);
    expect(within(years).getByRole("radio", { name: /5 years/ })).toBeChecked();
    // Nothing left to choose: the subject's tab says so, and the review can be reached from the steps or with Continue.
    expect(screen.getByRole("tab", { name: /^Mathematics 0580/ })).toHaveTextContent("Ready for checkout");
    expect(within(screen.getByRole("navigation", { name: "Plan steps" })).getByRole("button", { name: /Review & checkout/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Continue to review" }));
    expect(nav.replace).toHaveBeenLastCalledWith(`/pricing?level=igcse&plan=plus&step=review&${setUp()}`, { scroll: false });
    unmount();
    nav.replace.mockClear();

    // The zone given but not the subject's answer: the add-ons and the review can't be reached yet. Continue says
    // which answer is missing and moves focus to it.
    renderPage(`level=igcse&plan=plus&step=add-ons&${new URLSearchParams({ zone: ZONE, subject: SUBJECT })}`);
    expect(await screen.findByRole("heading", { level: 2, name: "Choose your subjects" })).toBeInTheDocument();
    const steps = screen.getByRole("navigation", { name: "Plan steps" });
    expect(within(steps).queryByRole("button", { name: /Review & checkout/ })).toBeNull();
    expect(within(steps).queryByRole("button", { name: /Add-ons/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Continue to add-ons" }));
    expect(nav.replace).not.toHaveBeenCalled();
    const question = document.getElementById(`plan-q-${SUBJECT}-tier`)!;
    await waitFor(() => expect(document.activeElement).toBe(question));
    expect(question).toHaveAttribute("aria-invalid", "true");
    expect(within(question).getByText("Choose one.")).toBeInTheDocument();
  });

  it("includes Ultra's variant for the subject and zone free and charges the others, with no AI credits on offer, in a labelled demo total (PC_FIXTURES=1)", async () => {
    vi.stubEnv("PC_FIXTURES", "1");
    const v3 = fixtureVariant("v3", "pkg-premium");
    renderPage(`level=igcse&plan=ultra&step=add-ons&${setUp([v3])}&credits=c1`);
    // The included variant, for the plan's subject and zone (Zone 1 sits Variant 2), at Ultra's own depth.
    const list = await screen.findByRole("list", { name: "Included with Ultra" });
    const [variant] = within(list).getAllByRole("listitem");
    expect(variant!.querySelector(".spcw-incl-item__name")).toHaveTextContent("Premium Predicted Papers");
    expect(variant).toHaveTextContent(
      "Exam sessionMay/Jun 2027VariantVariant 2ContentQuestions with Mark Scheme and Detailed Answers plus Latest Cambridge Candidate Responses",
    );
    const predicted = screen.getByRole("region", { name: "More Predicted Paper variants" });
    expect(predicted.querySelector(".spcw-addon__sum")).toHaveTextContent(/^1 more variant added$/);
    const added = within(predicted).getByRole("list", { name: "Predicted Papers variants added" });
    expect(within(added).getAllByRole("listitem")).toHaveLength(1);
    // Sample credit packs exist in this build, but credits are not an add-on here (owner, 15 Dec 2026).
    expect(screen.queryByRole("group", { name: "AI credits · optional" })).toBeNull();
    const sum = preview("Ultra");
    expect(sum).not.toHaveTextContent("AI credits");
    // $249 and one $21.50 sample variant: the included Variant 2 and Ultra's included products are never charged.
    expect(sum.querySelector(".spcw-totals__total")).toHaveTextContent("Demo totalSample$270.50");
    expect(sum).toHaveTextContent("Includes sample add-on prices for this demo. The plan price is the real price.");
    // Removing the paid one keeps the included one, and drops the leftover credits from the URL.
    fireEvent.click(within(added).getByRole("button", { name: "Remove Mathematics 0580 Predicted Papers" }));
    expect(nav.replace).toHaveBeenLastCalledWith(`/pricing?level=igcse&plan=ultra&step=add-ons&${setUp()}`, { scroll: false });
  });

  it("includes the variant the subject's zone sits at the plan's own level, chosen by no one, and sells more at their full prices (owner brief \"Simplify Student Plan Checkout\", 17 Dec 2026; PC_FIXTURES=1)", async () => {
    vi.stubEnv("PC_FIXTURES", "1");
    const includedVariant = async () => {
      const list = await screen.findByRole("list", { name: "Included with Pro" });
      return within(list).getAllByRole("listitem")[0]!;
    };
    // Zone 2 sits Variant 1: Pro includes it at Pro's package, read-only, with nothing to choose.
    const zone2 = renderPage(`level=igcse&plan=pro&step=add-ons&${new URLSearchParams({ zone: "2", subject: SUBJECT, answers: ANSWERS })}`);
    const inZone2 = await includedVariant();
    expect(inZone2.querySelector(".spcw-incl-item__name")).toHaveTextContent("Pro Predicted Papers");
    expect(inZone2).toHaveTextContent("Exam sessionMay/Jun 2027VariantVariant 1");
    const included = screen.getByRole("region", { name: "Included in your plan" });
    expect(within(included).queryAllByRole("radio")).toEqual([]);
    expect(within(included).queryAllByRole("combobox")).toEqual([]);
    expect(screen.queryByRole("button", { name: /Choose as included/ })).toBeNull();
    zone2.unmount();

    // Zone 1 sits Variant 2. More variants can be added at their full prices, never the included one again.
    const base = `level=igcse&plan=pro&step=add-ons&${setUp()}`;
    renderPage(base);
    expect(await includedVariant()).toHaveTextContent("VariantVariant 2");
    fireEvent.click(cardToggle("More Predicted Paper variants"));
    const more = within(screen.getByRole("region", { name: "More Predicted Paper variants" })).getByRole("group", { name: "More variants · optional" });
    const group = (name: string) => within(more).getByRole("group", { name: `Mathematics 0580 Predicted Papers: ${name}` });
    expect(within(more).queryByRole("combobox", { name: "Subject" })).toBeNull();
    fireEvent.click(within(group("Exam session")).getByRole("radio", { name: /^May\/June 2027/ }));
    fireEvent.click(within(group("Variant")).getByRole("radio", { name: /^Variant 2/ }));
    // The same variant at Basic gives nothing beyond the included one: never sold.
    fireEvent.click(within(group("Package")).getByRole("radio", { name: /^Basic/ }));
    expect(within(more).getByRole("button", { name: "Included" })).toBeDisabled();
    expect(more.querySelector(".spcw-prod__price")).toHaveTextContent("Included with Pro");
    // Pro again is the included one itself.
    fireEvent.click(within(group("Package")).getByRole("radio", { name: /^Pro/ }));
    expect(more).toHaveTextContent("Your included variant");
    expect(within(more).getByRole("button", { name: "Included" })).toBeDisabled();
    // Premium holds it and more: sold at its full price, and it says so.
    fireEvent.click(within(group("Package")).getByRole("radio", { name: /^Premium/ }));
    expect(more).toHaveTextContent("$21.50");
    expect(more).toHaveTextContent("This holds your included variant too. It is charged at its full price, as no upgrade price is set.");
    expect(within(more).getByRole("button", { name: "Add variant" })).toBeEnabled();
    // Another variant is simply an extra.
    fireEvent.click(within(group("Variant")).getByRole("radio", { name: /^Variant 1/ }));
    fireEvent.click(within(group("Package")).getByRole("radio", { name: /^Basic/ }));
    expect(more).toHaveTextContent("$11.50");
    expect(more.querySelector(".spcw-prod__verdict")).toHaveTextContent("Additional variant");
    expect(more).not.toHaveTextContent("This holds your included variant");
    fireEvent.click(within(more).getByRole("button", { name: "Add variant" }));
    expect(nav.replace).toHaveBeenLastCalledWith(`/pricing?level=igcse&plan=pro&step=add-ons&${setUp([fixtureVariant("v1", "pkg-basic")])}`, { scroll: false });
  });
});

describe("plans page: step 3, review & checkout", () => {
  it("reviews a paid plan with its board, level, access and add-ons, and starts no checkout", () => {
    // An AI Pro pass left in the URL is never reviewed or charged (owner, 15 Dec 2026).
    const { container } = renderPage("level=as-and-a-level&plan=plus&step=review&pass=1");
    expect(screen.getByRole("heading", { level: 2, name: "Review your order" })).toBeInTheDocument();
    const plan = screen.getByRole("region", { name: "Student Plan" });
    for (const text of ["Plus", "CAIE", "Both AS & A Level", "$129 USD · one-time", "Until 30 June 2027, no automatic renewal"]) expect(plan).toHaveTextContent(text);
    const addons = screen.getByRole("region", { name: "Add-ons" });
    expect(addons).not.toHaveTextContent(/AI Pro pass|AI credits/);
    const pay = screen.getByRole("complementary", { name: "Payment summary" });
    expect(pay.querySelector(".spcw-totals__total")).toHaveTextContent("$129");
    expect(within(pay).getByRole("button", { name: "Proceed to checkout" })).toBeDisabled();
    expect(pay).toHaveTextContent(PRICING_AVAILABILITY);
    expect(container.textContent).toContain(PRICING_PAYMENT);
  });

  it("reviews Go at $79 like the other plans, a one-time payment (owner, 16 Dec 2026)", () => {
    renderPage("level=o-level&plan=go&step=review");
    const pay = screen.getByRole("complementary", { name: "Payment summary" });
    expect(pay.querySelector(".spcw-totals__total")).toHaveTextContent("$79");
    expect(within(pay).getByRole("button", { name: "Proceed to checkout" })).toBeDisabled();
    expect(within(pay).queryByRole("link", { name: /free account/ })).toBeNull();
    expect(pay).toHaveTextContent("One-time payment · no automatic renewal.");
    expect(pay).not.toHaveTextContent(/not set yet|per session/);
    const plan = screen.getByRole("region", { name: "Student Plan" });
    expect(plan).toHaveTextContent("$79 USD · one-time");
    expect(plan).toHaveTextContent("AccessUntil 30 June 2027, no automatic renewal");
    expect(plan).not.toHaveTextContent(/Free with|per session|Not set yet/);
  });

  it("goes back to change the plan or the add-ons", () => {
    renderPage("level=igcse&plan=pro&step=review");
    fireEvent.click(screen.getByRole("button", { name: "Change add-ons" }));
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
    // Predicted Papers have one row of their own (each plan's one variant at its level), so the benefit rows are the rest.
    const levels = Object.values(PREDICTED_DEPTH).map((depth) => depth.name);
    expect([...COMPARED_NAMES, ...levels].sort()).toEqual([...new Set(STUDENT_PLAN_TIERS.flatMap((tier) => tier.includes))].sort());
    // The owner's matrix (15 Dec 2026): its four categories and rows, in its order, plus the Predicted Papers row.
    expect(planComparison().categories.map((category) => [category.title, category.rows.map((row) => row.name)])).toEqual([
      [
        "Past papers & exam practice",
        ["Bulk Download Past Papers", "Topical Past Papers", "Topical Solved Past Papers", "Yearly Solved Past Papers", "Practice/Mock Papers", "Predicted Papers"],
      ],
      ["Courses & video solutions", ["Full Syllabus Video Course", "Topical Video Solutions", "Yearly Video Solutions"]],
      [
        "Study resources",
        [
          "Revision Notes",
          "Write Papers Online",
          "Full Featured Annotation",
          "MCQ Solver",
          "Mark My Answers",
          "Study Assistant",
          "Track Your Progress",
          "Ad-Free Study Experience",
          "Parent / Guardian Dashboard",
        ],
      ],
      ["AI tools", ["AI Instructor 24/7 Calling", "Higher AI Usage Limits", "Ultra AI Reasoning", "Near-Unlimited AI Usage"]],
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
    // The plans journey sells paper variants only (owner, 15 Dec 2026): no AI Pro pass or AI credits anywhere.
    expect(rowsOf(comparison).some((row) => Object.values(row.cells).some((cell) => cell.kind === "add-on" && row.name !== "Predicted Papers"))).toBe(false);
    expect(JSON.stringify(comparison)).not.toMatch(/AI Pro pass|AI credits/);
    const included = (name: string) => STUDENT_PLAN_TIERS.filter((tier) => rowNamed(comparison, name).cells[tier.id].kind === "included").map((tier) => tier.id);
    expect(included("Parent / Guardian Dashboard")).toEqual(["go", "plus", "pro", "ultra"]);
    expect(included("Ad-Free Study Experience")).toEqual(["go", "plus", "pro", "ultra"]);
    expect(included("Mark My Answers")).toEqual(["go", "plus", "pro", "ultra"]);
    expect(included("Full Syllabus Video Course")).toEqual(["plus", "pro", "ultra"]);
    expect(included("Topical Solved Past Papers")).toEqual(["pro", "ultra"]);
    expect(included("Higher AI Usage Limits")).toEqual(["pro", "ultra"]);
    expect(included("Near-Unlimited AI Usage")).toEqual(["ultra"]);
    expect(included("Ultra AI Reasoning")).toEqual(["ultra"]);
    expect(rowNamed(comparison, "Practice/Mock Papers").cells.go).toEqual({ kind: "none" });
  });

  it("shows a dash where a plan doesn't include a benefit, even where part of it is free to everyone (owner, 16 Dec 2026)", () => {
    // Topical Past Papers is "not in Go" (owner, 16 Dec 2026), not the "Limited free" of 15 Dec 2026.
    expect(rowNamed(planComparison(), "Topical Past Papers").cells.go).toEqual({ kind: "none" });
    expect(rowNamed(planComparison(), "Topical Solved Past Papers").cells.go).toEqual({ kind: "none" });
    expect(rowNamed(planComparison(), "Bulk Download Past Papers").cells.go).toEqual({ kind: "included" });
    const kinds = new Set(planComparison().categories.flatMap((category) => category.rows.flatMap((row) => Object.values(row.cells).map((cell) => cell.kind))));
    expect([...kinds].sort()).toEqual(["included", "none"]);
  });

  it("shows one Predicted Papers row: one variant included in every plan, at its level, more at individual prices (owner, 16 Dec 2026)", () => {
    const row = rowNamed(planComparison(), "Predicted Papers");
    const cell = (level: string, detail: string) => ({ kind: "included", label: `1 ${level} variant`, detail, more: "More at individual prices" });
    expect(row.cells).toEqual({
      go: cell("Basic", "Questions with Mark Scheme"),
      plus: cell("Basic", "Questions with Mark Scheme"),
      pro: cell("Pro", "Questions with Mark Scheme and Detailed Answers"),
      ultra: cell("Premium", "Questions with Mark Scheme and Detailed Answers plus Latest Cambridge Candidate Responses"),
    });
    // One row only: no row per level.
    expect(rowsOf(planComparison()).filter((entry) => /Predicted Papers/.test(entry.name))).toHaveLength(1);
    // Never an add-on badge where the plan includes one.
    expect(Object.values(row.cells).some((c) => c.kind === "add-on")).toBe(false);
    // Still sold on its own, from the row's own link.
    expect(row.soldAs?.href).toMatch(/predicted-papers/);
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
    const predicted = within(table).getByText("Predicted Papers").closest("tr")!;
    expect(within(predicted).getAllByRole("cell").map((cell) => cell.textContent)).toEqual([
      "Included1 Basic variantQuestions with Mark SchemeMore at individual prices",
      "Included1 Basic variantQuestions with Mark SchemeMore at individual prices",
      "Included1 Pro variantQuestions with Mark Scheme and Detailed AnswersMore at individual prices",
      "Included1 Premium variantQuestions with Mark Scheme and Detailed Answers plus Latest Cambridge Candidate ResponsesMore at individual prices",
    ]);
    expect(within(predicted).queryByText(/Buy individually|Add-on/)).toBeNull();
    expect(within(predicted).getByRole("link", { name: /Also sold on its own/ })).toHaveAttribute("href", expect.stringMatching(/predicted-papers/));
    expect(within(table).queryByText("AI answer marking")).toBeNull();
    // Every plan column heads with the plan's own price and payment words, Go's $79 too.
    const headers = within(table).getAllByRole("columnheader").slice(1);
    expect(headers.map((header) => header.textContent)).toEqual([
      expect.stringContaining("$79 USD · one-time"),
      expect.stringContaining("$129 USD · one-time"),
      expect.stringContaining("$199 USD · one-time"),
      expect.stringContaining("$249 USD · one-time"),
    ]);
  });
});

describe("plans page: wording", () => {
  it("answers from the pricing reference, with honest wording and metadata", () => {
    const { container } = renderPage("level=igcse&plan=ultra");
    for (const faq of PLAN_FAQS) expect(screen.getByRole("button", { name: faq.q })).toHaveAttribute("aria-expanded", "false");
    const outsideFaq = container.cloneNode(true) as HTMLElement;
    outsideFaq.querySelector("#faq")?.remove();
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
    expect(toneOf(cardRow("plus", "Full Syllabus Video Course"))).toBe("spc-ic--media");
    expect(toneOf(cardRow("pro", "Topical Video Solutions"))).toBe("spc-ic--media");
    expect(toneOf(cardRow("ultra", "Yearly Video Solutions"))).toBe("spc-ic--media");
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
    expect(toneOf(within(table).getByText("Full Syllabus Video Course").closest("th, td")!)).toBe("spc-ic--media");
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
      ["Topical Solved Past Papers", "solved-papers"],
      ["Yearly Solved Past Papers", "solved-papers"],
      ["Practice/Mock Papers", "practice-papers"],
      // "Revision Notes" is the plans' name for Premium Notes/Books (owner, 14 Dec 2026).
      ["Revision Notes", "notes-and-books"],
      ["Basic Predicted Papers", "predicted-papers"],
      ["Pro Predicted Papers", "predicted-papers"],
      ["Premium Predicted Papers", "predicted-papers"],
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
    expect(seen).toBe(20); // Go 3, Plus 4, Pro 6, Ultra 7: every card lists its whole package, Predicted Papers too
    // The table: the same rows.
    const table = screen.getByRole("table", { name: /feature by feature/ });
    // The table has one Predicted Papers row for the three levels.
    for (const [name, type] of [...CATEGORY_BENEFITS.filter(([benefit]) => !benefit.endsWith("Predicted Papers")), ["Predicted Papers", "predicted-papers"] as const]) {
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
