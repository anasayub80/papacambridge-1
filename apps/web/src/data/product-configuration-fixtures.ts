import type { Availability, OptionGroup, OptionValue, ProductConfiguration, Variation } from "@/lib/commerce/configuration";
import { getPastPapers, type ExamSession, type PastPaper } from "./past-papers";
import type { Product, ProductType } from "./products";
import { FORMER_SOLVED_ID, SOLVED_SKU, TOPICAL_SOLVED_ID, YEARLY_SOLVED_ID } from "./solved-past-papers";

/*
 * SYNTHETIC TEST FIXTURES (board-specific variations, 12 Dec 2026). Loaded only in the fixture
 * environment (PC_FIXTURES=1: tests and `pnpm dev:fixtures`), through `productConfiguration` in
 * data/products.ts. Ordinary builds have no product configuration until the owner confirms real
 * product data (qa/product-variations/batch-a-configuration-inventory.md §7).
 *
 * They model the configuration PATTERNS found in the Batch A audit (sessions that limit variants,
 * Levels only for AS & A Level, paper counts that differ by syllabus, year ranges that differ by
 * product, products with two or three packages or none, fixed single-value groups, simple
 * products, a missing price, unavailable and discontinued variations, tiers, units, an SQA exam
 * diet). Every value, price and text here is made up:
 * - Prices are sample amounts in US dollars (Batch 5, 15 Dec 2026), labelled "Sample" wherever they
 *   show. They are not the reference sites' prices, and bundles ("All papers") have their own amounts.
 * - Package names (Basic / Pro / Premium; on Predicted Papers the plans Basic / Standard / Premium) are versions of one
 *   pack, never Student Plans, and never named like one (Go / Plus / Pro / Ultra on Predicted Papers, owner 19 Dec 2026).
 * - The tables below are expanded into explicit variation records here, the way an importer would
 *   expand an approved rule. The storefront only ever reads the listed variations.
 * - Every other sample pack gets GENERATED test options (owner, 12 Dec 2026, "Use test options"),
 *   built from its own category, qualification, board and synthetic paper list: see `generated`.
 *   Superseded by the real shop export; never real data.
 */

const USD = "USD";
const VERSION = "fixture-2026-12-12";
const SOURCE = { kind: "fixture", note: "Synthetic test fixture: options, prices and wording are made up." } as const;

type Combo = Readonly<Record<string, string | readonly string[]>>;

interface Spec {
  readonly slug: string;
  /** Short code for variation ids: "0580-pred". */
  readonly sku: string;
  readonly groups: readonly OptionGroup[];
  /** The values each group may take; `valid` removes combinations the product does not sell. */
  readonly axes: Readonly<Record<string, readonly (string | readonly string[])[]>>;
  readonly valid?: (combo: Combo) => boolean;
  /** Sample amount in US cents, or null when no price is confirmed. */
  readonly price: (combo: Combo) => number | null;
  readonly availability?: (combo: Combo) => Availability | readonly [Availability, string];
  readonly coverage?: (combo: Combo) => string | undefined;
  readonly includes?: readonly string[];
  readonly delivery?: string;
  readonly access?: string;
}

function expand(spec: Spec): ProductConfiguration {
  let combos: Combo[] = [{}];
  for (const [groupId, values] of Object.entries(spec.axes)) {
    combos = combos.flatMap((combo) => values.map((value) => ({ ...combo, [groupId]: value })));
  }
  const variations: Variation[] = combos.filter((combo) => spec.valid?.(combo) ?? true).map((combo) => {
    const availability = spec.availability?.(combo) ?? "available";
    const [state, note] = typeof availability === "string" ? [availability, undefined] : availability;
    const price = spec.price(combo);
    const coverage = spec.coverage?.(combo);
    const parts = Object.values(combo).map((value) => (typeof value === "string" ? value : value.join("+")));
    return {
      id: [spec.sku, ...parts].join("-"),
      options: combo,
      price: price === null ? null : { amount: price, currency: USD },
      availability: state,
      ...(note ? { availabilityNote: note } : {}),
      ...(coverage ? { coverage } : {}),
    };
  });
  return {
    productId: spec.slug,
    version: VERSION,
    currency: USD,
    groups: spec.groups,
    variations,
    ...(spec.includes ? { includes: spec.includes } : {}),
    ...(spec.delivery ? { delivery: spec.delivery } : {}),
    ...(spec.access ? { access: spec.access } : {}),
    source: SOURCE,
  };
}

/**
 * Each paper, component or unit a subject's synthetic papers use, in number order. Options name it by its
 * number only ("Paper 1"), never its title: the product's description says what each covers (owner,
 * 17 Dec 2026: "it should be paper 1, paper 2, paper 3 we already gave detail in product description").
 */
function componentsOf(papers: readonly PastPaper[]): string[] {
  return [...new Set(papers.map((paper) => paper.paper))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

/** The sessions a subject's synthetic papers sit, in calendar order, with the variants each runs. */
function sessionsOf(papers: readonly PastPaper[]): { session: ExamSession; variants: number[] }[] {
  const found = new Map<string, { session: ExamSession; variants: Set<number> }>();
  for (const paper of papers) {
    const entry = found.get(paper.session.id) ?? { session: paper.session, variants: new Set<number>() };
    if (paper.variant !== undefined) entry.variants.add(paper.variant);
    found.set(paper.session.id, entry);
  }
  return [...found.values()]
    .sort((a, b) => a.session.month - b.session.month)
    .map(({ session, variants }) => ({ session, variants: [...variants].sort((a, b) => a - b) }));
}

/** A small, stable offset per pack, so generated test prices differ by subject. */
function offsetFor(slug: string): number {
  let hash = 0;
  for (const ch of slug) hash = (hash * 31 + ch.charCodeAt(0)) % 9973;
  return (hash % 5) * 50;
}

const round50 = (amount: number) => Math.round(amount / 50) * 50;

/**
 * Every fixture configuration, by product slug: the hand-written ones, then generated test options
 * for every other pack in `products`. Built only when called (fixture environment), so an ordinary
 * build drops this module.
 */
export function buildFixtureConfigurations(products: readonly Product[] = []): ReadonlyMap<string, ProductConfiguration> {
  /* ---------- Shared value lists (each product still lists the ones it sells) ---------- */

  const v = (id: string, label: string, extra: Partial<OptionValue> = {}): OptionValue => ({ id, label, ...extra });

  const group = (
    id: string,
    attribute: OptionGroup["attribute"],
    label: string,
    values: readonly OptionValue[],
    extra: Partial<OptionGroup> = {},
  ): OptionGroup => ({ id, attribute, label, selection: "single", required: true, values, ...extra });

  const CAIE_SESSIONS = {
    // Session names in full, with no slash, everywhere they are bought (owner, 18 Dec 2026: "May June 2027").
    fm27: v("2027-feb-mar", "February March 2027"),
    mj27: v("2027-may-jun", "May June 2027"),
  };

  const variants = (count: 2 | 3) => {
    const list = Array.from({ length: count }, (_, i) => v(`v${i + 1}`, `Variant ${i + 1}`));
    return [...list, v("all", "All variants", { covers: list.map((x) => x.id) })];
  };

  const papers = (numbers: readonly number[], withAll = true) => {
    const list = numbers.map((n) => v(`p${n}`, `Paper ${n}`));
    return withAll ? [...list, v("all", "All papers", { covers: list.map((x) => x.id) })] : list;
  };

  const years = (list: readonly number[]) => list.map((n) => v(`y${n}`, `${n} years`, { short: `Latest ${n} years` }));

  const SERIES_START = 2026;
  const yearCoverage = (combo: Combo) => {
    const n = Number(String(combo.years ?? "").slice(1));
    return n ? `Exam series ${SERIES_START - n + 1} to ${SERIES_START}, every session the syllabus ran (fixture)` : undefined;
  };

  // The owner's package wording, letter for letter, wherever Predicted Papers packages show (owner brief, 18 Dec 2026).
  // Premium (Cambridge candidate responses) is offered for CAIE only.
  const PREDICTED_PACKAGES = {
    basic: v("pkg-basic", "Basic", { note: "Questions with Mark Scheme", includes: ["Predicted papers for the chosen session", "Mark Scheme"] }),
    // "Standard", not "Pro" (owner, 19 Dec 2026: "Name them apart" from the Pro Student Plan). The id stays `pkg-pro`, so
    // saved selections, cart lines and URLs that name it still resolve; prices and inclusions are unchanged.
    standard: v("pkg-pro", "Standard", {
      note: "Questions with Mark Scheme and Detailed Answers",
      includes: ["Predicted papers for the chosen session", "Mark Scheme", "Detailed Answers"],
    }),
    premium: v("pkg-premium", "Premium", {
      note: "Questions with Mark Scheme and Detailed Answers plus Latest Cambridge Candidate Responses",
      includes: ["Predicted papers for the chosen session", "Mark Scheme", "Detailed Answers", "Latest Cambridge Candidate Responses"],
    }),
  };

  const SOLVED_PACKAGES = {
    basic: v("pkg-basic", "Basic", { note: "Worked answers", includes: ["Worked answers for the chosen papers"] }),
    pro: v("pkg-pro", "Pro", { note: "Adds step-by-step guidance", includes: ["Worked answers for the chosen papers", "Step-by-step guidance"] }),
    premium: v("pkg-premium", "Premium", {
      note: "Adds each question before its answer",
      includes: ["Each question before its answer", "Worked answers for the chosen papers", "Step-by-step guidance"],
    }),
  };

  const PACKAGE_HELP = "Versions of this product only. They are not Student Plans.";
  const packageGroup = (values: readonly OptionValue[]) => group("package", "package", "Package", values, { help: PACKAGE_HELP });
  // Predicted Papers name the same group "Plan" (owner brief, 19 Dec 2026: "Replace “Package” with “Plan”" across all
  // Predicted Papers products); the values, their `pkg-` ids and the help stay. Other products keep "Package".
  const predictedPlanGroup = (values: readonly OptionValue[]) => group("package", "package", "Plan", values, { help: PACKAGE_HELP });

  const PREDICTED_DELIVERY = "Released before the exams of the chosen session; you are told when they are ready (fixture wording).";
  const FILES_DELIVERY = "Digital files, opened from My Library (fixture wording).";

  /** Explicit amount per value; a key missing from the table means no confirmed price. */
  const pick = (table: Readonly<Record<string, number>>, key: string): number | null => table[key] ?? null;

  /* ---------- CAIE IGCSE Mathematics 0580 ---------- */

  const m0580Predicted = expand({
    slug: "caie-igcse-mathematics-0580-predicted-papers",
    sku: "0580-pred",
    groups: [
      group("session", "session", "Exam Session", [CAIE_SESSIONS.fm27, CAIE_SESSIONS.mj27]),
      group("variant", "variant", "Variant", variants(3)),
      predictedPlanGroup([PREDICTED_PACKAGES.basic, PREDICTED_PACKAGES.standard, PREDICTED_PACKAGES.premium]),
    ],
    axes: { session: ["2027-feb-mar", "2027-may-jun"], variant: ["v1", "v2", "v3", "all"], package: ["pkg-basic", "pkg-pro", "pkg-premium"] },
    // February March runs one variant only.
    valid: (c) => c.session !== "2027-feb-mar" || c.variant === "v2",
    price: (c) =>
      c.variant === "all"
        ? pick({ "pkg-basic": 2650, "pkg-pro": 3900, "pkg-premium": 4950 }, String(c.package))
        : pick({ "pkg-basic": 1150, "pkg-pro": 1650, "pkg-premium": 2150 }, String(c.package)),
    availability: () => ["preorder", "Pre-order: released before the exams of the chosen session (fixture)."],
    delivery: PREDICTED_DELIVERY,
  });

  const m0580Topical = expand({
    slug: "caie-igcse-mathematics-0580-topical-papers",
    sku: "0580-top",
    groups: [
      group("years", "years", "Years", years([3, 5, 10])),
      group("paper", "paper", "Paper", papers([1, 2, 3, 4])),
      group("variant", "variant", "Variant", variants(3)),
    ],
    axes: { years: ["y3", "y5", "y10"], paper: ["p1", "p2", "p3", "p4", "all"], variant: ["v1", "v2", "v3", "all"] },
    price: (c) => {
      const base = pick({ y3: 900, y5: 1300, y10: 2100 }, String(c.years))!;
      const paper = c.paper === "all" ? 3 : 1; // fixture table: all four papers for the price of three
      const variant = c.variant === "all" ? 2 : 1;
      return base * paper * variant;
    },
    availability: (c) =>
      c.years === "y10" && c.paper === "p1"
        ? ["discontinued", "Paper 1 is no longer offered for 10 years (fixture)."]
        : c.years === "y10" && c.paper === "all" && c.variant === "all"
          ? ["unavailable", "Not offered yet in this combination (fixture)."]
          : "available",
    coverage: yearCoverage,
    delivery: FILES_DELIVERY,
  });

  /*
   * Yearly and Topical Solved Past Papers (two products since 18 Dec 2026, once one with a Type option):
   * each keeps its type's options and prices, and its variation ids, the SKU naming the old type.
   */
  const m0580SolvedSpec = (id: typeof YEARLY_SOLVED_ID | typeof TOPICAL_SOLVED_ID, yearList: readonly number[]) =>
    expand({
      slug: `caie-igcse-mathematics-0580-${id}`,
      sku: `0580-${SOLVED_SKU[id]}`,
      groups: [
        group("years", "years", "Years", years(yearList)),
        group("paper", "paper", "Paper", papers([1, 2, 3, 4])),
        group("variant", "variant", "Variant", variants(3)),
        packageGroup([SOLVED_PACKAGES.basic, SOLVED_PACKAGES.pro, SOLVED_PACKAGES.premium]),
      ],
      axes: {
        years: yearList.map((n) => `y${n}`),
        paper: ["p1", "p2", "p3", "p4", "all"],
        variant: ["v1", "v2", "v3", "all"],
        package: ["pkg-basic", "pkg-pro", "pkg-premium"],
      },
      price: (c) => {
        const base = pick({ y3: 1000, y5: 1500, y10: 2600 }, String(c.years))!;
        const pkg = pick({ "pkg-basic": 1, "pkg-pro": 1.4, "pkg-premium": 1.8 }, String(c.package))!;
        const scope = (c.paper === "all" ? 3 : 1) * (c.variant === "all" ? 2 : 1);
        return Math.round((base * pkg * scope) / 50) * 50;
      },
      coverage: yearCoverage,
      delivery: FILES_DELIVERY,
    });
  // Yearly: 3, 5 or 10 years; topical: 3 or 5.
  const m0580YearlySolved = m0580SolvedSpec(YEARLY_SOLVED_ID, [3, 5, 10]);
  const m0580TopicalSolved = m0580SolvedSpec(TOPICAL_SOLVED_ID, [3, 5]);

  const m0580Yearly = expand({
    slug: "caie-igcse-mathematics-0580-compiled-past-papers",
    sku: "0580-yr",
    groups: [
      // The latest 3 years too, what every plan includes (owner brief "Simplify Student Plan Checkout", 17 Dec 2026).
      group("years", "years", "Years", years([3, 5, 7, 10])),
      group("paper", "paper", "Paper", papers([1, 2, 3, 4], false)),
      group("variant", "variant", "Variant", variants(3)),
    ],
    axes: { years: ["y3", "y5", "y7", "y10"], paper: ["p1", "p2", "p3", "p4"], variant: ["v1", "v2", "v3", "all"] },
    price: (c) => pick({ y3: 500, y5: 700, y7: 950, y10: 1300 }, String(c.years))! * (c.variant === "all" ? 2 : 1),
    coverage: yearCoverage,
    delivery: FILES_DELIVERY,
  });

  const simple = (slug: string, sku: string, amount: number | null, includes: readonly string[], delivery = FILES_DELIVERY) =>
    expand({ slug, sku, groups: [], axes: {}, price: () => amount, includes, delivery });

  const m0580Practice = simple("caie-igcse-mathematics-0580-practice-papers", "0580-prac", 1800, ["Two full mock papers", "Mark schemes"]);
  const m0580Notes = simple("caie-igcse-mathematics-0580-notes-and-books", "0580-notes", 2600, ["Revision notes for the current syllabus"]);

  /* ---------- CAIE AS & A Level Accounting 9706 ---------- */

  const LEVELS = [v("as", "AS Level"), v("a", "A Level"), v("as-a", "Both AS & A Level", { short: "AS & A Level", covers: ["as", "a"] })];

  const a9706Predicted = expand({
    slug: "caie-as-a-level-accounting-9706-predicted-papers",
    sku: "9706-pred",
    groups: [
      group("session", "session", "Exam Session", [CAIE_SESSIONS.fm27, CAIE_SESSIONS.mj27]),
      group("variant", "variant", "Variant", variants(3)),
      group("level", "level", "Level", LEVELS),
      predictedPlanGroup([PREDICTED_PACKAGES.basic, PREDICTED_PACKAGES.standard, PREDICTED_PACKAGES.premium]),
    ],
    axes: {
      session: ["2027-feb-mar", "2027-may-jun"],
      variant: ["v1", "v2", "v3", "all"],
      level: ["as", "a", "as-a"],
      package: ["pkg-basic", "pkg-pro", "pkg-premium"],
    },
    valid: (c) => c.session !== "2027-feb-mar" || c.variant === "v2",
    price: (c) => {
      const pkg = pick({ "pkg-basic": 1200, "pkg-pro": 1700, "pkg-premium": 2200 }, String(c.package))!;
      const level = c.level === "as-a" ? 1.75 : 1;
      const variant = c.variant === "all" ? 2.5 : 1;
      return Math.round((pkg * level * variant) / 50) * 50;
    },
    availability: () => ["preorder", "Pre-order: released before the exams of the chosen session (fixture)."],
    delivery: PREDICTED_DELIVERY,
  });

  const a9706Topical = expand({
    slug: "caie-as-a-level-accounting-9706-topical-papers",
    sku: "9706-top",
    groups: [
      group("years", "years", "Years", years([3, 5, 7, 10])),
      group("paper", "paper", "Paper", papers([1, 2, 3, 4])),
      group("variant", "variant", "Variant", variants(3)),
    ],
    axes: { years: ["y3", "y5", "y7", "y10"], paper: ["p1", "p2", "p3", "p4", "all"], variant: ["v1", "v2", "v3", "all"] },
    price: (c) => pick({ y3: 950, y5: 1350, y7: 1700, y10: 2200 }, String(c.years))! * (c.paper === "all" ? 3 : 1) * (c.variant === "all" ? 2 : 1),
    coverage: yearCoverage,
    delivery: FILES_DELIVERY,
  });

  const a9706SolvedSpec = (id: typeof YEARLY_SOLVED_ID | typeof TOPICAL_SOLVED_ID) =>
    expand({
      slug: `caie-as-a-level-accounting-9706-${id}`,
      sku: `9706-${SOLVED_SKU[id]}`,
      groups: [
        group("years", "years", "Years", years([3, 5])),
        group("paper", "paper", "Paper", papers([1, 2, 3, 4])),
        group("variant", "variant", "Variant", variants(3)),
        packageGroup([SOLVED_PACKAGES.basic, SOLVED_PACKAGES.pro, SOLVED_PACKAGES.premium]),
      ],
      axes: {
        years: ["y3", "y5"],
        paper: ["p1", "p2", "p3", "p4", "all"],
        variant: ["v1", "v2", "v3", "all"],
        package: ["pkg-basic", "pkg-pro", "pkg-premium"],
      },
      price: (c) => {
        const base = pick({ y3: 1100, y5: 1650 }, String(c.years))!;
        const pkg = pick({ "pkg-basic": 1, "pkg-pro": 1.4, "pkg-premium": 1.8 }, String(c.package))!;
        const scope = (c.paper === "all" ? 3 : 1) * (c.variant === "all" ? 2 : 1);
        return Math.round((base * pkg * scope) / 50) * 50;
      },
      coverage: yearCoverage,
      delivery: FILES_DELIVERY,
    });
  const a9706YearlySolved = a9706SolvedSpec(YEARLY_SOLVED_ID);
  const a9706TopicalSolved = a9706SolvedSpec(TOPICAL_SOLVED_ID);

  const a9706Yearly = expand({
    slug: "caie-as-a-level-accounting-9706-compiled-past-papers",
    sku: "9706-yr",
    groups: [
      group("years", "years", "Years", years([3, 5, 7, 10])),
      group("paper", "paper", "Paper", papers([1, 2, 3, 4], false)),
      group("variant", "variant", "Variant", variants(3)),
    ],
    axes: { years: ["y3", "y5", "y7", "y10"], paper: ["p1", "p2", "p3", "p4"], variant: ["v1", "v2", "v3", "all"] },
    price: (c) => pick({ y3: 550, y5: 750, y7: 1000, y10: 1400 }, String(c.years))! * (c.variant === "all" ? 2 : 1),
    coverage: yearCoverage,
    delivery: FILES_DELIVERY,
  });

  const byLevel = (slug: string, sku: string, table: Readonly<Record<string, number>>, includes: readonly string[]) =>
    expand({
      slug,
      sku,
      groups: [group("level", "level", "Level", LEVELS)],
      axes: { level: ["as", "a", "as-a"] },
      price: (c) => pick(table, String(c.level)),
      includes,
      delivery: FILES_DELIVERY,
    });

  const a9706Practice = byLevel("caie-as-a-level-accounting-9706-practice-papers", "9706-prac", { as: 1600, a: 1600, "as-a": 2700 }, [
    "Two full mock papers per level",
    "Mark schemes",
  ]);
  const a9706Notes = byLevel("caie-as-a-level-accounting-9706-notes-and-books", "9706-notes", { as: 2400, a: 2400, "as-a": 4200 }, [
    "Revision notes for the current syllabus",
  ]);

  /* ---------- CAIE O Level Accounting 7707 ---------- */

  const a7707Predicted = expand({
    slug: "caie-o-level-accounting-7707-predicted-papers",
    sku: "7707-pred",
    groups: [
      group("session", "session", "Exam Session", [CAIE_SESSIONS.mj27]),
      group("variant", "variant", "Variant", variants(2)),
      predictedPlanGroup([PREDICTED_PACKAGES.basic, PREDICTED_PACKAGES.standard, PREDICTED_PACKAGES.premium]),
    ],
    axes: { session: ["2027-may-jun"], variant: ["v1", "v2", "all"], package: ["pkg-basic", "pkg-pro", "pkg-premium"] },
    price: (c) => pick({ "pkg-basic": 1150, "pkg-pro": 1650, "pkg-premium": 2150 }, String(c.package))! * (c.variant === "all" ? 2 : 1),
    availability: () => ["preorder", "Pre-order: released before the May June 2027 exams (fixture)."],
    delivery: PREDICTED_DELIVERY,
  });

  const a7707SolvedSpec = (id: typeof YEARLY_SOLVED_ID | typeof TOPICAL_SOLVED_ID) =>
    expand({
      slug: `caie-o-level-accounting-7707-${id}`,
      sku: `7707-${SOLVED_SKU[id]}`,
      groups: [
        group("years", "years", "Years", years([3, 5])),
        group("paper", "paper", "Paper", papers([1, 2])),
        group("variant", "variant", "Variant", variants(2)),
        packageGroup([SOLVED_PACKAGES.basic, SOLVED_PACKAGES.pro]),
      ],
      axes: {
        years: ["y3", "y5"],
        paper: ["p1", "p2", "all"],
        variant: ["v1", "v2", "all"],
        package: ["pkg-basic", "pkg-pro"],
      },
      price: (c) => {
        const base = pick({ y3: 1000, y5: 1500 }, String(c.years))!;
        const scope = (c.paper === "all" ? 1.8 : 1) * (c.variant === "all" ? 1.8 : 1) * (c.package === "pkg-pro" ? 1.4 : 1);
        return Math.round((base * scope) / 50) * 50;
      },
      coverage: yearCoverage,
      delivery: FILES_DELIVERY,
    });
  const a7707YearlySolved = a7707SolvedSpec(YEARLY_SOLVED_ID);
  const a7707TopicalSolved = a7707SolvedSpec(TOPICAL_SOLVED_ID);

  const a7707Notes = expand({
    slug: "caie-o-level-accounting-7707-notes-and-books",
    sku: "7707-notes",
    groups: [group("edition", "edition", "Edition", [v("2027", "2027 edition")])],
    axes: { edition: ["2027"] },
    price: () => 2400,
    includes: ["Revision notes for the current syllabus"],
    delivery: FILES_DELIVERY,
  });

  /* ---------- CAIE IGCSE Physics 0625 ---------- */

  const p0625Topical = expand({
    slug: "caie-igcse-physics-0625-topical-papers",
    sku: "0625-top",
    groups: [
      group("years", "years", "Years", years([3, 5, 7, 10])),
      group("paper", "paper", "Paper", papers([1, 2, 3, 4, 5, 6], true)),
      group("variant", "variant", "Variant", variants(3)),
    ],
    axes: { years: ["y3", "y5", "y7", "y10"], paper: ["p1", "p2", "p3", "p4", "p5", "p6", "all"], variant: ["v1", "v2", "v3", "all"] },
    // The practical papers (5 and 6) are sorted by topic for 3 and 5 years only.
    valid: (c) => !(["p5", "p6"].includes(String(c.paper)) && ["y7", "y10"].includes(String(c.years))),
    price: (c) => pick({ y3: 900, y5: 1300, y7: 1650, y10: 2100 }, String(c.years))! * (c.paper === "all" ? 4 : 1) * (c.variant === "all" ? 2 : 1),
    coverage: yearCoverage,
    delivery: FILES_DELIVERY,
  });

  const p0625Predicted = expand({
    slug: "caie-igcse-physics-0625-predicted-papers",
    sku: "0625-pred",
    groups: [
      group("session", "session", "Exam Session", [CAIE_SESSIONS.fm27, CAIE_SESSIONS.mj27]),
      group("variant", "variant", "Variant", variants(3)),
      predictedPlanGroup([PREDICTED_PACKAGES.basic, PREDICTED_PACKAGES.standard]),
    ],
    axes: { session: ["2027-feb-mar", "2027-may-jun"], variant: ["v1", "v2", "v3", "all"], package: ["pkg-basic", "pkg-pro"] },
    valid: (c) => c.session !== "2027-feb-mar" || c.variant === "v2",
    price: (c) => pick({ "pkg-basic": 1150, "pkg-pro": 1650 }, String(c.package))! * (c.variant === "all" ? 2 : 1),
    availability: () => ["preorder", "Pre-order: released before the exams of the chosen session (fixture)."],
    delivery: PREDICTED_DELIVERY,
  });

  const p0625Yearly = expand({
    slug: "caie-igcse-physics-0625-compiled-past-papers",
    sku: "0625-yr",
    groups: [group("years", "years", "Years", years([3, 5, 10])), group("paper", "paper", "Paper", papers([1, 2, 3, 4, 5, 6], false))],
    axes: { years: ["y3", "y5", "y10"], paper: ["p1", "p2", "p3", "p4", "p5", "p6"] },
    price: () => null, // no confirmed price: shown as such and can't be bought
    coverage: yearCoverage,
    delivery: FILES_DELIVERY,
  });

  const p0625Practice = simple("caie-igcse-physics-0625-practice-papers", "0625-prac", 1800, ["Two full mock papers", "Mark schemes"]);
  const p0625Notes = simple("caie-igcse-physics-0625-notes-and-books", "0625-notes", 2600, ["Revision notes for the current syllabus"]);

  /* ---------- CAIE AS & A Level Mathematics 9709: the level decides the papers ---------- */

  const MATHS_PAPERS = [
    v("p1", "Paper 1"),
    v("p3", "Paper 3"),
    v("p4", "Paper 4"),
    v("p5", "Paper 5"),
    v("p6", "Paper 6"),
  ];

  const m9709Topical = expand({
    slug: "caie-as-a-level-mathematics-9709-topical-papers",
    sku: "9709-top",
    groups: [
      group("level", "level", "Level", [v("as", "AS Level"), v("a", "A Level")]),
      group("paper", "paper", "Paper", MATHS_PAPERS),
      group("years", "years", "Years", years([3, 5])),
    ],
    axes: { level: ["as", "a"], paper: ["p1", "p3", "p4", "p5", "p6"], years: ["y3", "y5"] },
    valid: (c) => (c.level === "as" ? ["p1", "p4", "p5"] : ["p3", "p6"]).includes(String(c.paper)),
    price: (c) => pick({ y3: 950, y5: 1350 }, String(c.years)),
    coverage: yearCoverage,
    delivery: FILES_DELIVERY,
  });

  /* ---------- IB Diploma Programme Physics ---------- */

  const ibPhysicsNotes = expand({
    slug: "ib-dp-physics-notes-and-books",
    sku: "ib-phys-notes",
    groups: [group("level", "level", "Level", [v("sl", "Standard Level (SL)", { short: "SL" }), v("hl", "Higher Level (HL)", { short: "HL" })])],
    axes: { level: ["sl", "hl"] },
    price: (c) => pick({ sl: 2400, hl: 2900 }, String(c.level)),
    includes: ["Revision notes for the current subject guide"],
    delivery: FILES_DELIVERY,
  });

  /* ---------- Other boards (fixture-only products, see FIXTURE_ONLY_PACKS) ---------- */

  const edexcel1MA1Predicted = expand({
    slug: "edexcel-gcse-mathematics-1ma1-predicted-papers",
    sku: "1ma1-pred",
    groups: [
      group("series", "session", "Exam Series", [v("2027-summer", "May June 2027")]),
      group("tier", "tier", "Tier", [v("foundation", "Foundation"), v("higher", "Higher")]),
      predictedPlanGroup([PREDICTED_PACKAGES.basic, PREDICTED_PACKAGES.standard]),
    ],
    axes: { series: ["2027-summer"], tier: ["foundation", "higher"], package: ["pkg-basic", "pkg-pro"] },
    price: (c) => pick({ "pkg-basic": 1150, "pkg-pro": 1650 }, String(c.package)),
    availability: () => ["preorder", "Pre-order: released before the summer 2027 exams (fixture)."],
    delivery: PREDICTED_DELIVERY,
  });

  const UNITS = [v("wbi11", "Unit 1"), v("wbi12", "Unit 2"), v("wbi13", "Unit 3")];
  const UNIT_SETS = [["wbi11"], ["wbi12"], ["wbi13"], ["wbi11", "wbi12"], ["wbi11", "wbi13"], ["wbi12", "wbi13"], ["wbi11", "wbi12", "wbi13"]] as const;

  const edexcelYBI11Topical = expand({
    slug: "edexcel-international-a-level-biology-ybi11-topical-papers",
    sku: "ybi11-top",
    groups: [
      group("units", "unit", "Units", UNITS, { selection: "multiple", help: "Choose one or more units." }),
      group("years", "years", "Years", years([3, 5])),
    ],
    axes: { units: UNIT_SETS, years: ["y3", "y5"] },
    price: (c) => {
      const count = (c.units as readonly string[]).length;
      return Math.round(pick({ 1: 900, 2: 1600, 3: 2100 }, String(count))! * (c.years === "y5" ? 1.5 : 1));
    },
    coverage: (c) => (c.years === "y3" ? "Exam series 2024 to 2026: January, June and October (fixture)" : "Exam series 2022 to 2026: January, June and October (fixture)"),
    delivery: FILES_DELIVERY,
  });

  const aqa8300Topical = expand({
    slug: "aqa-gcse-mathematics-8300-topical-papers",
    sku: "8300-top",
    groups: [
      group("tier", "tier", "Tier", [v("foundation", "Foundation"), v("higher", "Higher")]),
      group(
        "paper",
        "paper",
        "Paper",
        [
          v("p1", "Paper 1"),
          v("p2", "Paper 2"),
          v("p3", "Paper 3"),
          v("all", "All papers", { covers: ["p1", "p2", "p3"] }),
        ],
      ),
      group("years", "years", "Years", years([3, 5])),
    ],
    axes: { tier: ["foundation", "higher"], paper: ["p1", "p2", "p3", "all"], years: ["y3", "y5"] },
    price: (c) => Math.round(pick({ y3: 900, y5: 1300 }, String(c.years))! * (c.paper === "all" ? 2.5 : 1)),
    coverage: (c) => (c.years === "y3" ? "Summer and November series, 2024 to 2026 (fixture)" : "Summer and November series, 2022 to 2026 (fixture)"),
    delivery: FILES_DELIVERY,
  });

  const sqaN5Predicted = expand({
    slug: "sqa-national-5-mathematics-predicted-papers",
    sku: "n5-maths-pred",
    groups: [
      group("diet", "session", "Exam Diet", [v("2027", "2027 diet")]),
      group("paper", "paper", "Paper", [
        v("p1", "Paper 1"),
        v("p2", "Paper 2"),
        v("both", "Both papers", { covers: ["p1", "p2"] }),
      ]),
      predictedPlanGroup([PREDICTED_PACKAGES.basic, PREDICTED_PACKAGES.standard]),
    ],
    axes: { diet: ["2027"], paper: ["p1", "p2", "both"], package: ["pkg-basic", "pkg-pro"] },
    price: (c) => Math.round(pick({ "pkg-basic": 950, "pkg-pro": 1350 }, String(c.package))! * (c.paper === "both" ? 1.8 : 1)),
    availability: () => ["preorder", "Pre-order: released before the 2027 exam diet (fixture)."],
    delivery: PREDICTED_DELIVERY,
  });

  /* ---------- Generated test options for every other sample pack ---------- */

  const TEST_YEAR = 2027;
  const CAIE_SESSION_NAMES: Readonly<Record<string, { id: string; label: string }>> = {
    fm: { id: "2027-feb-mar", label: "February March" },
    mj: { id: "2027-may-jun", label: "May June" },
    on: { id: "2027-oct-nov", label: "October November" },
  };
  const TYPE_SKU: Readonly<Record<ProductType, string>> = {
    "predicted-papers": "pred",
    [YEARLY_SOLVED_ID]: SOLVED_SKU[YEARLY_SOLVED_ID],
    [TOPICAL_SOLVED_ID]: SOLVED_SKU[TOPICAL_SOLVED_ID],
    "topical-papers": "top",
    "practice-papers": "prac",
    "compiled-past-papers": "yr",
    "notes-and-books": "notes",
  };
  const IB_LEVELS = [v("sl", "Standard Level (SL)", { short: "SL" }), v("hl", "Higher Level (HL)", { short: "HL" })];
  const TIERS = [v("foundation", "Foundation"), v("higher", "Higher")];

  /**
   * Test options for a pack without hand-written ones, from its own data: its category decides the
   * groups; a Level group only for AS & A Level (and SL/HL for the IB); tiers only for UK boards'
   * Foundation & Higher subjects; its own papers, components or units; its board's sessions and
   * wording (variants and February March only for CAIE). Deterministic: the same pack always gets
   * the same options and prices.
   */
  const generated = (product: Product): ProductConfiguration => {
    const { board, type, subject, qualification } = product;
    const collection = getPastPapers(subject);
    const caie = board === "caie";
    // A solved product's sample prices are its old Solved Past Papers pack's: the same offset, from that slug.
    const solved = type === YEARLY_SOLVED_ID || type === TOPICAL_SOLVED_ID;
    const offset = offsetFor(solved ? `${board}-${qualification.slug}-${subject.slug}-${FORMER_SOLVED_ID}` : product.slug);

    const levelGroup =
      qualification.slug === "as-a-level"
        ? group("level", "level", "Level", LEVELS)
        : subject.tiers === "SL & HL"
          ? group("level", "level", "Level", IB_LEVELS)
          : null;
    const tierGroup = !caie && subject.tiers === "Foundation & Higher" ? group("tier", "tier", "Tier", TIERS) : null;
    const levelFactor = (c: Combo) => (c.level === "as-a" ? 1.75 : 1);

    const term = collection?.componentTerm ?? "Paper";
    const attribute: OptionGroup["attribute"] = term === "Unit" ? "unit" : term === "Component" ? "component" : "paper";
    const parts = (collection ? componentsOf(collection.papers) : []).map((part) =>
      v(`p${part.toLowerCase().replace(/[^a-z0-9]+/g, "")}`, `${term} ${part}`),
    );
    const partGroup = (withAll: boolean) =>
      parts.length === 0
        ? null
        : group(attribute, attribute, term, withAll && parts.length > 1 ? [...parts, v("all", `All ${term.toLowerCase()}s`, { covers: parts.map((x) => x.id) })] : parts);
    const scope = (c: Combo) => (c[attribute] === "all" ? Math.max(2, parts.length - 1) : 1);

    const sessions = collection ? sessionsOf(collection.papers) : [];
    const sessionValues = sessions.map(({ session }) => {
      const caieName = caie ? CAIE_SESSION_NAMES[session.id] : undefined;
      if (caieName) return v(caieName.id, `${caieName.label} ${TEST_YEAR}`);
      // "May June 2027", never "May/June 2027" (owner, 18 Dec 2026).
      return v(`${TEST_YEAR}-${session.id}`, board === "sqa" ? `${TEST_YEAR} diet` : `${session.label.replace(/\s*\/\s*/g, " ")} ${TEST_YEAR}`);
    });
    const sessionTerm = caie || board === "ib" ? "session" : board === "sqa" ? "diet" : "series";
    // "Exam Session" (owner, 19 Dec 2026), and the other boards' terms the same way: "Exam Series", "Exam Diet".
    const sessionGroup = sessionValues.length
      ? group("session", "session", `Exam ${sessionTerm.charAt(0).toUpperCase()}${sessionTerm.slice(1)}`, sessionValues)
      : null;

    const variantsBySession = new Map(sessions.map(({ variants }, i) => [sessionValues[i]!.id, variants]));
    const allVariants = [...new Set(sessions.flatMap((s) => s.variants))].sort((a, b) => a - b);
    const variantList = allVariants.map((n) => v(`v${n}`, `Variant ${n}`));
    const variantGroup =
      caie && variantList.length
        ? group("variant", "variant", "Variant", variantList.length > 1 ? [...variantList, v("all", "All variants", { covers: variantList.map((x) => x.id) })] : variantList)
        : null;
    // A session runs only its own variants; "All variants" only where it runs more than one.
    const variantRuns = (c: Combo) => {
      if (!variantGroup || !sessionGroup) return true;
      const runs = variantsBySession.get(String(c.session)) ?? [];
      return c.variant === "all" ? runs.length > 1 : runs.includes(Number(String(c.variant).slice(1)));
    };
    const variantFactor = (c: Combo) => (c.variant === "all" ? 2 : 1);

    const yearsGroup = (list: readonly number[]) => group("years", "years", "Years", years(list));

    const spec = (
      groups: readonly (OptionGroup | null)[],
      rest: Omit<Spec, "slug" | "sku" | "groups" | "axes">,
    ): ProductConfiguration => {
      const present = groups.filter((g): g is OptionGroup => g !== null);
      return expand({
        slug: product.slug,
        sku: `${board}-${qualification.slug}-${subject.slug}-${TYPE_SKU[type]}`,
        groups: present,
        axes: Object.fromEntries(present.map((g) => [g.id, g.values.map((x) => x.id)])),
        ...rest,
      });
    };

    switch (type) {
      case "predicted-papers":
        return spec(
          [
            sessionGroup,
            variantGroup,
            levelGroup,
            tierGroup,
            predictedPlanGroup(caie ? [PREDICTED_PACKAGES.basic, PREDICTED_PACKAGES.standard, PREDICTED_PACKAGES.premium] : [PREDICTED_PACKAGES.basic, PREDICTED_PACKAGES.standard]),
          ],
          {
            valid: variantRuns,
            price: (c) => round50((pick({ "pkg-basic": 1100, "pkg-pro": 1600, "pkg-premium": 2100 }, String(c.package))! + offset) * levelFactor(c) * variantFactor(c)),
            availability: () => ["preorder", `Pre-order: released before the exams of the chosen ${sessionTerm} (fixture).`],
            delivery: PREDICTED_DELIVERY,
          },
        );
      case "topical-papers":
        return spec([levelGroup, tierGroup, partGroup(true), yearsGroup(caie ? [3, 5, 10] : [3, 5])], {
          price: (c) => round50((pick({ y3: 900, y5: 1300, y10: 2100 }, String(c.years))! + offset) * scope(c) * levelFactor(c)),
          coverage: yearCoverage,
          delivery: FILES_DELIVERY,
        });
      case YEARLY_SOLVED_ID:
      case TOPICAL_SOLVED_ID:
        return spec(
          [
            // Yearly: every year range; topical: not the longest.
            yearsGroup(caie && type === YEARLY_SOLVED_ID ? [3, 5, 10] : [3, 5]),
            levelGroup,
            tierGroup,
            partGroup(true),
            packageGroup([SOLVED_PACKAGES.basic, SOLVED_PACKAGES.pro, SOLVED_PACKAGES.premium]),
          ],
          {
            price: (c) => {
              const base = pick({ y3: 1000, y5: 1500, y10: 2600 }, String(c.years))! + offset;
              const pkg = pick({ "pkg-basic": 1, "pkg-pro": 1.4, "pkg-premium": 1.8 }, String(c.package))!;
              return round50(base * pkg * scope(c) * levelFactor(c));
            },
            coverage: yearCoverage,
            delivery: FILES_DELIVERY,
          },
        );
      case "practice-papers":
        // The whole subject, never by paper (owner brief, 18 Dec 2026; data/whole-subject-products.ts): no
        // paper group, and one price, the amount "All papers" had (the one paper's, where there is one).
        return spec([levelGroup, tierGroup], {
          price: (c) => round50((900 + offset) * (parts.length > 1 ? scope({ [attribute]: "all" }) : 1) * levelFactor(c)),
          includes: [`A full mock for every ${term.toLowerCase()}`, "Mark schemes"],
          delivery: FILES_DELIVERY,
        });
      case "compiled-past-papers":
        return spec([levelGroup, tierGroup, yearsGroup([3, 5, 10]), partGroup(false), variantGroup], {
          price: (c) => round50((pick({ y3: 500, y5: 700, y10: 1300 }, String(c.years))! + offset) * variantFactor(c) * levelFactor(c)),
          coverage: yearCoverage,
          delivery: FILES_DELIVERY,
        });
      case "notes-and-books":
        return spec([levelGroup, tierGroup], {
          price: (c) => (pick({ as: 2200, a: 2400, "as-a": 3800, sl: 2400, hl: 2900 }, String(c.level)) ?? 2400) + offset,
          includes: [board === "ib" ? "Revision notes for the current subject guide" : "Revision notes for the current syllabus"],
          delivery: FILES_DELIVERY,
        });
    }
  };

  const configurations = new Map(
    [
      m0580Predicted,
      m0580Topical,
      m0580YearlySolved,
      m0580TopicalSolved,
      m0580Yearly,
      m0580Practice,
      m0580Notes,
      a9706Predicted,
      a9706Topical,
      a9706YearlySolved,
      a9706TopicalSolved,
      a9706Yearly,
      a9706Practice,
      a9706Notes,
      a7707Predicted,
      a7707YearlySolved,
      a7707TopicalSolved,
      a7707Notes,
      p0625Topical,
      p0625Predicted,
      p0625Yearly,
      p0625Practice,
      p0625Notes,
      m9709Topical,
      ibPhysicsNotes,
      edexcel1MA1Predicted,
      edexcelYBI11Topical,
      aqa8300Topical,
      sqaN5Predicted,
    ].map((config) => [config.productId, config]),
  );
  for (const product of products) if (!configurations.has(product.slug)) configurations.set(product.slug, generated(product));
  return configurations;
}

/**
 * Packs that exist only in the fixture environment, to show other boards' configurations (tiers,
 * units, an exam diet). Ordinary builds list no packs for these boards.
 */
export const FIXTURE_ONLY_PACKS: readonly { board: string; qualification: string; subject: string; type: string }[] = [
  { board: "edexcel", qualification: "gcse", subject: "mathematics-1ma1", type: "predicted-papers" },
  { board: "edexcel", qualification: "international-a-level", subject: "biology-ybi11", type: "topical-papers" },
  { board: "aqa", qualification: "gcse", subject: "mathematics-8300", type: "topical-papers" },
  { board: "sqa", qualification: "national-5", subject: "mathematics", type: "predicted-papers" },
];
