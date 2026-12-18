import { aiPreviewStore } from "@/components/papers/answer/ai-marking";
import { PaperAnswerWorkspace, type AnswerContext } from "@/components/papers/answer/answer-workspace";
import { AppProviders } from "@/components/providers";
import type { PartScheme } from "@/data/learning/model";
import { MATHS_SAMPLE_PAPER } from "@/data/papers/interactive/maths-sample-paper";
import { MATHS_SAMPLE_SCHEME } from "@/data/papers/interactive/maths-sample-scheme";
import { partsOf, type PaperPart } from "@/data/papers/interactive/model";
import { ProductCard as LibraryPackCard } from "@/components/my-library/cards";
import { BuyBox } from "@/components/store/buy-box";
import { PurchaseProvider } from "@/components/store/purchase";
import { getSubject } from "@/data/curriculum";
import { buildLibraryCatalog } from "@/data/library-catalog";
import { OWNED_PRODUCTS } from "@/data/library-fixtures";
import { findPastPaperItem, getPastPapers } from "@/data/past-papers";
import { INTERACTIVE_PAPERS } from "@/data/papers/interactive/catalog";
import { tiersIncluding } from "@/data/pricing";
import { aiMarkingProductsFor, getProduct, productAiMarking, productConfiguration, toConfiguredProduct } from "@/data/products";
import {
  AI_MARKING_RULES,
  aiMarkingAccess,
  aiMarkingPapers,
  coversPaper,
  planIncludesAiMarking,
  samplePlanHolding,
  variationCoverage,
  type AiMarkingViewer,
  type AnswerPaperRef,
  type ProductEntitlement,
} from "@/lib/access/ai-marking-access";
import { resourceAccess, type PlanHolding } from "@/lib/access/resource-access";
import { SAMPLE_ENTITLEMENTS } from "@/lib/account/owned-items";
import { ownedProducts } from "@/lib/library/sources";
import { SAMPLE_OWNER } from "@/lib/owner";
import { countsTowardProgress } from "@/lib/assistant/marking/feedback";
import { DEMO_ACCOUNT_KEY, SAMPLE_STUDENT } from "@/lib/demo-state";
import { LEARNER_FIXTURES_KEY } from "@/lib/learner-state";
import {
  aiEstimate,
  aiOutcome,
  aiResultProblems,
  answerKey,
  checkAiResult,
  partAnswerText,
  AI_MARKING_FIXTURES_KEY,
  AI_PURCHASE_SCENARIOS,
  aiPurchaseScenarioStore,
  loadPurchaseScenario,
  requestAiMarking,
  type AiMarkingRequest,
  type AiMarkingResult,
  type AiPurchaseScenario,
} from "@/lib/papers/ai-marking";
import { markPrepared, PREPARED_ANSWERS, PURCHASE_SCENARIOS, AI_MARKING_FIXTURE_MARKER } from "@/lib/papers/ai-marking-fixtures";
import { attemptTotals, createPaperAttempt, setAnswer } from "@/lib/papers/attempt";
import { paperAttemptsStore } from "@/lib/papers/store";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * AI marking in Answer Online (owner briefs, 14 Dec 2026): the central access check, which follows
 * the student's product purchases (§4: a covering, active purchase opens it for that product's
 * papers only), the estimate (partial marks, capped at the part's marks), the checks every result
 * passes, the honest "mark it yourself" and "no mark scheme" results, the separation from
 * self-marks and progress, the product page and My Library lines, and the fixture boundary. The
 * marker is the prepared sample one; nothing is sent anywhere.
 */

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn(), replace: vi.fn() }),
  useParams: () => ({ board: "caie", qualification: "igcse", subject: "mathematics-0580", item: "2025-mj-42" }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/boards/caie/igcse/mathematics-0580/past-papers/2025-mj-42/answer",
}));

const PAPER = MATHS_SAMPLE_PAPER;
/** The one Answer Online paper: Mathematics 0580 May June 2025 Paper 4 Variant 2. */
const P42: AnswerPaperRef = INTERACTIVE_PAPERS[0]!;
const plan = (state: PlanHolding["state"], board: PlanHolding["board"] = "caie", qualification = "igcse"): PlanHolding => ({ state, board, qualification });
const LATEST_FIVE = { from: 2022, to: 2026 } as const;
const bought = (fields: Partial<ProductEntitlement> = {}): ProductEntitlement => ({
  productSlug: "caie-igcse-mathematics-0580-compiled-past-papers",
  title: "Mathematics 0580 Compiled Past Papers",
  type: "compiled-past-papers",
  subjectKey: "caie/igcse/mathematics-0580",
  coverage: { papers: [4], variants: "all", years: LATEST_FIVE },
  state: "active",
  ...fields,
});
const signedIn = (entitlements: readonly ProductEntitlement[], holding: AiMarkingViewer["plan"] = null): AiMarkingViewer => ({ signedIn: true, entitlements, plan: holding });
const ref = (purchase: ProductEntitlement) => ({ slug: purchase.productSlug, title: purchase.title });
const partById = (id: string): PaperPart => partsOf(PAPER).find(({ part }) => part.id === id)!.part;
const schemeFor = (id: string): PartScheme => MATHS_SAMPLE_SCHEME.parts.find((entry) => entry.partId === id)!;
const request = (partId: string, fields: Record<string, string>, working = ""): AiMarkingRequest => ({
  paperId: PAPER.id,
  paperVersion: PAPER.version,
  schemeVersion: MATHS_SAMPLE_SCHEME.version,
  partId,
  answer: { fields, working },
});

beforeEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
  aiPreviewStore.set("normal");
  aiPurchaseScenarioStore.write(null);
});
afterEach(() => {
  vi.unstubAllEnvs();
});

/* ---------- Access (one central check, following product purchases) ---------- */

describe("aiMarkingAccess", () => {
  it("waits for the session and purchases, and stays locked for signed-out visitors and students who bought nothing", () => {
    expect(aiMarkingAccess(null, P42)).toEqual({ status: "checking" });
    expect(aiMarkingAccess({ signedIn: false, entitlements: [bought()], plan: null }, P42)).toEqual({ status: "locked", reason: "guest", product: null });
    expect(aiMarkingAccess(signedIn([]), P42)).toEqual({ status: "locked", reason: "not-bought", product: null });
    // A paper no catalogue entry describes: nothing can cover it.
    expect(aiMarkingAccess(signedIn([bought()]), null)).toEqual({ status: "locked", reason: "not-bought", product: null });
  });

  it("opens as soon as a covering purchase is active, naming the product: no add-on, plan or activation", () => {
    const purchase = bought();
    expect(aiMarkingAccess(signedIn([purchase]), P42)).toEqual({ status: "open", via: [{ kind: "product", ...ref(purchase) }] });
    // "All papers" and "All variants" cover it too.
    expect(aiMarkingAccess(signedIn([bought({ coverage: { papers: "all", variants: "all", years: "all" } })]), P42).status).toBe("open");
    expect(aiMarkingAccess(signedIn([bought({ coverage: { papers: [4], variants: [2], years: LATEST_FIVE } })]), P42).status).toBe("open");
  });

  it("never opens one product's AI marking for another product's papers", () => {
    // Paper 2 of the same subject: not this paper.
    const paper2 = bought({ coverage: { papers: [2], variants: "all", years: LATEST_FIVE } });
    expect(aiMarkingAccess(signedIn([paper2]), P42)).toEqual({ status: "locked", reason: "not-covered", product: ref(paper2) });
    // Another variant, other years.
    expect(aiMarkingAccess(signedIn([bought({ coverage: { papers: [4], variants: [1, 3], years: LATEST_FIVE } })]), P42).status).toBe("locked");
    expect(aiMarkingAccess(signedIn([bought({ coverage: { papers: [4], variants: "all", years: { from: 2016, to: 2020 } } })]), P42).status).toBe("locked");
    // Another subject's purchase covering its own Paper 4.
    const accounting = bought({ productSlug: "caie-as-a-level-accounting-9706-compiled-past-papers", title: "Accounting 9706", subjectKey: "caie/as-a-level/accounting-9706" });
    expect(aiMarkingAccess(signedIn([accounting]), P42)).toEqual({ status: "locked", reason: "not-bought", product: null });
    // A product type that isn't eligible (prototype default), even for this subject, or one with no whole papers.
    expect(aiMarkingAccess(signedIn([bought({ type: "predicted-papers" })]), P42).status).toBe("locked");
    expect(aiMarkingAccess(signedIn([bought({ type: "topical-papers" })]), P42).status).toBe("locked");
    expect(aiMarkingAccess(signedIn([bought({ type: "yearly-solved-papers", coverage: null })]), P42).status).toBe("locked");
    // Topical Solved Past Papers sort questions by topic: never whole papers, whatever its options say.
    expect(aiMarkingAccess(signedIn([bought({ type: "topical-solved-papers" })]), P42).status).toBe("locked");
  });

  it("opens for every eligible purchase that covers the paper, and leaves the others out", () => {
    const accounting = bought({ productSlug: "caie-as-a-level-accounting-9706-compiled-past-papers", title: "Accounting 9706", subjectKey: "caie/as-a-level/accounting-9706" });
    const solved = bought({ productSlug: "caie-igcse-mathematics-0580-yearly-solved-papers", title: "Mathematics 0580 Yearly Solved", type: "yearly-solved-papers" });
    const yearly = bought();
    expect(aiMarkingAccess(signedIn([accounting, solved, yearly]), P42)).toEqual({
      status: "open",
      via: [
        { kind: "product", ...ref(solved) },
        { kind: "product", ...ref(yearly) },
      ],
    });
    // An active purchase still opens it when another covering one has lapsed.
    expect(aiMarkingAccess(signedIn([bought({ ...solved, state: "refunded" }), yearly]), P42)).toEqual({ status: "open", via: [{ kind: "product", ...ref(yearly) }] });
  });

  it.each(["expired", "refunded", "cancelled", "revoked"] as const)("follows the purchase's entitlement when it is %s", (state) => {
    const lapsed = bought({ state });
    expect(aiMarkingAccess(signedIn([lapsed]), P42)).toEqual({ status: "locked", reason: state, product: ref(lapsed) });
  });

  it("keeps Student Plans out until an approved plan inclusion names AI marking", () => {
    expect(tiersIncluding("mark-my-answer")).toEqual([]);
    // A running sample plan opens nothing: no inclusion names it, and it carries no plan id.
    for (const state of ["active", "expiring"] as const) {
      expect(aiMarkingAccess(signedIn([], plan(state)), P42)).toEqual({ status: "locked", reason: "not-bought", product: null });
      expect(planIncludesAiMarking({ ...plan(state), planId: "plus" }, P42)).toBeNull();
    }
    // A plan neither adds to nor takes from what a purchase opens.
    expect(aiMarkingAccess(signedIn([bought()], plan("expired")), P42).status).toBe("open");
  });

  it("leaves the purchase's own resource access as it was", () => {
    const item = { id: "caie-igcse-mathematics-0580-compiled-past-papers", board: "caie", qualification: "igcse", inPlan: true } as const;
    expect(resourceAccess({ signedIn: true, owned: [item.id], plan: plan("expired") }, item).state).toBe("owned");
    expect(resourceAccess({ signedIn: true, owned: [item.id], plan: null }, item).state).toBe("owned");
  });

  it("maps the prototype's sample plan to the student's study level, else the sample student's", () => {
    const fallback = { board: "caie", qualification: "igcse" } as const;
    expect(samplePlanHolding("free", { board: "caie", qualification: "igcse" }, fallback)).toBeNull();
    expect(samplePlanHolding("active", { board: "caie", qualification: "as-a-level" }, fallback)).toEqual(plan("active", "caie", "as-a-level"));
    expect(samplePlanHolding("expired", null, fallback)).toEqual(plan("expired"));
    expect(samplePlanHolding("expiring", { board: null, qualification: null }, fallback)).toEqual(plan("expiring"));
  });
});

describe("what a purchase covers", () => {
  it("names the Answer Online paper as the listing does", () => {
    const entry = INTERACTIVE_PAPERS[0]!;
    const found = findPastPaperItem(getPastPapers(getSubject("caie", "igcse", "mathematics-0580")!)!, entry.item);
    expect(found?.type).toBe("paper");
    if (found?.type !== "paper") return;
    expect({ year: found.paper.year, paper: Number(found.paper.paper), variant: found.paper.variant ?? null }).toEqual({ year: entry.year, paper: entry.paper, variant: entry.variant });
    expect(entry.label).toBe("May June 2025 · Paper 4 · Variant 2");
  });

  it("reads a variation's years, paper and variant, and fails closed on what it can't read", () => {
    const config = productConfiguration("caie-igcse-mathematics-0580-compiled-past-papers")!;
    const pick = (id: string) => config.variations.find((variation) => variation.id === id)!;
    expect(variationCoverage(config, pick("0580-yr-y5-p4-all"), 2026)).toEqual({ papers: [4], variants: "all", years: LATEST_FIVE });
    expect(variationCoverage(config, pick("0580-yr-y7-p2-v1"), 2026)).toEqual({ papers: [2], variants: [1], years: { from: 2020, to: 2026 } });
    // Another board's units aren't read as paper numbers.
    expect(variationCoverage({ groups: [{ id: "unit", attribute: "unit" } as never] }, { options: { unit: "u1" } }, 2026)).toBeNull();
  });

  it("covers a paper only for its own subject, paper, variant and years", () => {
    const coverage = { papers: [4], variants: [2], years: LATEST_FIVE } as const;
    expect(coversPaper(coverage, P42)).toBe(true);
    expect(coversPaper(coverage, { ...P42, paper: 2 })).toBe(false);
    expect(coversPaper(coverage, { ...P42, variant: 1 })).toBe(false);
    expect(coversPaper(coverage, { ...P42, year: 2021 })).toBe(false);
    expect(coversPaper(null, P42)).toBe(false);
    expect(aiMarkingPapers(bought({ subjectKey: "caie/igcse/physics-0625" }))).toEqual([]);
  });

  it("lists the eligible products whose options cover the paper, and only those", () => {
    // Topical Solved Past Papers sort questions by topic, so they never include it (as their old Type didn't).
    expect(AI_MARKING_RULES.productTypes).toEqual(["compiled-past-papers", "yearly-solved-papers"]);
    expect(aiMarkingProductsFor(P42).map((product) => product.slug)).toEqual(["caie-igcse-mathematics-0580-yearly-solved-papers", "caie-igcse-mathematics-0580-compiled-past-papers"]);
    expect(productAiMarking(getProduct("caie-igcse-mathematics-0580-topical-solved-papers")!)).toBeNull();
    // The product page names the paper on eligible products only, and says which choices include it.
    const yearly = productAiMarking(getProduct("caie-igcse-mathematics-0580-compiled-past-papers")!)!;
    expect(yearly.papers).toEqual([{ id: INTERACTIVE_PAPERS[0]!.id, label: "May June 2025 · Paper 4 · Variant 2", href: "/boards/caie/igcse/mathematics-0580/past-papers/2025-mj-42/answer" }]);
    expect(yearly.byVariation["0580-yr-y5-p4-all"]).toEqual(["May June 2025 · Paper 4 · Variant 2"]);
    expect(yearly.byVariation["0580-yr-y5-p4-v2"]).toBeDefined();
    expect(yearly.byVariation["0580-yr-y5-p4-v1"]).toBeUndefined();
    expect(yearly.byVariation["0580-yr-y5-p2-all"]).toBeUndefined();
    for (const slug of ["caie-igcse-mathematics-0580-predicted-papers", "caie-igcse-mathematics-0580-topical-papers", "caie-igcse-mathematics-0580-practice-papers", "caie-igcse-physics-0625-compiled-past-papers"]) {
      expect(productAiMarking(getProduct(slug)!)).toBeNull();
    }
  });

  it("gives the sample student's library purchases the papers their options cover", () => {
    // The Maths Yearly Solved pack (Papers 2 and 4, 2022 to 2026) includes the Answer Online paper; nothing else does.
    expect(SAMPLE_ENTITLEMENTS.filter((purchase) => aiMarkingPapers(purchase).length).map((purchase) => purchase.productSlug)).toEqual(["caie-igcse-mathematics-0580-yearly-solved-papers"]);
    expect(SAMPLE_ENTITLEMENTS.find((purchase) => purchase.productSlug === "caie-igcse-mathematics-0580-yearly-solved-papers")?.state).toBe("active");
    // The withdrawn pack (no product type) holds no entitlement; the expired one isn't active.
    expect(SAMPLE_ENTITLEMENTS).toHaveLength(OWNED_PRODUCTS.filter((item) => item.type).length);
    expect(SAMPLE_ENTITLEMENTS.filter((purchase) => purchase.state === "expired").map((purchase) => purchase.type)).toEqual(["predicted-papers"]);
  });

  it("builds every sample purchase from a real fixture variation, with the coverage that variation has", async () => {
    for (const [scenario, purchases] of Object.entries(PURCHASE_SCENARIOS)) {
      expect(await loadPurchaseScenario(scenario as Exclude<AiPurchaseScenario, "library">)).toBe(purchases);
      for (const purchase of purchases) {
        const config = productConfiguration(purchase.productSlug)!;
        const variation = config.variations.find((entry) => entry.id === purchase.variationId);
        expect(variation, `${scenario}: ${purchase.variationId}`).toBeDefined();
        expect(variationCoverage(config, variation!, 2026)).toEqual(purchase.coverage);
        expect(purchase.sample).toBe(AI_MARKING_FIXTURE_MARKER);
        expect(getProduct(purchase.productSlug)?.title.startsWith(purchase.title.split(" ")[0]!)).toBe(true);
      }
    }
    expect(AI_PURCHASE_SCENARIOS.map((entry) => entry.value)).toEqual(["library", ...Object.keys(PURCHASE_SCENARIOS)]);
  });

  it("ignores the purchase switch outside the fixture environment", async () => {
    window.sessionStorage.setItem(AI_MARKING_FIXTURES_KEY, JSON.stringify({ purchases: "two-products" }));
    expect(aiPurchaseScenarioStore.read()).toBe("two-products");
    vi.stubEnv("PC_FIXTURES", "0");
    expect(aiPurchaseScenarioStore.read()).toBe("library");
    expect(await loadPurchaseScenario("two-products")).toEqual([]);
  });
});

/* ---------- The estimate ---------- */

describe("aiEstimate", () => {
  const scheme: PartScheme = {
    partId: "x",
    max: 3,
    points: [
      { id: "p1", marks: 1, c: ["one"] },
      { id: "p2", marks: 2, c: ["two"] },
      { id: "p3", marks: 1, c: ["three"] },
    ],
  };

  it("adds each point's marks, counting what a partly achieved point earns", () => {
    expect(aiEstimate(scheme, [{ pointId: "p1", awarded: 1 }, { pointId: "p2", awarded: 1 }, { pointId: "p3", awarded: 0 }])).toEqual({ raw: 2, score: 2, capped: false });
  });

  it("caps at the part's marks and at 'any n from', never above a point's own marks or below 0", () => {
    expect(aiEstimate(scheme, [{ pointId: "p1", awarded: 1 }, { pointId: "p2", awarded: 2 }, { pointId: "p3", awarded: 1 }])).toEqual({ raw: 4, score: 3, capped: true });
    expect(aiEstimate({ ...scheme, anyOf: 2 }, [{ pointId: "p1", awarded: 1 }, { pointId: "p2", awarded: 2 }])).toEqual({ raw: 3, score: 2, capped: true });
    expect(aiEstimate(scheme, [{ pointId: "p2", awarded: 9 }, { pointId: "p1", awarded: -4 }, { pointId: "invented", awarded: 5 }])).toEqual({ raw: 2, score: 2, capped: false });
  });
});

/* ---------- Every result is checked against the scheme and the answer ---------- */

describe("checkAiResult", () => {
  const ask = request("1a", { "1a": "23/20" }, "15/20 + 8/20 = 23/20");
  const good: Extract<AiMarkingResult, { kind: "estimate" }> = {
    kind: "estimate",
    origin: "service",
    partId: "1a",
    schemeVersion: MATHS_SAMPLE_SCHEME.version,
    max: 2,
    estimate: 1,
    points: [
      { pointId: "m1", status: "achieved", awarded: 1, reason: ["Method shown."], evidence: "15/20 + 8/20" },
      { pointId: "a1", status: "not-achieved", awarded: 0, reason: ["Not a mixed number."] },
    ],
    summary: ["1 of 2."],
    feedback: { correct: [], wrong: [], improve: [] },
  };

  it("shows a result that matches the scheme, the answer and its own total", () => {
    expect(aiResultProblems(good, schemeFor("1a"), ask)).toEqual([]);
    expect(checkAiResult(good, schemeFor("1a"), ask)).toBe(good);
  });

  it("never shows invented points, marks without evidence, or totals that don't add up", () => {
    const bad = (change: Partial<typeof good>) => checkAiResult({ ...good, ...change }, schemeFor("1a"), ask);
    const invented = bad({ points: [...good.points, { pointId: "x9", status: "achieved", awarded: 1, reason: ["?"], evidence: "23/20" }] });
    expect(invented).toMatchObject({ kind: "manual", reason: "failed-checks" });
    expect(bad({ points: [{ ...good.points[0]!, evidence: undefined }, good.points[1]!] })).toMatchObject({ kind: "manual", reason: "failed-checks" });
    // Evidence must be words from this answer, not from anywhere.
    expect(bad({ points: [{ ...good.points[0]!, evidence: "1 3/20" }, good.points[1]!] })).toMatchObject({ kind: "manual", reason: "failed-checks" });
    expect(bad({ estimate: 2 })).toMatchObject({ kind: "manual" });
    expect(bad({ max: 3 })).toMatchObject({ kind: "manual" });
    expect(bad({ points: [good.points[0]!] })).toMatchObject({ kind: "manual" });
    expect(bad({ points: [{ ...good.points[0]!, status: "partial" }, good.points[1]!] })).toMatchObject({ kind: "manual" });
    expect(bad({ points: [good.points[0]!, { ...good.points[1]!, status: "achieved" }] })).toMatchObject({ kind: "manual" });
    expect(bad({ schemeVersion: "older" })).toMatchObject({ kind: "manual" });
  });

  it("makes no estimate without a mark scheme, and invents none", () => {
    expect(checkAiResult(good, null, ask)).toEqual({ kind: "no-scheme", partId: "1a" });
    expect(checkAiResult(good, { partId: "1a", max: 2, points: [] }, ask)).toEqual({ kind: "no-scheme", partId: "1a" });
  });
});

/* ---------- The sample marker (fixtures) ---------- */

describe("prepared sample results", () => {
  it("passes every prepared estimate through the same checks, against the real sample scheme", () => {
    for (const entry of PREPARED_ANSWERS) {
      const scheme = schemeFor(entry.partId);
      expect(entry.sample).toBe(AI_MARKING_FIXTURE_MARKER);
      const ask = request(entry.partId, entry.fields, entry.working);
      const result = markPrepared(ask);
      if (entry.result.kind === "unreliable") {
        expect(result).toMatchObject({ kind: "manual", reason: "unreliable" });
        continue;
      }
      expect(result.kind, entry.id).toBe("estimate");
      if (result.kind !== "estimate") continue;
      expect(aiResultProblems(result, scheme, ask), entry.id).toEqual([]);
      // Every point of the scheme gets a result; none outside it.
      expect(result.points.map((point) => point.pointId).sort()).toEqual(scheme.points.map((point) => point.id).sort());
    }
  });

  it("supports partial marks: 1(a) scores 1 of 2 and 5(a) 1 of 4 with a partly achieved point", () => {
    const improper = markPrepared(request("1a", { "1a": "23/20" }, "15/20 + 8/20 = 23/20"));
    expect(improper).toMatchObject({ kind: "estimate", estimate: 1, max: 2 });
    const mean = markPrepared(request("5a", { "5a": "11.9" }, "2.5 x 4 + 7.5 x 9 + 12.5 x 12 + 17.5 x 7 + 22.5 x 3 = 417.5. 417.5 / 35 = 11.93"));
    expect(mean).toMatchObject({ kind: "estimate", estimate: 1, max: 4 });
    expect(mean.kind === "estimate" && mean.points.map((point) => point.status)).toEqual(["partial", "not-achieved", "achieved", "not-achieved"]);
  });

  it("accepts the scheme's alternatives (another reason in 8(b), $30 in 11(a)) and refuses No without a reason", () => {
    expect(markPrepared(request("8b", { "8b.choice": "No", "8b.reason": "101 - 3 = 98, and 98 is not a multiple of 4" }))).toMatchObject({ estimate: 1 });
    expect(markPrepared(request("11a", { "11a": "30" }, "33.60 ÷ 1.12 = 30"))).toMatchObject({ estimate: 3, max: 3 });
    expect(markPrepared(request("8b", { "8b.choice": "No", "8b.reason": "" }))).toMatchObject({ kind: "estimate", estimate: 0 });
  });

  it("asks the student to mark anything else themselves, never borrowing a prepared mark", () => {
    expect(markPrepared(request("1a", { "1a": "1 3/20" }, "my own working"))).toMatchObject({ kind: "manual", reason: "not-prepared" });
    expect(markPrepared(request("2a", { "2a": "6" }, "3x = 18"))).toMatchObject({ kind: "manual", reason: "not-prepared" });
    expect(markPrepared({ ...request("1a", { "1a": "1 3/20" }, "15/20 + 8/20 = 23/20"), paperId: "another/paper" })).toMatchObject({ kind: "manual" });
    // Case, spacing and the ×, ÷ and minus signs don't stop a prepared answer from being recognised.
    expect(markPrepared(request("1a", { "1a": " 1  3/20 " }, "15/20 +  8/20 = 23/20."))).toMatchObject({ kind: "estimate", estimate: 2 });
  });

  it("says when an answer can't be marked reliably (10(b) without brackets), and marks the bracketed edit", () => {
    expect(markPrepared(request("10b", { "10b": "√A ÷ 4π" }, "r² = A ÷ 4π"))).toMatchObject({ kind: "manual", reason: "unreliable" });
    expect(markPrepared(request("10b", { "10b": "√(A ÷ 4π)" }, "r² = A ÷ 4π"))).toMatchObject({ kind: "estimate", estimate: 2 });
  });

  it("sends only the part and its answer: no name, email, account or attempt", () => {
    const attempt = setAnswer(createPaperAttempt(PAPER, "acct:sample", 1, "pa-1"), "1a", { text: "1 3/20" }, 2);
    const ask = request("1a", partAnswerText(partById("1a"), attempt).fields, "");
    expect(Object.keys(ask).sort()).toEqual(["answer", "paperId", "paperVersion", "partId", "schemeVersion"]);
    expect(JSON.stringify(ask)).not.toMatch(/acct:|pa-1|student@example\.com|Sample Student/);
  });

  it("refuses to mark outside the fixture environment, and previews a missing scheme and a failure for reviewers", async () => {
    await expect(requestAiMarking(request("1a", { "1a": "1 3/20" }, "15/20 + 8/20 = 23/20"), schemeFor("1a"), "no-scheme")).resolves.toEqual({ kind: "no-scheme", partId: "1a" });
    await expect(requestAiMarking(request("1a", { "1a": "1 3/20" }, ""), schemeFor("1a"), "fail")).rejects.toThrow();
    vi.stubEnv("PC_FIXTURES", "0");
    await expect(requestAiMarking(request("1a", { "1a": "1 3/20" }, "15/20 + 8/20 = 23/20"), schemeFor("1a"))).rejects.toThrow(/isn't available/);
  });
});

/* ---------- Kept apart from self-marks, totals and progress ---------- */

describe("separation", () => {
  it("records an estimate as an AI estimate, which progress never counts", () => {
    const result = markPrepared(request("1a", { "1a": "23/20" }, "15/20 + 8/20 = 23/20"));
    const outcome = aiOutcome(result, `${PAPER.id}#1a`);
    expect(outcome).toMatchObject({ source: "ai-estimate", score: 1, max: 2 });
    expect(countsTowardProgress(outcome!)).toBe(false);
    expect(aiOutcome({ kind: "no-scheme", partId: "1a" }, "q")).toBeNull();
  });

  it("notices a changed answer (and ignores spacing and case)", () => {
    const base = setAnswer(createPaperAttempt(PAPER, "guest", 1, "pa-x"), "1a", { text: "23/20" }, 2);
    const part = partById("1a");
    const same = setAnswer(base, "1a", { text: " 23/20 " }, 3);
    const changed = setAnswer(base, "1a", { text: "1 3/20" }, 3);
    expect(answerKey(partAnswerText(part, same))).toBe(answerKey(partAnswerText(part, base)));
    expect(answerKey(partAnswerText(part, changed))).not.toBe(answerKey(partAnswerText(part, base)));
    // A choice is sent as its option's text.
    const chose = setAnswer(base, "8b.choice", { choice: "B" }, 4);
    expect(partAnswerText(partById("8b"), chose).fields["8b.choice"]).toBe("No");
  });
});

/* ---------- The workspace ---------- */

const CTX: AnswerContext = {
  subjectLabel: "Mathematics 0580",
  paperLabel: "May June 2025 · Paper 4 · Variant 2",
  readerHref: "/boards/caie/igcse/mathematics-0580/past-papers/2025-mj-42",
  backHref: "/boards/caie/igcse/mathematics-0580/past-papers/2025-mj-42",
  backLabel: "the paper",
  progressHref: "/learn/subjects/caie/igcse/mathematics-0580/progress",
  aiMarkingProducts: aiMarkingProductsFor(P42),
};

/**
 * Signs the sample student in (null: signed out) with My Library's sample purchases ("library", which
 * include the Maths solved pack's Papers 2 and 4) or a reviewer's purchase scenario for this page.
 */
type Who = AiPurchaseScenario | null;
function asStudent(who: Who, access: "free" | "active" = "free") {
  if (who === null) return;
  window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(SAMPLE_STUDENT));
  window.sessionStorage.setItem(LEARNER_FIXTURES_KEY, JSON.stringify({ access }));
  if (who !== "library") window.sessionStorage.setItem(AI_MARKING_FIXTURES_KEY, JSON.stringify({ purchases: who }));
}

async function openPaper(who: Who, access: "free" | "active" = "free") {
  asStudent(who, access);
  render(
    <AppProviders>
      <PaperAnswerWorkspace paper={PAPER} ctx={CTX} attemptParam={null} partParam={null} />
    </AppProviders>,
  );
  await screen.findByRole("heading", { level: 1, name: /Mathematics sample paper/ });
}

function answer1a(working: string, text: string) {
  const work = screen.getByRole("textbox", { name: "Working for question 1(a) (optional)" });
  fireEvent.change(work, { target: { value: working } });
  fireEvent.blur(work);
  const box = screen.getByRole("textbox", { name: "Your answer to question 1(a)" });
  fireEvent.change(box, { target: { value: text } });
  fireEvent.blur(box);
}

const part1a = () => document.getElementById("pa-part-1a")!;
const aiButton = () => within(part1a()).getByRole("button", { name: /^AI Mark Answer\s?for question 1\(a\)/ });

describe("AI Mark Answer in the answer workspace", () => {
  it("marks the answer of a student whose purchase includes the paper, names the product, and leaves their own marks alone", async () => {
    // A free student (no Student Plan): the purchase alone opens it.
    await openPaper("library");
    answer1a("15/20 + 8/20 = 23/20", "23/20");
    await waitFor(() => expect(paperAttemptsStore.read()[0]?.answers["1a"]?.text).toBe("23/20"));

    fireEvent.click(aiButton());
    const panel = await within(part1a()).findByRole("region", { name: "AI marking for question 1(a)" });
    await waitFor(() => expect(panel).toHaveAttribute("data-kind", "estimate"));
    expect(within(panel).getByText("Included with Mathematics 0580 Yearly Solved Past Papers")).toBeInTheDocument();
    expect(within(panel).getByText("AI estimate — check the mark scheme")).toBeInTheDocument();
    expect(within(panel).getByText("Sample result")).toBeInTheDocument();
    expect(panel).toHaveTextContent(/1 \/ 2\s*marks/);
    expect(within(panel).getByText(/Achieved · 1 of 1 mark/)).toBeInTheDocument();
    expect(within(panel).getByText(/Not achieved · 0 of 1 mark/)).toBeInTheDocument();
    expect(within(panel).getByText("What you did well")).toBeInTheDocument();
    expect(within(panel).getByText("How to improve")).toBeInTheDocument();
    expect(within(panel).getByText(/Not an official or examiner’s mark/)).toBeInTheDocument();
    // Announced politely; focus stays on the action.
    expect(within(part1a()).getByRole("status")).toHaveTextContent("AI estimate for question 1(a): 1 of 2 marks. Marking points: 1 achieved, 1 not achieved.");

    // Self-marks, the attempt and the running total are untouched.
    const stored = paperAttemptsStore.read()[0]!;
    expect(stored.marks).toEqual({});
    expect(stored.checked).toEqual([]);
    expect(attemptTotals(stored).earned).toBe(0);
    expect(screen.getByLabelText(/Your marks so far: 0 of 43/)).toBeInTheDocument();
    expect(window.localStorage.getItem("pc_paper_attempts_v1")).not.toMatch(/ai-estimate|estimate/);

    // Manual marking stays: the mark scheme opens with nothing ticked.
    fireEvent.click(within(panel).getByRole("button", { name: /Mark it yourself/ }));
    const scheme = await screen.findByLabelText("Mark scheme for question 1(a)", { selector: ".pa-scheme" });
    await waitFor(() => expect(within(scheme).getAllByRole("checkbox")).toHaveLength(2));
    within(scheme)
      .getAllByRole("checkbox")
      .forEach((checkbox) => expect(checkbox).not.toBeChecked());
    expect(within(scheme).getByRole("button", { name: /Save my marks \(0 \/ 2\)/ })).toBeInTheDocument();
  });

  it("clears a stale estimate when the answer changes, and marks the edited answer again", async () => {
    await openPaper("library");
    answer1a("15/20 + 8/20 = 23/20", "23/20");
    fireEvent.click(aiButton());
    await waitFor(() => expect(part1a().querySelector(".pa-ai")).toHaveAttribute("data-kind", "estimate"));

    const box = screen.getByRole("textbox", { name: "Your answer to question 1(a)" });
    fireEvent.change(box, { target: { value: "1 3/20" } });
    fireEvent.blur(box);
    expect(await within(part1a()).findByText(/^You changed your answer, so its AI estimate was cleared\./)).toBeInTheDocument();
    expect(within(part1a()).getByRole("status")).toHaveTextContent("Your answer to question 1(a) changed, so its AI estimate was cleared.");
    expect(part1a().querySelector("[data-kind=estimate]")).toBeNull();

    fireEvent.click(aiButton());
    await waitFor(() => expect(part1a().querySelector(".pa-ai")).toHaveTextContent(/2 \/ 2\s*marks/));
  });

  it("says honestly when it can't mark an answer, and when there's no mark scheme", async () => {
    await openPaper("library");
    answer1a("3/4 + 2/5 = 1.15", "1.15");
    fireEvent.click(aiButton());
    const manual = await within(part1a()).findByText("Mark this answer yourself");
    expect(manual.closest(".pa-ai")).toHaveTextContent("No estimate was made, so no marks were given.");
    expect(part1a().querySelector(".pa-ai__num")).toBeNull();

    act(() => aiPreviewStore.set("no-scheme"));
    const box = screen.getByRole("textbox", { name: "Your answer to question 1(a)" });
    fireEvent.change(box, { target: { value: "1 3/20" } });
    fireEvent.blur(box);
    fireEvent.click(aiButton());
    expect(await within(part1a()).findByText("No mark scheme to mark against")).toBeInTheDocument();
  });

  it("asks for an answer first instead of marking an empty part", async () => {
    await openPaper("library");
    fireEvent.click(aiButton());
    expect(await within(part1a()).findByText("Write your answer first")).toBeInTheDocument();
  });

  it("opens for every product that covers the paper, and only for those", async () => {
    await openPaper("two-products");
    answer1a("15/20 + 8/20 = 23/20", "1 3/20");
    fireEvent.click(aiButton());
    const panel = await within(part1a()).findByRole("region", { name: "AI marking for question 1(a)" });
    await waitFor(() => expect(panel).toHaveAttribute("data-kind", "estimate"));
    // The Accounting purchase covers its own subject only, so only the Maths purchase is named.
    expect(within(panel).getByText("Included with Mathematics 0580 Compiled Past Papers")).toBeInTheDocument();
    expect(panel).not.toHaveTextContent(/Accounting/);
  });

  it("stays open for a student with a Student Plan only through the purchase, never through the plan", async () => {
    await openPaper("none", "active");
    answer1a("15/20 + 8/20 = 23/20", "1 3/20");
    fireEvent.click(aiButton());
    expect(await within(part1a()).findByText("AI marking comes with products that include this paper")).toBeInTheDocument();
  });

  it.each([
    ["signed-out visitors", null, "Sign in to use AI marking"],
    ["students who bought nothing", "none" as const, "AI marking comes with products that include this paper"],
    ["students who bought another paper of the subject", "other-paper" as const, "Your Mathematics 0580 Compiled Past Papers doesn’t include this paper"],
    ["students who bought another subject only", "other-subject" as const, "AI marking comes with products that include this paper"],
    ["students whose access ended", "expired" as const, "Your access to Mathematics 0580 Yearly Solved Past Papers has ended, so AI marking is off for this paper"],
    ["students whose purchase was refunded", "refunded" as const, "Your Mathematics 0580 Yearly Solved Past Papers purchase was refunded, so AI marking is off for this paper"],
    ["students whose purchase was cancelled", "cancelled" as const, "Your Mathematics 0580 Yearly Solved Past Papers purchase was cancelled, so AI marking is off for this paper"],
    ["students whose access was withdrawn", "revoked" as const, "Your access to Mathematics 0580 Yearly Solved Past Papers was withdrawn, so AI marking is off for this paper"],
  ])("shows %s why AI marking is locked, with the products that include the paper, and keeps self-marking", async (_who, who, title) => {
    await openPaper(who);
    answer1a("15/20 + 8/20 = 23/20", "1 3/20");
    const button = aiButton();
    await waitFor(() => expect(button).toHaveAccessibleName(/^AI Mark Answer\s?for question 1\(a\), locked$/));
    expect(button).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    const note = await within(part1a()).findByText(title);
    const region = note.closest("section")!;
    expect(within(region).getByRole("link", { name: "See Mathematics 0580 Yearly Solved Past Papers" })).toHaveAttribute("href", "/products/caie-igcse-mathematics-0580-yearly-solved-papers");
    expect(within(region).getByRole("link", { name: "See Mathematics 0580 Compiled Past Papers" })).toHaveAttribute("href", "/products/caie-igcse-mathematics-0580-compiled-past-papers");
    // No plan route while no plan inclusion names AI marking.
    expect(within(region).queryByRole("link", { name: /Student Plan/ })).toBeNull();
    expect(region).not.toHaveTextContent(/Student Plan/);
    expect(within(region).queryByRole("link", { name: "Sign in" }) !== null).toBe(who === null);
    expect(part1a().querySelector("[data-kind=estimate]")).toBeNull();
    // Self-marking works as before.
    fireEvent.click(within(part1a()).getByRole("button", { name: /^Check answer\s?for question 1\(a\)$/ }));
    expect(await screen.findByLabelText("Mark scheme for question 1(a)", { selector: ".pa-scheme" })).toBeInTheDocument();
  });

  it("says AI marking isn't available yet in an ordinary build, for every student", async () => {
    vi.stubEnv("PC_FIXTURES", "0");
    await openPaper("library");
    expect(screen.getByText("AI marking isn’t available yet.")).toBeInTheDocument();
    answer1a("15/20 + 8/20 = 23/20", "1 3/20");
    fireEvent.click(within(part1a()).getByRole("button", { name: /^AI Mark Answer\s?for question 1\(a\), not available yet$/ }));
    expect(await within(part1a()).findByText("AI marking isn’t available yet")).toBeInTheDocument();
    expect(part1a().querySelector("[data-kind]")).toBeNull();
    // No reviewer previews or prepared answers outside the fixture environment.
    expect(screen.queryByText("Prepared answers (prototype)")).toBeNull();
  });
});

/* ---------- Product page and My Library ---------- */

describe("AI marking as an included feature", () => {
  function renderBuyBox(slug: string) {
    const product = toConfiguredProduct(getProduct(slug)!);
    render(
      <AppProviders>
        <PurchaseProvider product={product}>
          <BuyBox description="" subjectHref="/" categoryHref="/" plansHref="/pricing" aiMarking={productAiMarking(getProduct(slug)!)} />
        </PurchaseProvider>
      </AppProviders>,
    );
  }

  it("says so on an eligible product's page, linking the Answer Online paper", () => {
    renderBuyBox("caie-igcse-mathematics-0580-compiled-past-papers");
    const fact = screen.getByText(/^AI marking included:/);
    expect(fact).toHaveTextContent(
      "AI marking included: when your chosen papers include May June 2025 · Paper 4 · Variant 2 on Answer Online, AI Mark Answer gives an AI estimate against its mark scheme, with nothing else to buy or switch on.",
    );
    expect(within(fact).getByRole("link", { name: "May June 2025 · Paper 4 · Variant 2" })).toHaveAttribute("href", "/boards/caie/igcse/mathematics-0580/past-papers/2025-mj-42/answer");
  });

  it("makes no claim on products that don't include an Answer Online paper", () => {
    renderBuyBox("caie-igcse-mathematics-0580-topical-papers");
    expect(screen.queryByText(/AI marking/)).toBeNull();
  });

  it("claims nothing in a build that can't mark, even where a product's options cover the paper", () => {
    vi.stubEnv("PC_FIXTURES", "0");
    expect(productAiMarking(getProduct("caie-igcse-mathematics-0580-compiled-past-papers")!)).toBeNull();
    const views = ownedProducts({ owner: SAMPLE_OWNER, sample: true, accessState: "free", catalog: buildLibraryCatalog(), from: "/learn/library" });
    const { container } = render(
      <ul>
        {views.map((view) => (
          <LibraryPackCard key={view.product.id} view={view} downloadNoteId="n" />
        ))}
      </ul>,
    );
    expect(container).not.toHaveTextContent(/AI marking/);
  });

  it("shows it on a library purchase that includes the paper, with no button to switch it on", () => {
    const views = ownedProducts({ owner: SAMPLE_OWNER, sample: true, accessState: "free", catalog: buildLibraryCatalog(), from: "/learn/library" });
    const { container } = render(
      <ul>
        {views.map((view) => (
          <LibraryPackCard key={view.product.id} view={view} downloadNoteId="n" />
        ))}
      </ul>,
    );
    const lines = [...container.querySelectorAll(".mlib-card__facts dt")].filter((dt) => dt.textContent === "AI marking");
    expect(lines).toHaveLength(1);
    const card = lines[0]!.closest(".mlib-card")!;
    expect(card).toHaveTextContent("Mathematics 0580 Yearly Solved Past Papers");
    expect(lines[0]!.nextElementSibling).toHaveTextContent("Included on Answer Online for May June 2025 · Paper 4 · Variant 2");
    expect(within(card as HTMLElement).queryByRole("button", { name: /AI|activate|turn on/i })).toBeNull();
  });
});

/* ---------- Fixture boundary ---------- */

describe("fixture boundary", () => {
  const SRC = resolve(import.meta.dirname, "..");
  function sourceFiles(dir: string, out: string[] = []): string[] {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) {
        if (name !== "test") sourceFiles(path, out);
      } else if (/\.(ts|tsx)$/.test(name) && !/\.test\./.test(name)) out.push(path);
    }
    return out;
  }

  it("loads the prepared results only from the marker, behind the literal guard", () => {
    const importers = sourceFiles(SRC).filter((file) => /(?:from\s+|import\()"[^"]*ai-marking-fixtures"/.test(readFileSync(file, "utf8")));
    expect(importers.map((file) => relative(SRC, file))).toEqual(["lib/papers/ai-marking.ts"]);
    const marker = readFileSync(resolve(SRC, "lib/papers/ai-marking.ts"), "utf8");
    expect(marker.match(/if \(process\.env\.PC_FIXTURES === "1"\) \{[\s\S]*?import\("\.\/ai-marking-fixtures"\)/g)).toHaveLength(3);
  });

  it("fails the bundle check if the fixture marker ships", () => {
    const script = readFileSync(resolve(SRC, "../scripts/check-fixtures-bundle.mjs"), "utf8");
    expect(script).toContain(JSON.stringify(AI_MARKING_FIXTURE_MARKER));
    for (const label of ["Preview states (dev only)", "Prepared answers (prototype)", "Slow marking (processing state)", "Sample purchases (AI marking, this page)"])
      expect(script).toContain(JSON.stringify(label));
  });
});
