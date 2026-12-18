/**
 * Automatic Student Plan set-up from the subject and the variants the student chooses (owner, 17 Dec 2026:
 * "remove administrative zone, rather have only Variants option"; "No need for paper selection"). A plan
 * includes every paper of its subject, in every variant chosen, at the latest 3 years, with no other
 * question; each variant adds the plan's price again. Synthetic sample subject mappings
 * (data/plan-zone-fixtures.ts) and sample products only, under PC_FIXTURES=1: every variant number is made
 * up, and an ordinary build holds no mapping.
 */
import PricingPage from "@/app/pricing/page";
import { AppProviders } from "@/components/providers";
import { joinIncludedRows } from "@/components/checkout/plan-order-summary";
import { zoneData, zoneScheme } from "@/data/plan-zones";
import {
  answersFromParam,
  answersToParam,
  mergeIncludedLines,
  planLevel,
  planQuote,
  quoteProblemText,
  studentPlan,
  subjectSelectionsFromParams,
  subjectSelectionsToParams,
  type AddonSelection,
  type PlanAnswers,
  type StudentPlanId,
} from "@/data/student-plans";
import { planAddonCatalogue, planAddonOffer } from "@/lib/plan-addons";
import { planCheckoutFromParams, planCheckoutHref } from "@/lib/plan-checkout";
import { subjectPlanDetails, variantCount, VARIANTS_QUESTION } from "@/lib/plan-included";
import type { DemoPlanLine } from "@/lib/plan-checkout";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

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
  vi.stubEnv("PC_FIXTURES", "1");
  return () => vi.unstubAllEnvs();
});

const MATHS = "mathematics-0580";
const COMPILED = "caie-igcse-mathematics-0580-compiled-past-papers";
const PREDICTED_V3 = "caie-igcse-mathematics-0580-predicted-papers~0580-pred-2027-may-jun-v3-pkg-basic";
const level = (id: string) => planLevel("caie", id)!;

/** What a plan includes for a subject, as the plans page and the checkout work it out. */
function details(levelId: string, plan: StudentPlanId, subject: string, answers: PlanAnswers = {}) {
  const at = level(levelId);
  return subjectPlanDetails({
    board: "caie",
    level: at,
    tier: studentPlan(plan),
    subject,
    answers,
    catalogue: planAddonCatalogue("caie", at),
  });
}

/** A subject's quote, priced from the same offer as the page's. */
function quoteFor(plan: StudentPlanId, selection: AddonSelection, levelId = "igcse") {
  const tier = studentPlan(plan);
  const offer = planAddonOffer("caie", level(levelId), tier, selection);
  // The fixture catalogue always sells this level's products, so the offer's lines are there.
  const lines = offer.lines ?? [];
  return { offer: { ...offer, lines }, quote: planQuote(tier, selection, offer) };
}

const params = (values: Record<string, string>) => ({ get: (key: string) => values[key] ?? null });
const papersOf = (d: ReturnType<typeof details>) => d.papers?.map((paper) => paper.paper);
const questionsOf = (d: ReturnType<typeof details>) => d.questions.map((question) => [question.id, question.options.map((option) => option.id)]);

/** The latest 3 years in a sample line id ("…-y3-…" or "…-y3"), never 5, 7 or 10. */
const latestThree = (id: string) => /-y3(-|$)/.test(id) && !/-y(5|7|10)(-|$)/.test(id);
// Bulk Downloading (Compiled Past Papers): every available year, 10 for Mathematics 0580 (owner, 18 Dec 2026).
const everyYear = (id: string) => /-y10(-|$)/.test(id);

describe("subject mappings (central, Admin-ready, sample only)", () => {
  it("holds no mapping in an ordinary build, so nothing is assumed", () => {
    vi.stubEnv("PC_FIXTURES", "0");
    expect(zoneData()).toEqual({ schemes: [], mappings: [] });
    expect(zoneScheme("caie", "igcse")).toBeNull();
  });

  it("labels every sample scheme and mapping as sample data", () => {
    const data = zoneData();
    expect(data.schemes.length).toBeGreaterThan(0);
    expect(data.mappings.length).toBeGreaterThan(0);
    for (const entry of [...data.schemes, ...data.mappings]) expect(entry.source.kind).toBe("sample");
  });
});

describe("automatic set-up from the subject and the chosen variants", () => {
  it("asks only which variants, several allowed, and sets up nothing until they are chosen", () => {
    const open = details("igcse", "pro", MATHS);
    expect(open.questions).toEqual([
      {
        id: VARIANTS_QUESTION,
        label: "Select variants for your included study resources.",
        multiple: true,
        options: [
          { id: "v1", label: "Variant 1" },
          { id: "v2", label: "Variant 2" },
          { id: "v3", label: "Variant 3" },
        ],
      },
    ]);
    expect(VARIANTS_QUESTION).toBe("variants");
    expect(open.missing).toEqual(["variants"]);
    expect(open.variants).toEqual([]);
    expect(open.papers).toBeNull();
    expect("predicted" in open).toBe(false);
    expect(open.products).toEqual([]);
    // An answer naming a variant the subject isn't sold in sets up nothing either.
    expect(details("igcse", "pro", MATHS, { variants: ["v9"] }).missing).toEqual(["variants"]);
    expect(details("igcse", "pro", MATHS, { variants: ["v1", "v9"] }).missing).toEqual(["variants"]);
    // The quote waits for it, and says so.
    const { quote, offer } = quoteFor("pro", { subject: MATHS, included: null, added: [] });
    expect(offer.detailsMissing).toBe(true);
    expect(quote.problems).toContain("details-required");
    expect(quote.lines.filter((line) => line.included)).toEqual([]);
    expect(quoteProblemText("details-required", studentPlan("pro"))).toBe("Choose the variants and answer the questions for this subject on the Subjects step.");
  });

  it("includes every paper of Mathematics 0580, Core and Extended, in the chosen variant, every available year of compiled papers and Plus's 3 years of topicals, never asking tier or years", () => {
    const one = details("igcse", "plus", MATHS, { variants: ["v2"] });
    expect(one.missing).toEqual([]);
    expect(one.source).toBe("mapping");
    expect(one.variants).toEqual(["v2"]);
    expect(variantCount(one)).toBe(1);
    expect(papersOf(one)).toEqual(["p1", "p2", "p3", "p4"]);
    expect(questionsOf(one)).toEqual([["variants", ["v1", "v2", "v3"]]]);
    // Compiled papers every available year, topicals Plus's latest 3 years: one line per paper in Variant 2.
    const papers = one.products.filter((set) => set.slot === "compiled-past-papers" || set.slot === "topical-papers").flatMap((set) => set.lines);
    expect(papers).toHaveLength(8);
    for (const id of papers) {
      expect(id.includes("compiled-past-papers") ? everyYear(id) : latestThree(id), id).toBe(true);
      expect(id, id).toMatch(/-v2(-|$)/);
    }
    for (const paper of ["p1", "p2", "p3", "p4"]) expect(papers.filter((id) => id.includes(`-${paper}-`)).length, paper).toBe(2);
  });

  it("sets up the included products for every chosen variant, once each", () => {
    const two = details("igcse", "plus", MATHS, { variants: ["v2", "v1"] });
    // In the catalogue's order, whatever order they were chosen in.
    expect(two.variants).toEqual(["v1", "v2"]);
    expect(variantCount(two)).toBe(2);
    const compiled = two.products.find((set) => set.slot === "compiled-past-papers")!.lines;
    expect(compiled).toEqual(
      ["v1", "v2"].flatMap((variant) => ["p1", "p2", "p3", "p4"].map((paper) => `${COMPILED}~0580-yr-y10-${paper}-${variant}`)),
    );
    expect(new Set(compiled).size).toBe(compiled.length);
    // A product not sold by paper or variant is included once.
    expect(two.products.find((set) => set.slot === "notes-and-books")?.lines).toEqual(["caie-igcse-mathematics-0580-notes-and-books"]);
  });

  it("asks no paper, tier, practical or level question for any subject, mapped or not", () => {
    const cases: [string, StudentPlanId, string][] = [
      ["igcse", "ultra", "physics-0625"],
      ["igcse", "plus", "accounting-0452"],
      ["igcse", "go", "information-and-communication-technology-0417"],
      ["o-level", "plus", "accounting-7707"],
      ["as-level", "pro", "biology-9700"],
      ["as-level", "plus", "mathematics-9709"],
      ["as-and-a-level", "pro", "accounting-9706"],
    ];
    for (const [at, plan, subject] of cases) {
      const d = details(at, plan, subject);
      expect(d.questions.map((question) => question.id), subject).toEqual(["variants"]);
      expect(d.notes, subject).toEqual([]);
    }
    // Physics: the practical and its alternative are both included.
    expect(papersOf(details("igcse", "ultra", "physics-0625", { variants: ["v1"] }))).toEqual(["p1", "p2", "p3", "p4", "p5", "p6"]);
    // AS Level Biology: only the AS papers of the mapping; AS & A Level Accounting: both levels' papers.
    expect(papersOf(details("as-level", "pro", "biology-9700", { variants: ["v2"] }))).toEqual(["p1", "p2", "p3"]);
    expect(papersOf(details("as-and-a-level", "pro", "accounting-9706", { variants: ["v1"] }))).toEqual(["p1", "p2", "p3", "p4"]);
    // No mapping held: every paper the included products sell.
    const unmapped = details("as-level", "plus", "mathematics-9709", { variants: ["v2"] });
    expect(unmapped.source).toBe("products");
    expect(unmapped.missing).toEqual([]);
    expect(unmapped.papers?.length).toBeGreaterThan(0);
  });

  it("sets up no Predicted Papers variant with any plan, and asks no Predicted Papers question (owner, 17 and 18 Dec 2026)", () => {
    for (const plan of ["go", "plus", "pro", "ultra"] as const) {
      const set = details("igcse", plan, MATHS, { variants: ["v1"] });
      expect("predicted" in set, plan).toBe(false);
      expect(set.products.map((entry) => entry.slot), plan).not.toContain("predicted-papers");
      expect(set.questions.map((question) => question.id), plan).toEqual([VARIANTS_QUESTION]);
    }
    expect(details("as-and-a-level", "pro", "accounting-9706", { variants: ["v1"] }).missing).toEqual([]);
  });

  it("names an included product it can't set up, and never swaps in another option or charges it", () => {
    // Physics 0625's Compiled Past Papers have no confirmed price.
    const physics = details("igcse", "ultra", "physics-0625", { variants: ["v1"] });
    // Named in the plans as Bulk Downloading (owner, 18 Dec 2026).
    expect(physics.unresolved).toEqual([{ slot: "compiled-past-papers", title: "Bulk Downloading", reason: "Its price isn’t confirmed yet." }]);
    expect(physics.products.some((set) => set.slot === "compiled-past-papers")).toBe(false);
    const { quote } = quoteFor("ultra", { subject: "physics-0625", included: null, added: [], answers: { variants: ["v1"] } });
    expect(quote.problems).toEqual([]);
    expect(quote.total?.amount).toBe(199);
  });

  it("sets up again when the variants or the plan change", () => {
    const included = (plan: StudentPlanId, variants: string[]) =>
      quoteFor(plan, { subject: MATHS, included: null, added: [], answers: { variants } })
        .quote.lines.filter((line) => line.included)
        .map((line) => line.id);
    expect(included("plus", ["v1"])).not.toEqual(included("plus", ["v2"]));
    expect(included("plus", ["v1", "v2"])).toEqual(expect.arrayContaining([...included("plus", ["v1"]), ...included("plus", ["v2"])]));
    // Plus and Pro both include Topical Solved Past Papers: 3 years on Plus, 5 on Pro; Practice/Mock Papers start at Pro (owner, 17 Dec 2026).
    expect(included("plus", ["v2"]).filter((id) => id.includes("solved-papers~0580-sol-topical-y3"))).toHaveLength(4);
    expect(included("pro", ["v2"]).filter((id) => id.includes("solved-papers~0580-sol-topical-y5"))).toHaveLength(4);
    expect(included("pro", ["v2"]).filter((id) => id.includes("topical-papers~0580-top-y5"))).toHaveLength(4);
    expect(included("plus", ["v2"])).not.toContain("includes-caie-igcse-mathematics-0580-practice-papers");
    expect(included("pro", ["v2"])).toContain("includes-caie-igcse-mathematics-0580-practice-papers");
    expect(included("ultra", ["v2"])).toContain("includes-caie-igcse-mathematics-0580-practice-papers");
    // Yearly Solved Past Papers are Ultra's only.
    expect(included("pro", ["v2"]).some((id) => id.includes("sol-yearly"))).toBe(false);
    expect(included("ultra", ["v2"]).filter((id) => id.includes("sol-yearly-y5"))).toHaveLength(4);
  });
});

describe("billing: each variant the plan's price, included products at no charge, Predicted Papers at shop price", () => {
  const PLUS: AddonSelection = { subject: MATHS, included: null, added: [], answers: { variants: ["v2"] } };
  const TWO: AddonSelection = { ...PLUS, answers: { variants: ["v1", "v2"] } };

  it("prices the plan once per chosen variant, and never charges what's included", () => {
    expect((["go", "plus", "pro", "ultra"] as const).map((id) => studentPlan(id).price.amount)).toEqual([19, 99, 149, 199]);
    const one = quoteFor("plus", PLUS).quote;
    expect(one.problems).toEqual([]);
    expect(one.planVariants).toBe(1);
    // Quote amounts are dollars (the checkout's snapshot keeps cents).
    expect(one.planPrice.amount).toBe(99);
    expect(one.total?.amount).toBe(99);
    // One variant: no "× $99", only what the plan's study resources are for (owner, 18 Dec 2026).
    expect(one.lines.find((line) => line.kind === "plan")).toMatchObject({ detail: "Study resources for Variant 2" });

    const two = quoteFor("plus", TWO).quote;
    expect(two.planVariants).toBe(2);
    expect(two.planPrice.amount).toBe(198);
    expect(two.total?.amount).toBe(198);
    expect(two.lines.find((line) => line.kind === "plan")).toMatchObject({ price: { amount: 198 }, detail: "Study resources for Variant 1, Variant 2 · 2 × $99" });
    // Every included line, both variants', is free.
    const included = two.lines.filter((line) => line.included);
    expect(included.length).toBeGreaterThan(one.lines.filter((line) => line.included).length);
    expect(two.lines.filter((line) => !line.included).map((line) => line.kind)).toEqual(["plan"]);

    expect(quoteFor("ultra", { ...TWO, subject: MATHS }).quote.total?.amount).toBe(398);
  });

  it("charges a Predicted Papers variant at its full shop price on top, never discounted, and accepts it at checkout", () => {
    for (const selection of [PLUS, TWO]) {
      const { quote } = quoteFor("plus", { ...selection, added: [PREDICTED_V3] });
      const predicted = quote.lines.filter((line) => line.kind === "variant");
      expect(predicted.map((line) => line.id)).toEqual([`added-${PREDICTED_V3}`]);
      const price = predicted[0]!.price!.amount!;
      expect(price).toBeGreaterThan(0);
      expect(quote.savings).toBeNull();
      expect(quote.lines.some((line) => line.kind === "discount")).toBe(false);
      expect(quote.total?.amount).toBe(quote.planPrice.amount! + price);
    }
    const result = planCheckoutFromParams(
      params({ board: "caie", level: "igcse", plan: "plus", subject: MATHS, answers: "variants:v1.v2", variants: PREDICTED_V3 }),
      planAddonOffer,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const paid = result.snapshot.lines.filter((line) => !line.included);
    expect(paid.map((line) => line.kind)).toEqual(["plan", "variant"]);
    expect(result.snapshot.total).toBe(19800 + paid[1]!.amount!);
  });

  it("refuses any other product at checkout, even one the plan already includes", () => {
    const refused = (products: string) =>
      planCheckoutFromParams(params({ board: "caie", level: "igcse", plan: "plus", subject: MATHS, answers: "variants:v2", products }), planAddonOffer);
    const reason = "Only Predicted Papers can be added to a Student Plan. Review your add-ons.";
    expect(refused(`${COMPILED}~0580-yr-y5-p2-v2`)).toMatchObject({ ok: false, reason });
    expect(refused(`${COMPILED}~0580-yr-y3-p2-v2`)).toMatchObject({ ok: false, reason });
  });

  it("checks out with no add-ons from the subject and variants alone, and keeps what's included out of the link", () => {
    const result = planCheckoutFromParams(params({ board: "caie", level: "igcse", plan: "plus", subject: MATHS, answers: "variants:v1.v2" }), planAddonOffer);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.snapshot.total).toBe(19800);
    expect(result.snapshot.lines.filter((line) => line.included).length).toBeGreaterThan(0);
    expect(result.snapshot.lines.filter((line) => !line.included).map((line) => line.kind)).toEqual(["plan"]);
    const href = planCheckoutHref({ board: "caie", level: "igcse", plan: "plus", selection: result.selection });
    const written = new URLSearchParams(href.split("?")[1]);
    expect(written.has("zone")).toBe(false);
    expect(written.get("answers")).toBe("variants:v1.v2");
    expect(written.has("includes")).toBe(false);
    expect(written.get("variants")).toBeNull();
  });

  it("refuses a checkout link without variants, ignores an old link's zone and answers, and sets up nothing from included products written into it", () => {
    const refused = (values: Record<string, string>) => {
      const result = planCheckoutFromParams(params({ board: "caie", level: "igcse", plan: "plus", subject: MATHS, ...values }), planAddonOffer);
      return result.ok ? null : result.reason;
    };
    const text = "Choose the variants and answer the questions for this subject on the Subjects step.";
    expect(refused({})).toBe(text);
    // An old zone link: its zone and tier answer decide nothing now.
    expect(refused({ zone: "1", answers: "tier:extended" })).toBe(text);
    expect(refused({ answers: "variants:v9" })).toBe(text);
    expect(
      refused({ variants: "+caie-igcse-mathematics-0580-predicted-papers~0580-pred-2027-may-jun-v1-pkg-basic", includes: `${COMPILED}~0580-yr-y5-p1-v1` }),
    ).toBe(text);
    // With variants, an old link's zone is simply ignored.
    expect(refused({ zone: "1", answers: "variants:v2" })).toBeNull();
  });
});

describe("the link: each subject's variants, never a zone or what's included", () => {
  it("reads and writes each subject's variants, ignoring a zone", () => {
    expect(answersFromParam("variants:v1.v2")).toEqual({ variants: ["v1", "v2"] });
    expect(answersToParam({ variants: ["v1", "v2"] })).toBe("variants:v1.v2");
    const query = new URLSearchParams("zone=3&subject=mathematics-0580&answers=variants:v1.v3&subject2=accounting-0452&answers2=variants:v2");
    const read = subjectSelectionsFromParams(query).selections;
    expect(read.map((entry) => [entry.subject, entry.answers])).toEqual([
      ["mathematics-0580", { variants: ["v1", "v3"] }],
      ["accounting-0452", { variants: ["v2"] }],
    ]);
    for (const entry of read) expect(entry).not.toHaveProperty("zone");
    const written = subjectSelectionsToParams(read);
    expect(written.answers).toBe("variants:v1.v3");
    expect(written.answers2).toBe("variants:v2");
    expect(written.includes).toBeNull();
    // An earlier link's zone is cleared, never written.
    expect(written.zone ?? null).toBeNull();
  });
});

describe("one row per included product", () => {
  it("joins an included product's papers and variants in the plans page and the checkout summary", () => {
    const { quote } = quoteFor("plus", { subject: MATHS, included: null, added: [], answers: { variants: ["v1", "v2"] } });
    const rows = mergeIncludedLines(quote.lines.filter((line) => line.included));
    expect(rows.find((line) => line.label.endsWith("Compiled Past Papers"))?.detail).toBe("Latest 10 years · Paper 1, Paper 2, Paper 3, Paper 4 · Variant 1, Variant 2");
    expect(rows.find((line) => line.label.endsWith("Topical Past Papers"))?.detail).toBe("Latest 3 years · Paper 1, Paper 2, Paper 3, Paper 4 · Variant 1, Variant 2");
    const line = (id: string, detail: string): DemoPlanLine => ({ id, kind: "included-product", label: "Compiled Past Papers", detail, amount: null, included: true, sample: true });
    expect(joinIncludedRows([line("a", "Latest 3 years · Paper 2 · Variant 1"), line("b", "Latest 3 years · Paper 4 · Variant 1")]).map((row) => row.detail)).toEqual([
      "Latest 3 years · Paper 2, Paper 4 · Variant 1",
    ]);
  });
});

function renderPage(search: string) {
  nav.search = new URLSearchParams(search);
  window.localStorage.setItem("pc_selected_board", "caie");
  return render(
    <AppProviders>
      <PricingPage />
    </AppProviders>,
  );
}
const lastQuery = () => new URLSearchParams(nav.replace.mock.lastCall![0].split("?")[1]);

describe("plans page: the variants on the Subjects step, and the Predicted Papers add-on", () => {
  it("asks each subject only which variants, with no zone, and won't continue until they're chosen", async () => {
    renderPage("board=caie&level=igcse&plan=plus&step=subjects&subject=mathematics-0580&subject2=accounting-0452");
    const groups = await screen.findAllByRole("group", { name: /Select variants for your included study resources\./ });
    expect(groups).toHaveLength(2);
    expect(within(groups[0]!).getAllByRole("checkbox").map((box) => box.closest("label")?.textContent)).toEqual(["Variant 1", "Variant 2", "Variant 3"]);
    expect(screen.queryByText(/administrative zone/i)).toBeNull();
    expect(screen.queryByRole("group", { name: /tier|paper/i })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Continue to add-ons" }));
    expect(within(groups[0]!).getByText("Choose at least one.")).toBeInTheDocument();
    expect(groups[0]).toHaveFocus();
    expect(nav.replace.mock.calls.some(([url]) => String(url).includes("step=add-ons"))).toBe(false);

    fireEvent.click(within(groups[0]!).getByRole("checkbox", { name: "Variant 1" }));
    expect(lastQuery().get("answers")).toBe("variants:v1");
    expect(lastQuery().has("zone")).toBe(false);
  });

  it("shows what each subject's plan is set up for and its price per variant, then offers only Predicted Papers on the add-ons step", async () => {
    const query = "board=caie&level=igcse&plan=plus&zone=1&subject=mathematics-0580&answers=variants:v1.v2&subject2=accounting-0452&answers2=variants:v1";
    const { unmount } = renderPage(`${query}&step=subjects`);
    // No green "Included products set up for …" line under the variants (owner, 17 Dec 2026).
    await screen.findAllByRole("group", { name: /Select variants for your included study resources\./ });
    expect(screen.queryByText(/Included products set up for/)).toBeNull();
    expect(screen.getAllByText(/Plus · 2 variants × \$99/).length).toBeGreaterThan(0);
    expect(screen.getAllByText("$198.00").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Continue to add-ons" }));
    expect(lastQuery().get("step")).toBe("add-ons");
    unmount();

    renderPage(`${query}&step=add-ons`);
    expect(await screen.findByRole("heading", { name: "Predicted Papers" })).toBeInTheDocument();
    // No product cards and no "included" card on this step: what's included is in the summary and the review.
    expect(screen.queryByRole("list", { name: "Included with Plus" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Optional add-ons" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Compiled Past Papers/ })).toBeNull();
    // Predicted Papers are optional: the blue button walks the subjects one by one, then on to the review (owner, 17 Dec 2026).
    expect(screen.queryByRole("button", { name: "Continue to review" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Next subject" }));
    expect(screen.getByRole("tab", { name: "Accounting 0452" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Up to 99% accurate predictions for Accounting 0452.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Next subject" })).toBeNull();
    expect(screen.getByRole("button", { name: "Continue to review" })).not.toHaveAttribute("aria-disabled");
  });
});
