import PricingPage, { metadata } from "@/app/pricing/page";
import { AppProviders } from "@/components/providers";
import { PRICING_AVAILABILITY, PRICING_PAYMENT } from "@/data/pricing";
import {
  addonsFor,
  AI_ADDONS,
  creditPacks,
  NO_ADDONS,
  PLAN_ACCESS_UNTIL,
  PLAN_FAQS,
  PLAN_ICON_TONE,
  PLAN_NOTES,
  planLevels,
  planQuote,
  predictedVariants,
  selectionFromParam,
  selectionToParam,
  STUDENT_PLAN_IDS,
  STUDENT_PLAN_TIERS,
  studentPlan,
  type PredictedVariant,
  type StudentPlanTier,
} from "@/data/student-plans";
import { getQualifications } from "@/data/curriculum";
import { PLAN_ICON_STROKE, VISIBLE_BENEFITS } from "@/components/pricing/plan-cards";
import { PLAN_HERO_ID, PlanTitleWords } from "@/components/pricing/plan-configurator";
import { COMPARE_HEADING_ID, COMPARE_ID, COMPARED_NAMES, planComparison, type ComparisonInputs, type PlanComparison } from "@/data/plan-comparison";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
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
  // Tests run with fixtures on (vitest.config.ts); these check a normal build unless a test says otherwise.
  vi.stubEnv("PC_FIXTURES", "0");
  return () => vi.unstubAllEnvs();
});

const SRC = resolve(import.meta.dirname, "..");
const read = (path: string) => readFileSync(resolve(SRC, path), "utf8");

/** One-time plans (owner, 12 Dec 2026, kept 14 Dec 2026): no recurring wording except "no automatic renewal". */
const RECURRING = /\/\s*(mo|month|yr|year)\b|\bper (month|year)\b|\b(monthly|annual(ly)?)\b|\bbilled\b|\b(a|every) (month|year)\b|(?<!(never|not) )renews?\b|(?<!no )automatic renewal|auto-?renew|subscri(be|ption)|cancel/i;
const TRIAL = /\btrial\b/i;
const CLAIMS = /most popular|best ?seller|recommended|save \d|\d+%|\bdiscount/i;
/** The retired plans and prices: Basic and Premium, their $259 and $299, and Ultra's earlier $399 (owner's pricing reference, 14 Dec 2026). */
const OLD_PLANS = /\b(Basic|Premium)\b|\$(259|299|399)\b/;

/** Test-only variants in US dollars, so the arithmetic can be checked; no approved variants exist. */
const usd = (amount: number) => ({ amount, currency: "USD" });
const VARIANTS: readonly PredictedVariant[] = [
  { id: "v1", label: "Variant 1", price: usd(25) },
  { id: "v2", label: "Variant 2", price: usd(25) },
  { id: "v3", label: "Variant 3", price: usd(30) },
];
/** A copy of a plan at another price, to check the arithmetic and a missing price. */
const priced = (tier: StudentPlanTier, amount: number | null): StudentPlanTier => ({ ...tier, price: amount === null ? { amount: null, currency: null } : usd(amount) });
/** The four plan cards (the AI add-ons tab has its own cards). */
const planCards = () => [...document.querySelectorAll<HTMLElement>(".spc-card[data-plan]")];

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
  it("has Go free, Plus $99, Pro $149 and Ultra $199, with the reference's Predicted Papers rules and access date", () => {
    // The plan's name only, never "PapaCambridge Go" (owner, 14 Dec 2026).
    expect(STUDENT_PLAN_TIERS.map((tier) => tier.name)).toEqual(["Go", "Plus", "Pro", "Ultra"]);
    expect(STUDENT_PLAN_TIERS.map((tier) => tier.price)).toEqual([usd(0), usd(99), usd(149), usd(199)]);
    expect(STUDENT_PLAN_TIERS.map((tier) => tier.aiMultiple)).toEqual([1, 2, 5, 10]);
    expect(STUDENT_PLAN_TIERS.map((tier) => tier.predicted)).toEqual(["none", "add-on", "includes-one", "includes-one"]);
    expect(PLAN_ACCESS_UNTIL).toBe("30 June 2027");
    // Comments may name the retired plans; code and copy never do.
    const code = (path: string) => read(path).replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "");
    for (const path of ["data/student-plans.ts", "data/pricing.ts", "components/pricing/plan-configurator.tsx", "components/pricing/plan-cards.tsx", "components/pricing/pricing-faq.tsx", "app/pricing/page.tsx"]) {
      expect(code(path), path).not.toMatch(OLD_PLANS);
    }
  });

  it("builds each plan on the one below it, with the reference's benefits only", () => {
    const [go, plus, pro, ultra] = STUDENT_PLAN_TIERS;
    expect(go!.includes).toEqual(["MCQ Solver", "Mark My Answer", "Flash Cards", "Flash Reveal", "Exam Guide", "Grade Thresholds", "Grading Calculator", "Yearly Past Papers"]);
    for (const [lower, higher] of [[go, plus], [plus, pro], [pro, ultra]] as const) {
      for (const name of lower!.includes) expect(higher!.includes, `${higher!.name} has ${name}`).toContain(name);
    }
    expect(plus!.includes).toEqual(expect.arrayContaining(["Revision Notes", "Crash Courses", "Topical Past Papers", "Topical Solved Papers", "Topical Video Solutions"]));
    expect(plus!.includes).not.toContain("Practice & Mock Papers");
    expect(pro!.includes).toEqual(expect.arrayContaining(["Practice & Mock Papers", "Answer Paper Checking", "Study Assistant", "Evaluate", "AI Instructor 24/7 Calling", "AI Voice Calling", "AI Speak"]));
    expect(pro!.includes).not.toContain("Yearly Solved Past Papers");
    expect(ultra!.includes).toEqual(expect.arrayContaining(["Yearly Solved Past Papers", "Yearly Video Solutions"]));
    expect(STUDENT_PLAN_TIERS.map((tier) => tier.listHeading)).toEqual(["What’s included:", "Everything in Go and:", "Everything in Plus and:", "Everything in Pro and:"]);
  });

  it("offers paper variants as the only add-on, never the AI Pro pass or AI credits, with no price invented", () => {
    expect(AI_ADDONS.map((addon) => addon.title)).toEqual(["AI Pro pass", "AI credits", "Predicted Paper variants"]);
    expect(AI_ADDONS.map((addon) => addon.price)).toEqual([usd(19), null, null]);
    expect(STUDENT_PLAN_IDS).not.toContain("ai-pro-pass");
    // Owner, 15 Dec 2026: step 2 offers paper variants only. Variants go with Plus, Pro and Ultra; Go has none.
    expect(addonsFor(studentPlan("go"))).toEqual([]);
    for (const id of ["plus", "pro", "ultra"] as const) expect(addonsFor(studentPlan(id)).map((addon) => addon.id)).toEqual(["predicted-variants"]);
    expect(AI_ADDONS.filter((addon) => addon.id !== "predicted-variants").every((addon) => addon.plans.length === 0)).toBe(true);
    expect(creditPacks()).toEqual([]);
  });

  it("offers CAIE's five levels in the owner's order, and other boards only their own qualifications", () => {
    expect(planLevels("caie").map((level) => level.name)).toEqual(["O Level", "IGCSE", "AS Level", "A Level", "Both AS & A Level"]);
    for (const board of ["edexcel", "aqa", "ocr", "ib"] as const) {
      expect(planLevels(board).map((level) => level.id)).toEqual(getQualifications(board).map((qualification) => qualification.slug));
    }
  });

  it("offers no predicted-paper variants until their names and prices are approved", () => {
    expect(predictedVariants("caie", "igcse")).toEqual([]);
  });
});

describe("the shared plan price calculation", () => {
  it("charges Pro and Ultra their price plus additional variants only: the included variant is never charged", () => {
    const ultra = studentPlan("ultra");
    const quote = planQuote(ultra, { included: "v1", added: ["v2", "v3"] }, VARIANTS);
    expect(quote.total).toEqual(usd(254));
    expect(quote.addonTotal).toEqual(usd(55));
    expect(quote.variantCount).toBe(3);
    expect(quote.lines.map((line) => [line.label, line.included ?? false, line.price])).toEqual([
      ["Ultra plan", false, usd(199)],
      ["Predicted Papers: Variant 1", true, null],
      ["Predicted Papers: Variant 2", false, usd(25)],
      ["Predicted Papers: Variant 3", false, usd(30)],
    ]);
    expect(planQuote(ultra, { included: "v2", added: [] }, VARIANTS).total).toEqual(usd(199));
    expect(planQuote(studentPlan("pro"), { included: "v2", added: ["v3"] }, VARIANTS).total).toEqual(usd(179));
  });

  it("never selects or charges a variant twice", () => {
    const quote = planQuote(studentPlan("ultra"), { included: "v1", added: ["v1", "v2", "v2", "nope"] }, VARIANTS);
    expect(quote.selection).toMatchObject({ included: "v1", added: ["v2"] });
    expect(quote.total).toEqual(usd(224));
  });

  it("asks Pro and Ultra for their included variant before giving a total, when variants are offered", () => {
    for (const id of ["pro", "ultra"] as const) {
      const quote = planQuote(studentPlan(id), { included: null, added: ["v2"] }, VARIANTS);
      expect(quote.total, id).toBeNull();
      expect(quote.problems).toEqual(["variant-required"]);
    }
    // With no variants offered (a normal build today), the total is the plan price.
    expect(planQuote(studentPlan("ultra"), NO_ADDONS, []).total).toEqual(usd(199));
  });

  it("adds every chosen variant to Plus, which includes none", () => {
    const plus = studentPlan("plus");
    expect(planQuote(plus, NO_ADDONS, VARIANTS).total).toEqual(usd(99));
    const quote = planQuote(plus, { included: "v1", added: ["v3"] }, VARIANTS);
    // An "included" variant on an add-on plan is a paid one.
    expect(quote.selection).toMatchObject({ included: null, added: ["v1", "v3"] });
    expect(quote.total).toEqual(usd(154));
    expect(quote.lines.some((line) => line.included)).toBe(false);
  });

  it("gives Go no Predicted Papers", () => {
    const quote = planQuote(studentPlan("go"), { included: "v1", added: ["v3"] }, VARIANTS);
    expect(quote.selection).toEqual(NO_ADDONS);
    expect(quote.lines).toHaveLength(1);
    expect(quote.total).toEqual(usd(0));
  });

  it("never charges the AI Pro pass or AI credits with any plan, even when asked to (owner, 15 Dec 2026)", () => {
    const packs = [{ id: "c1", label: "Credits A", price: usd(7.5) }];
    for (const tier of STUDENT_PLAN_TIERS) {
      const quote = planQuote(tier, { ...NO_ADDONS, pass: true, credits: "c1" }, [], packs);
      expect(quote.selection.pass, tier.id).toBe(false);
      expect(quote.selection.credits, tier.id).toBeNull();
      expect(quote.lines.map((line) => line.kind)).toEqual(["plan"]);
      expect(quote.total).toEqual(tier.price);
    }
    // Plus with one variant: the plan and the variant only.
    expect(planQuote(studentPlan("plus"), { included: null, added: ["v1"], pass: true, credits: "c1" }, VARIANTS, packs).total).toEqual(usd(124));
  });

  it("shows no total while a price is missing or the currencies differ, never a misleading figure", () => {
    const unset = planQuote(priced(studentPlan("plus"), null), { included: null, added: ["v1"] }, VARIANTS);
    expect(unset.total).toBeNull();
    expect(unset.problems).toContain("plan-price-missing");
    const unpriced = [{ id: "v1", label: "Variant 1", price: { amount: null, currency: null } }];
    expect(planQuote(studentPlan("ultra"), { included: null, added: ["v1"] }, unpriced).problems).toContain("addon-price-missing");
    const test = [
      { id: "v1", label: "Variant 1", price: { amount: 20, currency: "XTS" } },
      { id: "v2", label: "Variant 2", price: { amount: 20, currency: "XTS" } },
    ];
    const mixed = planQuote(studentPlan("ultra"), { included: "v1", added: ["v2"] }, test);
    expect(mixed.total).toBeNull();
    expect(mixed.problems).toEqual(["mixed-currency"]);
  });

  it("adds in whole cents", () => {
    const cents = [
      { id: "a", label: "A", price: usd(0.1) },
      { id: "b", label: "B", price: usd(0.2) },
    ];
    expect(planQuote(priced(studentPlan("plus"), 0), { included: null, added: ["a", "b"] }, cents).total).toEqual(usd(0.3));
  });

  it("keeps the choice in the URL: the included variant first, marked +", () => {
    const selection = { included: "v2", added: ["v1", "v3"] };
    expect(selectionToParam(selection)).toBe("+v2,v1,v3");
    expect(selectionFromParam("+v2,v1,v3")).toEqual(selection);
    expect(selectionToParam(NO_ADDONS)).toBeNull();
    expect(selectionFromParam(null)).toEqual(NO_ADDONS);
  });
});

describe("plans page: step 1, Student Plan", () => {
  it("asks for the exam board first, and shows no plans without one", () => {
    renderPage("", null);
    expect(screen.getByRole("heading", { level: 2, name: /Choose your exam board/ })).toBeInTheDocument();
    expect(screen.queryByRole("radiogroup", { name: "Level" })).toBeNull();
    expect(planCards()).toHaveLength(0);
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

  it("shows three steps with the first current, and the later ones closed until a plan is chosen", () => {
    renderPage("level=igcse");
    const steps = screen.getByRole("navigation", { name: "Plan steps" });
    expect(within(steps).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["1Student Plan", "2Add-ons", "3Review & checkout"]);
    expect(within(steps).getByText("Student Plan").closest("[aria-current]")).toHaveAttribute("aria-current", "step");
    expect(within(steps).queryAllByRole("button")).toHaveLength(0);
    // No add-ons tab or add-on cards beside the plans (owner brief, 14 Dec 2026). The comparison table below names the pass.
    expect(screen.queryByRole("tab")).toBeNull();
    expect(within(document.querySelector<HTMLElement>(".spcw")!).queryByText("AI Pro pass")).toBeNull();
  });

  it("shows the four plans by name only, with their prices, benefits and buttons", () => {
    const { container } = renderPage("level=igcse");
    const cards = planCards();
    expect(cards.map((card) => within(card).getByRole("heading", { level: 3 }).textContent)).toEqual(["Go", "Plus", "Pro", "Ultra"]);
    expect(container.textContent).not.toMatch(/PapaCambridge (Go|Plus|Pro|Ultra)\b/);
    expect(cards.map((card) => card.querySelector(".spc-card__amount")?.textContent)).toEqual(["$0", "$99", "$149", "$199"]);
    // The labels name the level of AI usage, not the multiple (owner, 15 Dec 2026); the figures stay in the AI usage lines.
    expect(cards.map((card) => card.querySelector(".spc-card__eyebrow")?.textContent)).toEqual(["Free forever", "Limited AI usage", "High AI usage", "Highest AI usage"]);
    expect(planCards().some((card) => /Includes \d+x/.test(card.textContent ?? ""))).toBe(false);
    expect(cards[0]).toHaveTextContent("USD with a free account");
    for (const card of cards.slice(1)) expect(card).toHaveTextContent("USD · one-time");
    expect(cards[1]).toHaveTextContent("Everything in Go and:");
    expect(cards[2]).toHaveTextContent("1 Predicted Paper variant included");
    expect(container.textContent).not.toMatch(OLD_PLANS);
  });

  it("chooses a plan and moves to the add-ons step, for Go too, without starting checkout", () => {
    renderPage("level=igcse");
    const [go, , , ultra] = planCards();
    fireEvent.click(within(ultra!).getByRole("button", { name: "Get started: Ultra" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/pricing?level=igcse&plan=ultra&step=add-ons", { scroll: false });
    fireEvent.click(within(go!).getByRole("button", { name: "Get started: Go" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/pricing?level=igcse&plan=go&step=add-ons", { scroll: false });
  });

  it("lists each card's first benefits, and links See more benefits on every card to the comparison table (owner, 15 Dec 2026)", () => {
    renderPage("level=igcse");
    for (const card of planCards()) {
      const tier = studentPlan(card.dataset.plan as StudentPlanTier["id"]);
      expect(card.querySelectorAll(".spc-card__list > li"), tier.id).toHaveLength(Math.min(tier.features.length, VISIBLE_BENEFITS));
      const link = within(card).getByRole("link", { name: `See more benefits: ${tier.name}` });
      expect(link).toHaveAttribute("href", `#${COMPARE_ID}`);
      expect(link).not.toHaveAttribute("aria-expanded");
    }
    // The rest of a plan's benefits are in the table, not revealed in the card.
    expect(within(planCards()[0]!).queryByText("Yearly Past Papers")).toBeNull();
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
    // A benefit's mark still links to its note.
    expect(within(planCards()[1]!).getAllByRole("link", { name: "Note 1" })[0]).toHaveAttribute("href", "#plan-note-1");
    const css = read("app/pricing/pricing.css");
    expect(css).toContain(".spc-sup { position: relative; top: -2px; margin-left: 2px; font-size: .8em; line-height: 1.4; font-weight: 600; vertical-align: top; }");
    expect(css).toMatch(/\.spc-foot \{[^}]*font-size: calc\(14px \* var\(--plan-type-k\)\); line-height: 19\.6px; font-weight: 480; text-align: center;/);
    expect(css).toMatch(/\.spc-notes \{[^}]*gap: 12px;[^}]*font-size: calc\(14px \* var\(--plan-type-k\)\); line-height: 19\.6px;/);
  });

  it("shows only Ultra's own benefits on its card, with no summary of the lower plans (owner, 15 Dec 2026)", () => {
    renderPage("level=igcse");
    const ultra = planCards()[3]!;
    expect(within(ultra).getByText("Everything in Pro and:")).toBeInTheDocument();
    expect(within(ultra).queryByText(/^Everything in Pro, Plus & Go/)).toBeNull();
    expect(ultra.querySelectorAll(".spc-card__list > li")).toHaveLength(studentPlan("ultra").features.length);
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

  it("offers Go no add-ons: paper variants are the only add-on, and Go has none (owner, 15 Dec 2026)", () => {
    renderPage("level=igcse&plan=go&step=add-ons");
    expect(screen.getByRole("heading", { level: 2, name: "Add-ons for Go" })).toBeInTheDocument();
    expect(screen.getByText("There are no add-ons for Go. Continue to review your plan.")).toBeInTheDocument();
    for (const name of ["AI Pro pass", "AI credits", "Predicted Paper variants"]) expect(screen.queryByRole("region", { name })).toBeNull();
    expect(screen.getByText(/Predicted Papers aren’t part of Go/)).toBeInTheDocument();
    expect(within(preview("Go")).getByText("No add-ons chosen.")).toBeInTheDocument();
    expect(preview("Go").querySelector(".spcw-totals__total")).toHaveTextContent("$0");
  });

  it("shows only the plan, its add-ons and the price beside them, not the plan's included features (owner, 15 Dec 2026)", () => {
    const { unmount } = renderPage("level=igcse&plan=plus&step=add-ons&variants=v1");
    const sum = preview("Plus");
    expect(within(sum).getByText("Your plan")).toBeInTheDocument();
    expect(within(sum).queryByText("Included with your plan")).toBeNull();
    expect(within(sum).queryByRole("button", { name: /included features/ })).toBeNull();
    expect(within(sum).queryByText("MCQ Solver")).toBeNull();
    expect(within(sum).getByText("Your add-ons")).toBeInTheDocument();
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
    expect(sum.querySelector(".spcw-totals__total")).toHaveTextContent("$0");
  });

  it("offers Pro and Ultra only paper variants, and says Pro includes one variant", () => {
    renderPage("level=igcse&plan=pro&step=add-ons&pass=1");
    expect(screen.queryByRole("region", { name: "AI Pro pass" })).toBeNull();
    expect(screen.queryByRole("region", { name: "AI credits" })).toBeNull();
    expect(screen.getByRole("region", { name: "Predicted Paper variants" })).toHaveTextContent("Pro includes 1 variant you choose, at no extra charge");
    const sum = preview("Pro");
    expect(sum.querySelector(".spcw-totals__total")).toHaveTextContent("$149");
    expect(within(sum).queryByText("Unlocked through your add-ons")).toBeNull();
  });

  it("goes back to the plans and on to the review, keeping every choice", () => {
    renderPage("level=igcse&plan=plus&step=add-ons&variants=v1");
    fireEvent.click(screen.getByRole("button", { name: "Continue to review" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/pricing?level=igcse&plan=plus&step=review&variants=v1", { scroll: false });
    fireEvent.click(screen.getByRole("button", { name: "Change plan" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/pricing?level=igcse&plan=plus&variants=v1", { scroll: false });
    const steps = screen.getByRole("navigation", { name: "Plan steps" });
    fireEvent.click(within(steps).getByRole("button", { name: /Review & checkout/ }));
    expect(nav.replace).toHaveBeenLastCalledWith("/pricing?level=igcse&plan=plus&step=review&variants=v1", { scroll: false });
  });

  it("lets Ultra include one variant and add others, with no AI credits on offer, never into a dollar total (PC_FIXTURES=1)", () => {
    vi.stubEnv("PC_FIXTURES", "1");
    {
      renderPage("level=igcse&plan=ultra&step=add-ons&variants=%2Bv1,v3&credits=c1");
      const predicted = screen.getByRole("region", { name: "Predicted Paper variants" });
      const included = within(predicted).getByRole("group", { name: "Included variant · choose one" });
      expect(within(included).getByRole("radio", { name: /Variant 1/ })).toBeChecked();
      const extra = within(predicted).getByRole("group", { name: "Additional variants · optional" });
      expect(within(extra).getByRole("checkbox", { name: /Variant 1/ })).toBeDisabled();
      expect(within(extra).getByRole("checkbox", { name: /Variant 3/ })).toBeChecked();
      expect(within(predicted).getByRole("status")).toHaveTextContent("2 variants chosen · 1 included");
      // Sample credit packs exist in this build, but credits are not an add-on here (owner, 15 Dec 2026).
      expect(screen.queryByRole("group", { name: "AI credits · optional" })).toBeNull();
      const sum = preview("Ultra");
      expect(sum).toHaveTextContent(/Predicted Papers: Variant 1(Sample)?Included/);
      expect(sum).not.toHaveTextContent("AI credits");
      // Test-currency samples are never added into the dollar price.
      expect(sum.querySelector(".spcw-totals__total")).toHaveTextContent("Not available");
      act(() => {
        fireEvent.click(within(extra).getByRole("checkbox", { name: /Variant 2/ }));
      });
      // The first change drops the leftover credits from the URL.
      expect(nav.replace).toHaveBeenLastCalledWith("/pricing?level=igcse&plan=ultra&step=add-ons&variants=%2Bv1%2Cv3%2Cv2", { scroll: false });
    }
  });
});

describe("plans page: step 3, review & checkout", () => {
  it("reviews a paid plan with its board, level, access and add-ons, and starts no checkout", () => {
    // An AI Pro pass left in the URL is never reviewed or charged (owner, 15 Dec 2026).
    const { container } = renderPage("level=as-and-a-level&plan=plus&step=review&pass=1");
    expect(screen.getByRole("heading", { level: 2, name: "Review your order" })).toBeInTheDocument();
    const plan = screen.getByRole("region", { name: "Student Plan" });
    for (const text of ["Plus", "CAIE", "Both AS & A Level", "$99 USD · one-time", "Until 30 June 2027, no automatic renewal"]) expect(plan).toHaveTextContent(text);
    const addons = screen.getByRole("region", { name: "Add-ons" });
    expect(addons).not.toHaveTextContent(/AI Pro pass|AI credits/);
    const pay = screen.getByRole("complementary", { name: "Payment summary" });
    expect(pay.querySelector(".spcw-totals__total")).toHaveTextContent("$99");
    expect(within(pay).getByRole("button", { name: "Proceed to checkout" })).toBeDisabled();
    expect(pay).toHaveTextContent(PRICING_AVAILABILITY);
    expect(container.textContent).toContain(PRICING_PAYMENT);
  });

  it("sends Go with no paid add-ons to the free account sign-up", () => {
    renderPage("level=o-level&plan=go&step=review");
    const pay = screen.getByRole("complementary", { name: "Payment summary" });
    expect(within(pay).getByRole("link", { name: "Create your free account" })).toHaveAttribute("href", "/sign-up?next=%2Flearn");
    expect(screen.getByRole("region", { name: "Student Plan" })).toHaveTextContent("Free with a PapaCambridge account");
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
  /** A normal build: Topical Past Papers has a free part, AI marking isn't offered and no plan includes it. */
  const NORMAL: ComparisonInputs = { freeCategories: ["topical-papers"], aiMarkingOffered: false, aiMarkingPlans: [] };
  const rowsOf = (comparison: PlanComparison) => comparison.categories.flatMap((category) => category.rows);
  const rowNamed = (comparison: PlanComparison, name: string) => rowsOf(comparison).find((row) => row.name === name)!;

  it("compares every benefit the plans include, each once, and adds none", () => {
    expect(new Set(COMPARED_NAMES).size).toBe(COMPARED_NAMES.length);
    expect([...COMPARED_NAMES].sort()).toEqual([...new Set(STUDENT_PLAN_TIERS.flatMap((tier) => tier.includes))].sort());
    expect(planComparison(NORMAL).categories.map((category) => category.title)).toEqual([
      "Past papers & exam practice",
      "Courses & video solutions",
      "Study resources",
      "AI tools",
      "Access & payment",
    ]);
  });

  it("marks a benefit included exactly where the plan includes it, and shows no AI Pro pass or AI credits add-on", () => {
    const comparison = planComparison(NORMAL);
    for (const name of COMPARED_NAMES) {
      for (const tier of STUDENT_PLAN_TIERS) {
        expect(rowNamed(comparison, name).cells[tier.id].kind === "included", `${name} on ${tier.name}`).toBe(tier.includes.includes(name));
      }
    }
    // The plans journey sells paper variants only (owner, 15 Dec 2026): the AI tools Go and Plus lack
    // are not shown as an AI Pro pass add-on, and there is no AI credits row.
    for (const name of AI_ADDONS.find((addon) => addon.id === "ai-pro-pass")!.features.map((feature) => feature.name)) {
      const cells = rowNamed(comparison, name).cells;
      expect([cells.go.kind, cells.plus.kind], name).not.toContain("add-on");
      expect([cells.pro.kind, cells.ultra.kind]).toEqual(["included", "included"]);
    }
    expect(JSON.stringify(comparison)).not.toMatch(/AI Pro pass|AI credits/);
    expect(rowsOf(comparison).some((row) => row.id === "ai-credits")).toBe(false);
    expect(rowNamed(comparison, "Practice & Mock Papers").cells.go).toEqual({ kind: "none" });
  });

  it("shows Go's limited free access only where the catalogue has a free part, never as included", () => {
    expect(rowNamed(planComparison(NORMAL), "Topical Past Papers").cells.go).toEqual({ kind: "free" });
    expect(rowNamed(planComparison({ ...NORMAL, freeCategories: [] }), "Topical Past Papers").cells.go).toEqual({ kind: "none" });
    expect(rowNamed(planComparison(NORMAL), "Topical Solved Papers").cells.go).toEqual({ kind: "none" });
    expect(rowNamed(planComparison(NORMAL), "Yearly Past Papers").cells.go).toEqual({ kind: "included" });
  });

  it("shows Predicted Papers as the plans sell them: one variant in Pro and Ultra, per variant for Plus, bought on its own with Go", () => {
    const cells = rowNamed(planComparison(NORMAL), "Predicted Papers").cells;
    expect(cells.go.kind).toBe("buy");
    expect(cells.go.kind === "buy" && cells.go.href).toMatch(/predicted-papers/);
    expect(cells.plus).toEqual({ kind: "add-on", label: "Per variant" });
    expect(cells.pro).toEqual({ kind: "included", label: "1 variant", more: "More as add-ons" });
    expect(cells.ultra).toEqual(cells.pro);
  });

  it("lists AI marking only where it is offered, and then as part of a bought product, never a plan", () => {
    expect(rowsOf(planComparison(NORMAL)).some((row) => row.name === "AI answer marking")).toBe(false);
    const cells = rowNamed(planComparison({ ...NORMAL, aiMarkingOffered: true }), "AI answer marking").cells;
    expect(Object.values(cells)).toEqual(Array(4).fill({ kind: "product" }));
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
    const mock = within(table).getByText("Practice & Mock Papers").closest("tr")!;
    const cells = within(mock).getAllByRole("cell");
    expect(cells.map((cell) => cell.textContent)).toEqual(["–Not included", "–Not included", "Included", "Included"]);
    expect(within(table).getAllByText("Buy individually")[0]!.closest("a")).toHaveAttribute("href", expect.stringMatching(/predicted-papers/));
    expect(within(table).queryByText("AI answer marking")).toBeNull();
  });

  it("shows AI marking as part of a bought product in the sample build (PC_FIXTURES=1)", () => {
    vi.stubEnv("PC_FIXTURES", "1");
    renderPage("level=igcse");
    const table = screen.getByRole("table", { name: /feature by feature/ });
    const marking = within(table).getByText("AI answer marking").closest("tr")!;
    expect(within(marking).getAllByRole("cell").map((cell) => cell.textContent)).toEqual(Array(4).fill("With a bought product"));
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
    expect(toneOf(cardRow("go", "Flash Cards"))).toBe("spc-ic--paper");
    expect(toneOf(cardRow("go", "Mark My Answer"))).toBe("spc-ic--check");
    expect(toneOf(cardRow("plus", "Crash Courses"))).toBe("spc-ic--media");
    expect(toneOf(cardRow("plus", "Predicted Papers as an add-on"))).toBe("spc-ic--addon");
    expect(toneOf(cardRow("pro", "Study Assistant"))).toBe("spc-ic--ai");
    // Every card mixes kinds; no icon is left uncoloured.
    for (const card of planCards()) {
      const tones = new Set([...card.querySelectorAll(".spc-card__list svg")].map((svg) => [...svg.classList].find((name) => name.startsWith("spc-ic--"))));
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
    expect(toneOf(within(table).getByText("Crash Courses").closest("th, td")!)).toBe("spc-ic--media");
    // Every icon has a kind, and every kind a token in both themes, never a colour value in the route stylesheet.
    expect(Object.keys(PLAN_ICON_TONE).length).toBeGreaterThan(0);
    const tokens = readFileSync(resolve(SRC, "../../../packages/theme/src/tokens.css"), "utf8");
    for (const tone of new Set(Object.values(PLAN_ICON_TONE))) {
      expect(tokens.match(new RegExp(`--plan-ic-${tone}:`, "g")) ?? [], tone).toHaveLength(2);
      expect(read("app/pricing/pricing.css")).toContain(`.spc-ic--${tone} { color: var(--plan-ic-${tone}); }`);
    }
  });

  it("keeps colours in theme tokens: no colour values in the route stylesheet", () => {
    const css = read("app/pricing/pricing.css");
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|oklch\(/i);
    expect(css).toMatch(/prefers-reduced-motion: reduce/);
  });
});
