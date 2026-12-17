/**
 * Zone-based, automatic Student Plan set-up (owner brief "Simplify Student Plan Checkout — Automatic Included
 * Products and Zone-Based Configuration", 17 Dec 2026): the subject, the administrative zone and only the
 * answers the zone can't give decide what each plan includes, at the latest 3 years, with no set-up by the
 * student; 5 and 10 years and more papers or variants are paid add-ons. Synthetic sample zones and mappings
 * (data/plan-zone-fixtures.ts) and sample products only, under PC_FIXTURES=1: every variant number is made up,
 * and an ordinary build holds no zone and no mapping.
 */
import PricingPage from "@/app/pricing/page";
import { AppProviders } from "@/components/providers";
import { joinIncludedRows } from "@/components/checkout/plan-order-summary";
import { zoneData, zoneScheme } from "@/data/plan-zones";
import {
  answersFromParam,
  answersToParam,
  mergeIncludedLines,
  planCoverKind,
  planLevel,
  planQuote,
  planSetup,
  quoteProblemText,
  studentPlan,
  subjectSelectionsFromParams,
  subjectSelectionsToParams,
  type AddonSelection,
  type PlanAnswers,
  type StudentPlanId,
} from "@/data/student-plans";
import { planAddonCatalogue, planAddonOffer, planPredictedCatalogue } from "@/lib/plan-addons";
import { planCheckoutFromParams, planCheckoutHref } from "@/lib/plan-checkout";
import { subjectPlanDetails } from "@/lib/plan-included";
import type { DemoPlanLine } from "@/lib/plan-checkout";
import { fireEvent, render, screen, within } from "@testing-library/react";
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
  vi.stubEnv("PC_FIXTURES", "1");
  return () => vi.unstubAllEnvs();
});

const MATHS = "mathematics-0580";
const level = (id: string) => planLevel("caie", id)!;

/** What a plan includes for a subject, as the plans page and the checkout work it out. */
function details(levelId: string, plan: StudentPlanId, subject: string, zone: string | null, answers: PlanAnswers = {}) {
  const at = level(levelId);
  return subjectPlanDetails({
    board: "caie",
    level: at,
    tier: studentPlan(plan),
    subject,
    zone,
    answers,
    catalogue: planAddonCatalogue("caie", at),
    predicted: planPredictedCatalogue("caie", at),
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

/** The latest 3 years in a sample line id ("…-y3-…" or "…-y3"), never 5, 7 or 10. */
const latestThree = (id: string) => /-y3(-|$)/.test(id) && !/-y(5|7|10)(-|$)/.test(id);

describe("zone data (central, Admin-ready, sample only)", () => {
  it("holds no zone or mapping in an ordinary build, so no zone is asked and nothing is assumed", () => {
    vi.stubEnv("PC_FIXTURES", "0");
    expect(zoneData()).toEqual({ schemes: [], mappings: [] });
    expect(zoneScheme("caie", "igcse")).toBeNull();
  });

  it("labels every sample zone scheme and mapping as sample data", () => {
    const data = zoneData();
    expect(data.schemes.length).toBeGreaterThan(0);
    for (const entry of [...data.schemes, ...data.mappings]) expect(entry.source.kind).toBe("sample");
    expect(zoneScheme("caie", "igcse")?.zones.map((zone) => zone.label)).toEqual(["Zone 1", "Zone 2", "Zone 3", "Zone 4", "Zone 5", "Zone 6"]);
  });
});

describe("automatic set-up from the subject, the zone and the essential answers", () => {
  it("sets up Mathematics 0580's papers and variant from the zone and tier, at the latest 3 years, never asking years", () => {
    const extended1 = details("igcse", "plus", MATHS, "1", { tier: ["extended"] });
    expect(extended1.missing).toEqual([]);
    expect(extended1.papers?.map(({ paper, variant }) => `${paper} ${variant}`)).toEqual(["p2 v2", "p4 v2"]);
    const extended2 = details("igcse", "plus", MATHS, "2", { tier: ["extended"] });
    expect(extended2.papers?.map(({ paper, variant }) => `${paper} ${variant}`)).toEqual(["p2 v1", "p4 v1"]);
    const core4 = details("igcse", "plus", MATHS, "4", { tier: ["core"] });
    expect(core4.papers?.map(({ paper, variant }) => `${paper} ${variant}`)).toEqual(["p1 v3", "p3 v3"]);
    // Every included past paper product is the latest 3 years, one line per paper sat; no question is about years.
    const papers = extended1.products.filter((set) => set.slot === "compiled-past-papers" || set.slot === "topical-papers").flatMap((set) => set.lines);
    expect(papers).toHaveLength(4);
    for (const id of papers) expect(latestThree(id), id).toBe(true);
    expect(papers.filter((id) => id.includes("-p2-")).length).toBe(2);
    expect(papers.filter((id) => id.includes("-p4-")).length).toBe(2);
    expect(extended1.questions.map((question) => question.id)).toEqual(["tier"]);
  });

  it("asks only what the zone can't decide, and sets up nothing until it is answered", () => {
    // No zone yet: the zone is missing, and the subject's tier is asked.
    expect(details("igcse", "pro", MATHS, null).missing).toEqual(["zone", "tier"]);
    const open = details("igcse", "pro", MATHS, "1");
    expect(open.questions.map((question) => [question.id, question.options.map((option) => option.id)])).toEqual([["tier", ["core", "extended"]]]);
    expect(open.missing).toEqual(["tier"]);
    expect(open.papers).toBeNull();
    expect(open.predicted).toBeNull();
    expect(open.products).toEqual([]);
    // The quote waits for it, and says so.
    const { quote, offer } = quoteFor("pro", { subject: MATHS, included: null, added: [], zone: "1" });
    expect(offer.detailsMissing).toBe(true);
    expect(quote.problems).toContain("details-required");
    expect(quote.lines.filter((line) => line.included)).toEqual([]);
    expect(quoteProblemText("details-required", studentPlan("pro"))).toBe("Choose your zone and answer the questions for this subject on the Subjects step.");
  });

  it("asks which variant where the zone lists a paper in more than one, never picking one", () => {
    // Biology 9700 Paper 3 in Zone 2 (sample: two variants), ICT 0417 Paper 2 in every zone.
    const biology = details("as-level", "pro", "biology-9700", "2");
    expect(biology.questions.map((question) => [question.id, question.options.map((option) => option.id)])).toEqual([["v-p3", ["v1", "v2"]]]);
    expect(biology.papers).toBeNull();
    expect(biology.products).toEqual([]);
    const answered = details("as-level", "pro", "biology-9700", "2", { "v-p3": ["v2"] });
    expect(answered.missing).toEqual([]);
    expect(answered.papers?.find((paper) => paper.paper === "p3")?.variant).toBe("v2");
    expect(details("igcse", "go", "information-and-communication-technology-0417", "1").missing).toEqual(["v-p2"]);
  });

  it("asks for papers and variant, saying why, where the zone doesn't list the subject or no mapping is held", () => {
    const notInZone = details("o-level", "plus", "accounting-7707", "1");
    expect(notInZone.notes).toEqual(["Zone 1 doesn’t list this subject in the timetable we hold, so choose its papers and variant."]);
    expect(notInZone.questions.map((question) => question.id)).toEqual(["papers", "variant"]);
    expect(notInZone.products).toEqual([]);
    // The same subject in Zone 3 needs nothing more.
    expect(details("o-level", "plus", "accounting-7707", "3").missing).toEqual([]);
    const unmapped = details("as-level", "plus", "mathematics-9709", "1");
    expect(unmapped.notes).toEqual(["We don’t hold zone details for this subject yet, so choose its papers and variant."]);
    expect(unmapped.missing).toEqual(["papers", "variant"]);
    const chosen = details("as-level", "plus", "mathematics-9709", "1", { papers: ["p1", "p3"], variant: ["v2"] });
    expect(chosen.missing).toEqual([]);
    expect(chosen.papers?.map(({ paper, variant }) => `${paper} ${variant}`)).toEqual(["p1 v2", "p3 v2"]);
  });

  it("sets up no Predicted Papers variant with any plan, and asks no Predicted Papers question (owner, 17 Dec 2026)", () => {
    for (const plan of ["go", "plus", "pro", "ultra"] as const) {
      expect(details("igcse", plan, MATHS, "1", { tier: ["extended"] }).predicted, plan).toBeNull();
    }
    // Both AS & A Level: no question about which level's Predicted Papers, as the plan includes none.
    expect(details("as-and-a-level", "pro", "accounting-9706", "1").missing).toEqual([]);
  });

  it("names an included product it can't set up, and never swaps in another option or charges it", () => {
    // Physics 0625's Compiled Past Papers have no confirmed price.
    const physics = details("igcse", "ultra", "physics-0625", "2", { tier: ["core"], practical: ["practical"] });
    expect(physics.papers?.map((paper) => paper.paper)).toEqual(["p1", "p3", "p5"]);
    expect(physics.predicted).toBeNull();
    expect(physics.unresolved).toEqual([
      { slot: "compiled-past-papers", title: "Compiled Past Papers", reason: "Its price isn’t confirmed yet." },
    ]);
    expect(physics.products.some((set) => set.slot === "compiled-past-papers")).toBe(false);
    const { quote } = quoteFor("ultra", { subject: "physics-0625", included: null, added: [], zone: "2", answers: { tier: ["core"], practical: ["practical"] } });
    expect(quote.problems).toEqual([]);
    expect(quote.total?.amount).toBe(199);
  });

  it("sets up again when the zone, the plan or an answer changes", () => {
    const included = (plan: StudentPlanId, zone: string, tier: string) =>
      quoteFor(plan, { subject: MATHS, included: null, added: [], zone, answers: { tier: [tier] } })
        .quote.lines.filter((line) => line.included)
        .map((line) => line.id);
    expect(included("plus", "1", "extended")).not.toEqual(included("plus", "2", "extended"));
    expect(included("plus", "1", "extended")).not.toEqual(included("plus", "1", "core"));
    // Plus and Pro both include Topical Solved Past Papers: 3 years on Plus, 5 on Pro; Practice/Mock Papers start at Pro (owner, 17 Dec 2026).
    expect(included("plus", "1", "extended").filter((id) => id.includes("solved-papers~0580-sol-topical-y3"))).toHaveLength(2);
    expect(included("pro", "1", "extended").filter((id) => id.includes("solved-papers~0580-sol-topical-y5"))).toHaveLength(2);
    expect(included("pro", "1", "extended").filter((id) => id.includes("topical-papers~0580-top-y5"))).toHaveLength(2);
    expect(included("plus", "1", "extended")).not.toContain("includes-caie-igcse-mathematics-0580-practice-papers");
    expect(included("pro", "1", "extended")).toContain("includes-caie-igcse-mathematics-0580-practice-papers");
    expect(included("ultra", "1", "extended")).toContain("includes-caie-igcse-mathematics-0580-practice-papers");
    // Yearly Solved Past Papers are Ultra's only.
    expect(included("pro", "1", "extended").some((id) => id.includes("sol-yearly"))).toBe(false);
    expect(included("ultra", "1", "extended").filter((id) => id.includes("sol-yearly-y3"))).toHaveLength(2);
  });
});

describe("billing: included at no charge, add-ons at their own prices", () => {
  const PLUS: AddonSelection = { subject: MATHS, included: null, added: [], zone: "1", answers: { tier: ["extended"] } };
  const COMPILED = "caie-igcse-mathematics-0580-compiled-past-papers";

  it("never charges what's included, sells 5 and 10 years as additional coverage, and updates the total at once", () => {
    const base = quoteFor("plus", PLUS);
    expect(base.quote.problems).toEqual([]);
    // Quote amounts are dollars (the checkout's snapshot keeps cents).
    expect(base.quote.total?.amount).toBe(99);
    // Included: the 3-year Paper 2 Variant 2 compiled papers. Asking to buy them again charges nothing.
    const again = quoteFor("plus", { ...PLUS, products: [`${COMPILED}~0580-yr-y3-p2-v2`] });
    expect(again.quote.total?.amount).toBe(99);
    expect(again.quote.alreadyIncluded.map((line) => line.id)).toEqual([`${COMPILED}~0580-yr-y3-p2-v2`]);
    // 5 and 10 years of the same paper: more than the plan gives, at the option's full price.
    const setup = planSetup(base.quote, base.offer.lines);
    const line = (id: string) => quoteFor("plus", { ...PLUS, products: [id] }).offer.lines.find((entry) => entry.id === id)!;
    expect(planCoverKind(studentPlan("plus"), line(`${COMPILED}~0580-yr-y5-p2-v2`), setup)).toBe("coverage");
    expect(planCoverKind(studentPlan("plus"), line(`${COMPILED}~0580-yr-y10-p2-v2`), setup)).toBe("coverage");
    expect(planCoverKind(studentPlan("plus"), line(`${COMPILED}~0580-yr-y3-p2-v2`), setup)).toBe("included");
    const five = quoteFor("plus", { ...PLUS, products: [`${COMPILED}~0580-yr-y5-p2-v2`] });
    const fivePrice = five.offer.lines.find((line) => line.id === `${COMPILED}~0580-yr-y5-p2-v2`)!.price.amount!;
    expect(five.quote.total?.amount).toBe(99 + fivePrice);
    const both = quoteFor("plus", { ...PLUS, products: [`${COMPILED}~0580-yr-y5-p2-v2`, `${COMPILED}~0580-yr-y10-p2-v2`] });
    expect(both.quote.total!.amount!).toBeGreaterThan(five.quote.total!.amount!);
  });

  it("never charges a Predicted Papers variant with a plan, and refuses one at checkout (owner, 17 Dec 2026)", () => {
    const variant = "caie-igcse-mathematics-0580-predicted-papers~0580-pred-2027-may-jun-v3-pkg-basic";
    const { quote } = quoteFor("plus", { ...PLUS, added: [variant] });
    expect(quote.lines.some((line) => line.kind === "variant" || line.kind === "included-variant")).toBe(false);
    expect(quote.total?.amount).toBe(99);
    const result = planCheckoutFromParams(params({ board: "caie", level: "igcse", plan: "plus", subject: MATHS, zone: "1", answers: "tier:extended", variants: variant }), planAddonOffer);
    expect(result).toMatchObject({ ok: false, reason: "Predicted Papers aren’t part of any Student Plan, so they can’t be added here. Review your add-ons." });
  });

  it("checks out with no add-ons, from the subject, zone and answers alone, and keeps what's included out of the link", () => {
    const link = { board: "caie", level: "igcse", plan: "plus", subject: MATHS, zone: "1", answers: "tier:extended" };
    const result = planCheckoutFromParams(params(link), planAddonOffer);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.snapshot.total).toBe(9900);
    expect(result.snapshot.lines.filter((line) => line.included).length).toBeGreaterThan(0);
    expect(result.snapshot.lines.filter((line) => !line.included).map((line) => line.kind)).toEqual(["plan"]);
    const href = planCheckoutHref({ board: "caie", level: "igcse", plan: "plus", selection: result.selection });
    const written = new URLSearchParams(href.split("?")[1]);
    expect(written.get("zone")).toBe("1");
    expect(written.get("answers")).toBe("tier:extended");
    expect(written.has("includes")).toBe(false);
    expect(written.get("variants")).toBeNull();
  });

  it("refuses a checkout link without the zone or an answer, and ignores included products written into an old link", () => {
    const refused = (values: Record<string, string>) => {
      const result = planCheckoutFromParams(params({ board: "caie", level: "igcse", plan: "plus", subject: MATHS, ...values }), planAddonOffer);
      return result.ok ? null : result.reason;
    };
    expect(refused({ answers: "tier:extended" })).toBe("Choose your zone and answer the questions for this subject on the Subjects step.");
    expect(refused({ zone: "1" })).toBe("Choose your zone and answer the questions for this subject on the Subjects step.");
    expect(refused({ zone: "9", answers: "tier:extended" })).toBe("Choose your zone and answer the questions for this subject on the Subjects step.");
    // An old link's included products and "+included" variant set up nothing.
    expect(
      refused({ variants: "+caie-igcse-mathematics-0580-predicted-papers~0580-pred-2027-may-jun-v1-pkg-basic", includes: `${COMPILED}~0580-yr-y5-p1-v1` }),
    ).toBe("Choose your zone and answer the questions for this subject on the Subjects step.");
  });
});

describe("the link: one zone, each subject's answers, never what's included", () => {
  it("reads and writes answers, dropping anything malformed", () => {
    expect(answersFromParam("tier:extended,v-p3:v2")).toEqual({ tier: ["extended"], "v-p3": ["v2"] });
    expect(answersFromParam("papers:p1.p3,variant:v2")).toEqual({ papers: ["p1", "p3"], variant: ["v2"] });
    expect(answersFromParam("TIER:x,<b>:y,tier")).toEqual({});
    expect(answersToParam({ papers: ["p1", "p3"], variant: ["v2"] })).toBe("papers:p1.p3,variant:v2");
    const query = new URLSearchParams("zone=3&subject=mathematics-0580&answers=tier:core&subject2=accounting-0452");
    const read = subjectSelectionsFromParams(query).selections;
    expect(read.map((entry) => [entry.subject, entry.zone, entry.answers])).toEqual([
      ["mathematics-0580", "3", { tier: ["core"] }],
      ["accounting-0452", "3", undefined],
    ]);
    const written = subjectSelectionsToParams(read);
    expect(written.answers).toBe("tier:core");
    expect(written.includes).toBeNull();
  });
});

describe("one row per included product", () => {
  it("joins an included product's papers in the plans page and the checkout summary", () => {
    const { quote } = quoteFor("plus", { subject: MATHS, included: null, added: [], zone: "1", answers: { tier: ["extended"] } });
    const rows = mergeIncludedLines(quote.lines.filter((line) => line.included));
    expect(rows.find((line) => line.label.endsWith("Compiled Past Papers"))?.detail).toBe("Latest 3 years · Paper 2, Paper 4 · Variant 2");
    expect(rows.find((line) => line.label.endsWith("Topical Past Papers"))?.detail).toBe("Latest 3 years · Paper 2, Paper 4 · Variant 2");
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

describe("plans page: the zone on the Subjects step, and what each plan includes read-only", () => {
  it("asks for the zone once and only the essential questions, and won't continue until they're given", async () => {
    renderPage("board=caie&level=igcse&plan=plus&step=subjects&subject=mathematics-0580&subject2=accounting-0452");
    expect(await screen.findByRole("heading", { name: "Your administrative zone" })).toBeInTheDocument();
    expect(screen.getByText("Sample zones")).toBeInTheDocument();
    // Mathematics asks its tier; Accounting asks nothing.
    expect(await screen.findAllByRole("group", { name: /Which tier do you sit\?/ })).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Continue to add-ons" }));
    expect(screen.getByText("Choose your zone to continue.")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Your administrative zone" })).toHaveFocus();
    expect(nav.replace.mock.calls.some(([url]) => String(url).includes("step=add-ons"))).toBe(false);

    chooseOption(screen.getByRole("combobox", { name: "Your administrative zone" }), "Zone 1");
    expect(lastQuery().get("zone")).toBe("1");
  });

  it("shows what each subject's plan is set up for, then lists it read-only in the add-ons step with no set-up controls", async () => {
    const query = "board=caie&level=igcse&plan=plus&zone=1&subject=mathematics-0580&answers=tier:extended&subject2=accounting-0452";
    const { unmount } = renderPage(`${query}&step=subjects`);
    expect(await screen.findByText("Included products set up for Paper 2 and Paper 4, Variant 2")).toBeInTheDocument();
    expect(screen.getByText("Included products set up for Paper 1 and Paper 2, Variant 1")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Continue to add-ons" }));
    expect(lastQuery().get("step")).toBe("add-ons");
    unmount();

    renderPage(`${query}&step=add-ons`);
    const included = await screen.findByRole("list", { name: "Included with Plus" });
    const card = included.closest("section")!;
    expect(within(card).getByRole("heading", { name: "Plus includes for Mathematics 0580" })).toBeInTheDocument();
    expect(within(card).getByText("No extra charge")).toBeInTheDocument();
    const items = within(included).getAllByRole("listitem");
    expect(items.map((item) => item.querySelector(".spcw-incl-item__name")?.textContent)).toEqual([
      "Compiled Past Papers",
      "Topical Past Papers",
      "Topical Solved Past Papers",
      "Premium Notes/Books",
    ]);
    expect(within(items[0]!).getByText("Latest 3 years")).toBeInTheDocument();
    expect(within(items[0]!).getByText("Paper 2, Paper 4")).toBeInTheDocument();
    // Read-only: nothing to choose, set up or add in it.
    expect(within(card).queryAllByRole("button")).toEqual([]);
    expect(within(card).queryAllByRole("radio")).toEqual([]);
    expect(within(card).queryAllByRole("combobox")).toEqual([]);
    expect(card.textContent).not.toMatch(/Set up|Needs options|Select options/);
    // Optional add-ons follow: the shop's products, never Predicted Papers variants (owner, 17 Dec 2026).
    const optional = screen.getByRole("heading", { name: "Optional add-ons" }).closest("section")!;
    expect(within(optional).queryByRole("button", { name: /Predicted Paper/ })).toBeNull();
    expect(within(optional).getByRole("button", { name: /Compiled Past Papers/ })).toBeInTheDocument();
    // Ready for checkout with no add-ons.
    expect(screen.getByRole("button", { name: "Continue to review" })).not.toHaveAttribute("aria-disabled");
  });
});
