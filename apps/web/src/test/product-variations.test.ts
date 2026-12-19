import { buildFixtureConfigurations, FIXTURE_ONLY_PACKS } from "@/data/product-configuration-fixtures";
import { STUDENT_PLAN_TIERS } from "@/data/student-plans";
import { getProduct, getProducts, productConfiguration, toStoreProduct } from "@/data/products";
import { editHref, needsReselection, unitSampleAmount } from "@/lib/cart-lines";
import {
  CART_STORAGE_KEY,
  LEGACY_CART_STORAGE_KEY,
  mergeItem,
  migrateLegacyCart,
  parseCart,
  replaceLine,
  type PrototypeCartItem,
} from "@/lib/cart-model";
import {
  isPurchasable,
  priceSummary,
  validateConfiguration,
  variationSummary,
  type ProductConfiguration,
  type Variation,
} from "@/lib/commerce/configuration";
import {
  applyChoice,
  carryOver,
  fixedGroups,
  initialSelection,
  isSimpleConfiguration,
  resolveSelection,
  selectionOf,
  valueStates,
  visibleGroups,
  type Selection,
} from "@/lib/commerce/selection";
import { configuredCartItem, lineIdFor, lineProductId, purchaseSummary } from "@/lib/commerce/store-product";
import { afterEach, describe, expect, it, vi } from "vitest";

/*
 * Board-specific product variations (12 Dec 2026): the configuration model, the option resolver,
 * cart identity and the legacy cart. Fixture data only (PC_FIXTURES=1, see vitest.config.ts).
 */

const SLUGS = {
  predicted: "caie-igcse-mathematics-0580-predicted-papers",
  topical: "caie-igcse-mathematics-0580-topical-papers",
  yearlySolved: "caie-igcse-mathematics-0580-yearly-solved-papers",
  topicalSolved: "caie-igcse-mathematics-0580-topical-solved-papers",
  notes: "caie-igcse-mathematics-0580-notes-and-books",
  accountingPredicted: "caie-as-a-level-accounting-9706-predicted-papers",
  olevelPredicted: "caie-o-level-accounting-7707-predicted-papers",
  olevelNotes: "caie-o-level-accounting-7707-notes-and-books",
  physicsYearly: "caie-igcse-physics-0625-compiled-past-papers",
  edexcelPredicted: "edexcel-gcse-mathematics-1ma1-predicted-papers",
  edexcelUnits: "edexcel-international-a-level-biology-ybi11-topical-papers",
  aqaTopical: "aqa-gcse-mathematics-8300-topical-papers",
  sqaPredicted: "sqa-national-5-mathematics-predicted-papers",
} as const;

const config = (slug: string) => productConfiguration(slug)!;
const allConfigs = () => getProducts().flatMap((product) => (productConfiguration(product.slug) ? [config(product.slug)] : []));
const pick = (c: ProductConfiguration, choices: Readonly<Record<string, string | readonly string[]>>): Selection => {
  let selection: Selection = {};
  for (const [group, value] of Object.entries(choices)) selection = applyChoice(c, selection, group, typeof value === "string" ? [value] : value).selection;
  return selection;
};
const resolved = (c: ProductConfiguration, selection: Selection): Variation => {
  const result = resolveSelection(c, selection);
  if (result.status !== "resolved") throw new Error(`not resolved: ${result.status}`);
  return result.variation;
};

describe("configuration fixtures", () => {
  it("are valid, belong to real catalog packs and cover CAIE and other boards", () => {
    const configs = allConfigs();
    expect(configs.length).toBeGreaterThanOrEqual(20);
    for (const c of configs) {
      expect(validateConfiguration(c, getProduct(c.productId)?.type), c.productId).toEqual([]);
      expect(getProduct(c.productId), c.productId).toBeDefined();
      expect(c.source.kind).toBe("fixture");
      expect(c.currency).toBe("USD");
    }
    expect(new Set(configs.map((c) => getProduct(c.productId)!.board))).toEqual(new Set(["caie", "ib", "edexcel", "aqa", "sqa"]));
    for (const pack of FIXTURE_ONLY_PACKS) expect(getProducts().some((p) => p.board === pack.board && p.type === pack.type)).toBe(true);
  });

  it("use each board's own terms: variants only for CAIE, a series for Edexcel, a diet for SQA", () => {
    for (const c of allConfigs()) {
      const board = getProduct(c.productId)!.board;
      if (board !== "caie") {
        expect(c.groups.some((g) => g.attribute === "variant" || /variant/i.test(g.label)), c.productId).toBe(false);
      }
    }
    expect(config(SLUGS.edexcelPredicted).groups.map((g) => g.label)).toEqual(["Exam Series", "Tier", "Plan"]);
    expect(config(SLUGS.sqaPredicted).groups[0]!.label).toBe("Exam Diet");
    expect(config(SLUGS.aqaTopical).groups.map((g) => g.label)).toEqual(["Tier", "Paper", "Years"]);
    expect(config(SLUGS.edexcelUnits).groups[0]).toMatchObject({ label: "Units", selection: "multiple" });
  });

  it("keep product packages apart from the Student Plans", () => {
    for (const c of allConfigs()) {
      for (const group of c.groups.filter((g) => g.attribute === "package")) {
        // "Plan" on Predicted Papers (owner brief, 19 Dec 2026), "Package" on every other product.
        expect(group.label, c.productId).toBe(getProduct(c.productId)!.type === "predicted-papers" ? "Plan" : "Package");
        expect(group.help).toMatch(/not Student Plans/);
        for (const value of group.values) {
          expect(value.id).toMatch(/^pkg-/);
          expect(STUDENT_PLAN_TIERS.map((tier) => tier.id)).not.toContain(value.id);
        }
      }
    }
  });
});

describe("generated test options (owner, 12 Dec 2026: \"Use test options\")", () => {
  /** The one deliberate no-price fixture, kept to show the "price not available" state. */
  const NO_PRICE_ON_PURPOSE: ReadonlySet<string> = new Set([SLUGS.physicsYearly]);
  const labelsOf = (slug: string, attribute: string) =>
    config(slug).groups.find((g) => g.attribute === attribute)?.values.map((v) => v.label) ?? [];

  it("give every sample pack a valid configuration that a shopper can complete to a priced variation", () => {
    const products = getProducts();
    expect(products.length).toBeGreaterThan(200);
    for (const product of products) {
      const c = productConfiguration(product.slug);
      expect(c, product.slug).not.toBeNull();
      expect(validateConfiguration(c!, product.type), product.slug).toEqual([]);
      if (NO_PRICE_ON_PURPOSE.has(product.slug)) continue;
      const priced = c!.variations.find(isPurchasable);
      expect(priced, product.slug).toBeDefined();
      // Chosen one group at a time, in the page's order, like a shopper.
      const result = resolveSelection(c!, pick(c!, selectionOf(c!, priced!)));
      expect(result, product.slug).toMatchObject({ status: "resolved", purchasable: true, variation: { id: priced!.id, price: { currency: "USD" } } });
    }
  });

  it("add a Level group only to AS & A Level packs (SL/HL for the IB), never to IGCSE or O Level packs", () => {
    for (const product of getProducts()) {
      const levels = config(product.slug).groups.filter((g) => g.attribute === "level").flatMap((g) => g.values.map((v) => v.id));
      if (["igcse", "o-level"].includes(product.qualification.slug)) expect(levels, product.slug).toEqual([]);
      if (levels.some((id) => ["as", "a", "as-a"].includes(id))) expect(product.qualification.slug, product.slug).toBe("as-a-level");
      if (levels.some((id) => ["sl", "hl"].includes(id))) expect(product.board, product.slug).toBe("ib");
    }
    expect(config("caie-as-a-level-biology-9700-topical-papers").groups.map((g) => g.label)).toEqual(["Level", "Paper", "Years"]);
    expect(labelsOf("ib-dp-biology-notes-and-books", "level")).toEqual(["Standard Level (SL)", "Higher Level (HL)"]);
  });

  it("come from each pack's own papers, sessions and board", () => {
    expect(labelsOf("caie-o-level-mathematics-syllabus-d-4024-topical-papers", "paper")).toEqual(["Paper 1", "Paper 2", "All papers"]);
    expect(labelsOf("caie-igcse-chemistry-0620-topical-papers", "paper")).toEqual(["Paper 1", "Paper 2", "Paper 3", "Paper 4", "Paper 5", "Paper 6", "All papers"]);
    // Papers are named by number only, never their titles (owner, 17 Dec 2026): the description says what each covers.
    expect(labelsOf("caie-igcse-first-language-english-0500-topical-papers", "paper")).toEqual(["Paper 1", "Paper 2", "All papers"]);
    expect(labelsOf("caie-as-a-level-chemistry-9701-compiled-past-papers", "paper")).toEqual(["Paper 1", "Paper 2", "Paper 3", "Paper 4", "Paper 5"]);
    expect(labelsOf("caie-as-a-level-mathematics-9709-topical-papers", "paper")).toEqual(["Paper 1", "Paper 3", "Paper 4", "Paper 5", "Paper 6"]);
    expect(labelsOf("edexcel-international-a-level-biology-ybi11-topical-papers", "unit")).toEqual(["Unit 1", "Unit 2", "Unit 3"]);
    // O Level sits no February March session; February March runs Variant 2 only.
    expect(labelsOf("caie-o-level-mathematics-syllabus-d-4024-predicted-papers", "session")).toEqual(["May June 2027", "October November 2027"]);
    const igcse = config("caie-igcse-chemistry-0620-predicted-papers");
    expect(new Set(igcse.variations.filter((v) => v.options.session === "2027-feb-mar").map((v) => v.options.variant))).toEqual(new Set(["v2"]));
    for (const c of allConfigs()) {
      if (getProduct(c.productId)!.board === "caie") continue;
      for (const group of c.groups) for (const value of group.values) expect(value.label, c.productId).not.toMatch(/February|Feb\/|variant/i);
    }
  });

  it("are deterministic and leave the hand-written configurations as they are", () => {
    const handWritten = buildFixtureConfigurations();
    const everything = buildFixtureConfigurations(getProducts());
    expect(buildFixtureConfigurations(getProducts())).toEqual(everything);
    // 26 until Solved Past Papers became two products (18 Dec 2026): each of its three is now two.
    expect(handWritten.size).toBe(29);
    for (const [slug, c] of handWritten) expect(everything.get(slug), slug).toEqual(c);
  });
});

describe("validateConfiguration", () => {
  const base = config(SLUGS.topical);
  const first = base.variations[0]!;

  it("refuses duplicates, made-up values, fractional or foreign prices and plan-like packages", () => {
    expect(validateConfiguration({ ...base, variations: [...base.variations, { ...first, id: "copy" }] }).join(" ")).toMatch(/repeats another variation.s options/);
    expect(validateConfiguration({ ...base, variations: [{ ...first, options: { ...first.options, paper: "p9" } }] }).join(" ")).toMatch(/p9/);
    expect(validateConfiguration({ ...base, variations: [{ ...first, price: { amount: 9.5, currency: "USD" } }] }).length).toBeGreaterThan(0);
    // A price in another currency than the configuration's (US dollars), the retired test code included.
    expect(validateConfiguration({ ...base, variations: [{ ...first, price: { amount: 900, currency: "GBP" } }] }).length).toBeGreaterThan(0);
    expect(validateConfiguration({ ...base, variations: [{ ...first, price: { amount: 900, currency: "XTS" } }] }).length).toBeGreaterThan(0);
    const predicted = config(SLUGS.predicted);
    const plans = predicted.groups.map((g) => (g.attribute === "package" ? { ...g, label: "Plan", values: g.values.map((v) => ({ ...v, id: v.id.replace("pkg-", "") })) } : g));
    expect(validateConfiguration({ ...predicted, groups: plans }, "predicted-papers").length).toBeGreaterThan(0);
    // "Plan" names a package group on Predicted Papers only (owner brief, 19 Dec 2026); its values stay `pkg-` ids.
    expect(validateConfiguration(predicted, "predicted-papers")).toEqual([]);
    expect(validateConfiguration(predicted).join(" ")).toMatch(/labelled like the Student Plans/);
    const solved = config(SLUGS.yearlySolved);
    const solvedPlan = { ...solved, groups: solved.groups.map((g) => (g.attribute === "package" ? { ...g, label: "Plan" } : g)) };
    expect(validateConfiguration(solved, "yearly-solved-papers")).toEqual([]);
    expect(validateConfiguration(solvedPlan, "yearly-solved-papers").join(" ")).toMatch(/labelled like the Student Plans/);
    expect(validateConfiguration({ ...base, variations: [] }).length).toBeGreaterThan(0);
  });
});

describe("prices", () => {
  it("say From only when orderable prices differ, exact for one price, and nothing without one", () => {
    expect(priceSummary(config(SLUGS.topical))).toEqual({ kind: "from", money: { amount: 900, currency: "USD" } });
    expect(priceSummary(config(SLUGS.notes))).toEqual({ kind: "exact", money: { amount: 2600, currency: "USD" } });
    expect(priceSummary(config(SLUGS.physicsYearly))).toEqual({ kind: "none" });
    // Unavailable and discontinued variations never set the starting price.
    const c = config(SLUGS.topical);
    const cheapest = Math.min(...c.variations.filter(isPurchasable).map((v) => v.price!.amount));
    expect(priceSummary(c)).toMatchObject({ money: { amount: cheapest } });
  });

  it("summarise a pack for cards: options to choose, a simple pack, or nothing to buy", () => {
    expect(purchaseSummary(config(SLUGS.topical)).kind).toBe("configurable");
    expect(purchaseSummary(config(SLUGS.olevelNotes))).toMatchObject({ kind: "simple", simple: { summary: [{ label: "Edition", value: "2027 edition" }] } });
    expect(purchaseSummary(config(SLUGS.physicsYearly))).toEqual({ kind: "unavailable", price: { kind: "none" }, reason: "no-price" });
    expect(purchaseSummary(null)).toEqual({ kind: "unavailable", price: { kind: "none" }, reason: "no-configuration" });
  });
});

describe("option resolver", () => {
  it("chooses nothing for the shopper", () => {
    for (const c of allConfigs()) expect(initialSelection(c), c.productId).toEqual({});
  });

  it("limits later groups by earlier choices and names the choice that rules a value out", () => {
    const c = config(SLUGS.predicted);
    const variant = c.groups.find((g) => g.id === "variant")!;
    const states = valueStates(c, pick(c, { session: "2027-feb-mar" }), variant);
    expect(states.get("v2")?.status).toBe("offered");
    expect(states.get("v1")).toMatchObject({ status: "not-offered", because: [{ group: { id: "session" } }] });
    expect(states.get("all")?.status).toBe("not-offered");
  });

  it("keeps compatible later choices when an earlier one changes and clears only the rest", () => {
    const c = config(SLUGS.predicted);
    const before = pick(c, { session: "2027-may-jun", variant: "v1", package: "pkg-pro" });
    const { selection, cleared } = applyChoice(c, before, "session", ["2027-feb-mar"]);
    expect(selection).toEqual({ session: ["2027-feb-mar"], package: ["pkg-pro"] });
    expect(cleared).toEqual([expect.objectContaining({ group: expect.objectContaining({ id: "variant" }), values: [expect.objectContaining({ id: "v1" })] })]);
    const kept = applyChoice(c, pick(c, { session: "2027-may-jun", variant: "v2", package: "pkg-pro" }), "session", ["2027-feb-mar"]);
    expect(kept.cleared).toEqual([]);
  });

  it("shows a group every variation shares as a fact, not a question", () => {
    expect(fixedGroups(config(SLUGS.olevelPredicted)).map(({ group, values }) => [group.label, values.map((v) => v.label)])).toEqual([
      ["Exam Session", ["May June 2027"]],
    ]);
    expect(visibleGroups(config(SLUGS.olevelPredicted), {}).map((g) => g.label)).toEqual(["Variant", "Plan"]);
    expect(isSimpleConfiguration(config(SLUGS.olevelNotes))).toBe(true);
  });

  it("offers each solved product its own year ranges, and levels only where the syllabus has them", () => {
    // Yearly and Topical Solved Past Papers are two products (18 Dec 2026), each with its old type's years and no Type.
    const offered = (slug: string) => {
      const c = config(slug);
      const years = c.groups.find((g) => g.id === "years")!;
      expect(c.groups.map((g) => g.id), slug).not.toContain("type");
      return [...valueStates(c, {}, years)].filter(([, state]) => state.status === "offered").map(([id]) => id);
    };
    expect(offered(SLUGS.yearlySolved)).toEqual(["y3", "y5", "y10"]);
    expect(offered(SLUGS.topicalSolved)).toEqual(["y3", "y5"]);
    expect(config(SLUGS.accountingPredicted).groups.some((g) => g.attribute === "level")).toBe(true);
    expect(config(SLUGS.predicted).groups.some((g) => g.attribute === "level")).toBe(false);
  });

  it("resolves only a whole selection to exactly one listed variation", () => {
    const c = config(SLUGS.topical);
    expect(resolveSelection(c, pick(c, { years: "y3", paper: "p2" }))).toMatchObject({ status: "incomplete", missing: [{ id: "variant" }] });
    const variation = resolved(c, pick(c, { years: "y3", paper: "p2", variant: "v1" }));
    expect(variation).toMatchObject({ id: "0580-top-y3-p2-v1", price: { amount: 900, currency: "USD" } });
    expect(variationSummary(c, variation).map((line) => line.value)).toEqual(["Latest 3 years", "Paper 2", "Variant 1"]);
    // A bundle reads as what it covers; its price is its own record, not a sum.
    const all = resolved(c, pick(c, { years: "y3", paper: "all", variant: "v1" }));
    expect(variationSummary(c, all)[1]!.value).toBe("All papers (Paper 1, Paper 2, Paper 3, Paper 4)");
    // A combination nobody sells never resolves to a neighbour.
    expect(resolveSelection(c, { years: ["y3"], paper: ["p2"], variant: ["v9"] }).status).not.toBe("resolved");
  });

  it("resolves sets of units in a multiple-choice group", () => {
    const c = config(SLUGS.edexcelUnits);
    const variation = resolved(c, pick(c, { units: ["wbi13", "wbi11"], years: "y3" }));
    expect(variation.options.units).toEqual(["wbi11", "wbi13"]);
    expect(resolveSelection(c, pick(c, { years: "y3" })).status).toBe("incomplete");
  });

  it("blocks unavailable, discontinued and unpriced variations", () => {
    const topical = config(SLUGS.topical);
    expect(resolveSelection(topical, { years: ["y10"], paper: ["all"], variant: ["all"] })).toMatchObject({ purchasable: false, blocked: "unavailable" });
    expect(resolveSelection(topical, { years: ["y10"], paper: ["p1"], variant: ["v1"] })).toMatchObject({ purchasable: false, blocked: "discontinued" });
    const yearly = config(SLUGS.physicsYearly);
    const first = yearly.variations[0]!;
    const selection = Object.fromEntries(Object.entries(first.options).map(([k, v]) => [k, typeof v === "string" ? [v] : v]));
    expect(resolveSelection(yearly, selection)).toMatchObject({ purchasable: false, blocked: "price-missing" });
    expect(() => configuredCartItem(toStoreProduct(getProduct(SLUGS.physicsYearly)!), yearly, first)).toThrow();
  });

  it("copies matching choices to another pack only where that pack offers them", () => {
    const topical = config(SLUGS.topical);
    const from = { config: topical, selection: pick(topical, { years: "y10", paper: "p2", variant: "v1" }) };
    const { selection, applied } = carryOver(from, config(SLUGS.yearlySolved));
    expect(applied.map((g) => g.id)).toEqual(["years", "paper", "variant"]);
    expect(selection).toEqual({ years: ["y10"], paper: ["p2"], variant: ["v1"] });
    // Topical Solved Past Papers don't sell 10 years, so years stays a choice; paper and variant carry.
    const topicalSolved = carryOver(from, config(SLUGS.topicalSolved));
    expect(topicalSolved.applied.map((g) => g.id)).toEqual(["paper", "variant"]);
    expect(topicalSolved.selection).toEqual({ paper: ["p2"], variant: ["v1"] });
    expect(carryOver(from, config(SLUGS.edexcelPredicted)).applied).toEqual([]);
  });
});

describe("cart lines for variations", () => {
  const product = toStoreProduct(getProduct(SLUGS.topical)!);
  const c = config(SLUGS.topical);
  const lineFor = (choices: Readonly<Record<string, string>>) => configuredCartItem(product, c, resolved(c, pick(c, choices)));
  const a = lineFor({ years: "y3", paper: "p2", variant: "v1" });
  const b = lineFor({ years: "y3", paper: "p2", variant: "v2" });

  it("give each variation its own line and never a second copy of one", () => {
    expect(a.id).toBe(lineIdFor(SLUGS.topical, "0580-top-y3-p2-v1", false));
    expect(lineProductId(a)).toBe(SLUGS.topical);
    let [items, change] = mergeItem([], a);
    [items, change] = mergeItem(items, b);
    expect(change).toBe("added");
    [items, change] = mergeItem(items, a);
    expect(change).toBe("updated");
    expect(items.map((item) => item.id)).toEqual([a.id, b.id]);
  });

  it("edit one line in place, or fold it into an identical line", () => {
    const c3 = lineFor({ years: "y3", paper: "p2", variant: "v3" });
    expect(replaceLine([a, b], a.id, c3)).toEqual([[{ ...c3, quantity: undefined }, b], "replaced"]);
    expect(replaceLine([a, b], a.id, b)).toEqual([[b], "merged"]);
  });

  it("keep their choices, summary, version and price through storage, and refuse malformed ones", () => {
    expect(parseCart(JSON.stringify([a]))).toEqual([a]);
    expect(parseCart(JSON.stringify([{ ...a, price: { amount: -1, currency: "USD" } }]))).toEqual([]);
    expect(parseCart(JSON.stringify([{ ...a, price: { amount: 9.5, currency: "USD" } }]))).toEqual([]);
    // A line saved before Batch 5 in the XTS test currency reads as US dollars, same amount (no conversion).
    expect(parseCart(JSON.stringify([{ ...a, price: { amount: 900, currency: "XTS" } }]))[0]?.price).toEqual({ amount: 900, currency: "USD" });
    expect(parseCart(JSON.stringify([{ ...a, selection: { paper: "p2" } }]))).toEqual([]);
    expect(parseCart(JSON.stringify([{ ...a, variationId: "has spaces" }]))).toEqual([]);
    expect(unitSampleAmount(a)).toBe(900);
    expect(editHref(a)).toBe(`/products/${SLUGS.topical}?edit=${encodeURIComponent(a.id)}#options`);
  });
});

describe("carts saved before variations", () => {
  const legacy: PrototypeCartItem = {
    id: SLUGS.topical,
    kind: "product",
    title: "Mathematics 0580 Topical Past Papers",
    boardCode: "CAIE",
    category: "Topical Past Papers",
    options: ["p2"],
    optionsLabel: "Papers",
    detail: "Paper 2",
    href: `/products/${SLUGS.topical}`,
  };
  afterEach(() => window.sessionStorage.clear());

  it("move into the new cart once, and their pack lines ask for options instead of guessing", () => {
    const course: PrototypeCartItem = { id: "course-a", kind: "course", title: "Course A", boardCode: "CAIE", category: "Course" };
    window.sessionStorage.setItem(LEGACY_CART_STORAGE_KEY, JSON.stringify([legacy, course]));
    migrateLegacyCart();
    expect(window.sessionStorage.getItem(LEGACY_CART_STORAGE_KEY)).toBeNull();
    expect(parseCart(window.sessionStorage.getItem(CART_STORAGE_KEY) ?? "")).toEqual([legacy, course]);
    migrateLegacyCart();
    expect(parseCart(window.sessionStorage.getItem(CART_STORAGE_KEY) ?? "")).toHaveLength(2);

    expect(needsReselection(legacy)).toBe(true);
    expect(unitSampleAmount(legacy)).toBeNull();
    expect(editHref(legacy)).toBe(`/products/${SLUGS.topical}?edit=${SLUGS.topical}#options`);
  });

  it("are replaced by the first variation of the same pack, never kept beside it", () => {
    const product = toStoreProduct(getProduct(SLUGS.topical)!);
    const c = config(SLUGS.topical);
    const line = configuredCartItem(product, c, resolved(c, pick(c, { years: "y5", paper: "p2", variant: "v1" })));
    expect(mergeItem([legacy], line)).toEqual([[{ ...line, quantity: undefined }], "updated"]);
  });
});

describe("ordinary builds", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("have no configurations, so every pack says it can't be bought yet", () => {
    vi.stubEnv("PC_FIXTURES", "0");
    expect(productConfiguration(SLUGS.topical)).toBeNull();
    expect(toStoreProduct(getProduct(SLUGS.notes)!).purchase).toEqual({ kind: "unavailable", price: { kind: "none" }, reason: "no-configuration" });
    expect(toStoreProduct(getProduct(SLUGS.notes)!).price).toBeNull();
  });
});
