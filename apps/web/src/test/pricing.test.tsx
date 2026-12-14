import PricingPage, { metadata } from "@/app/pricing/page";
import { AppProviders } from "@/components/providers";
import { PRICING_AVAILABILITY, PRICING_PAYMENT } from "@/data/pricing";
import {
  NO_ADDONS,
  PLAN_ACCESS_UNTIL,
  PLAN_FAQS,
  planLevels,
  planQuote,
  predictedVariants,
  selectionFromParam,
  selectionToParam,
  STUDENT_PLAN_TIERS,
  studentPlan,
  type PredictedVariant,
  type StudentPlanTier,
} from "@/data/student-plans";
import { getQualifications } from "@/data/curriculum";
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
/** The retired three plans and their prices (owner brief, 14 Dec 2026: never reused). */
const OLD_PLANS = /\b(Basic|Premium)\b|\$(199|259|299)\b/;

/** Test-only variants in US dollars, so the arithmetic can be checked; no approved variants exist. */
const usd = (amount: number) => ({ amount, currency: "USD" });
const VARIANTS: readonly PredictedVariant[] = [
  { id: "v1", label: "Variant 1", price: usd(25) },
  { id: "v2", label: "Variant 2", price: usd(25) },
  { id: "v3", label: "Variant 3", price: usd(30) },
];
/** Go, Plus and Pro have no confirmed price; a priced copy checks their sum. */
const priced = (tier: StudentPlanTier, amount: number): StudentPlanTier => ({ ...tier, price: usd(amount) });
/** The four plan cards (the page has other cards). */
const planCards = () => [...document.querySelectorAll<HTMLElement>(".pcfg__card")];

function renderPage(search = "", board: string | null = "caie") {
  nav.search = new URLSearchParams(search);
  if (board) window.localStorage.setItem("pc_selected_board", board);
  return render(
    <AppProviders>
      <PricingPage />
    </AppProviders>,
  );
}

describe("level-based Student Plans (owner brief, 14 Dec 2026)", () => {
  it("has Go, Plus, Pro and Ultra in order; Ultra is $399 and no other price is invented", () => {
    expect(STUDENT_PLAN_TIERS.map((tier) => tier.name)).toEqual(["Go", "Plus", "Pro", "Ultra"]);
    expect(studentPlan("ultra").price).toEqual({ amount: 399, currency: "USD" });
    for (const id of ["go", "plus", "pro"] as const) expect(studentPlan(id).price).toEqual({ amount: null, currency: null });
    // No old feature matrix mapped onto the new plans, and no access date assumed.
    for (const tier of STUDENT_PLAN_TIERS) expect(tier.includes).toBeNull();
    expect(PLAN_ACCESS_UNTIL).toBeNull();
    expect(STUDENT_PLAN_TIERS.map((tier) => tier.predicted)).toEqual(["add-on", "add-on", "add-on", "includes-one"]);
    // Comments may name the retired plans; code and copy never do.
    const code = (path: string) => read(path).replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "");
    for (const path of ["data/student-plans.ts", "data/pricing.ts", "components/pricing/plan-configurator.tsx", "components/pricing/pricing-faq.tsx", "app/pricing/page.tsx"]) {
      expect(code(path), path).not.toMatch(OLD_PLANS);
    }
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
  it("charges Ultra $399 plus additional variants only: the included variant is never charged", () => {
    const ultra = studentPlan("ultra");
    const quote = planQuote(ultra, { included: "v1", added: ["v2", "v3"] }, VARIANTS);
    expect(quote.total).toEqual(usd(454));
    expect(quote.addonTotal).toEqual(usd(55));
    expect(quote.variantCount).toBe(3);
    expect(quote.lines.map((line) => [line.label, line.included ?? false, line.price])).toEqual([
      ["Ultra plan", false, usd(399)],
      ["Predicted Papers: Variant 1", true, null],
      ["Predicted Papers: Variant 2", false, usd(25)],
      ["Predicted Papers: Variant 3", false, usd(30)],
    ]);
    // Ultra alone, with its one included variant, is $399.
    expect(planQuote(ultra, { included: "v2", added: [] }, VARIANTS).total).toEqual(usd(399));
  });

  it("never selects or charges a variant twice", () => {
    const quote = planQuote(studentPlan("ultra"), { included: "v1", added: ["v1", "v2", "v2", "nope"] }, VARIANTS);
    expect(quote.selection).toEqual({ included: "v1", added: ["v2"] });
    expect(quote.total).toEqual(usd(424));
  });

  it("asks Ultra for its included variant before giving a total, when variants are offered", () => {
    const quote = planQuote(studentPlan("ultra"), { included: null, added: ["v2"] }, VARIANTS);
    expect(quote.total).toBeNull();
    expect(quote.problems).toEqual(["variant-required"]);
    // With no variants offered (a normal build today), Ultra's total is its price.
    expect(planQuote(studentPlan("ultra"), NO_ADDONS, []).total).toEqual(usd(399));
  });

  it("adds every chosen variant to Go, Plus and Pro, which include none", () => {
    for (const id of ["go", "plus", "pro"] as const) {
      const tier = priced(studentPlan(id), 100);
      expect(planQuote(tier, NO_ADDONS, VARIANTS).total, id).toEqual(usd(100));
      const quote = planQuote(tier, { included: "v1", added: ["v3"] }, VARIANTS);
      // An "included" variant on an add-on plan is a paid one.
      expect(quote.selection).toEqual({ included: null, added: ["v1", "v3"] });
      expect(quote.total, id).toEqual(usd(155));
      expect(quote.lines.some((line) => line.included)).toBe(false);
    }
  });

  it("shows no total while a price is missing or the currencies differ, never a misleading figure", () => {
    const go = planQuote(studentPlan("go"), { included: null, added: ["v1"] }, VARIANTS);
    expect(go.total).toBeNull();
    expect(go.problems).toContain("plan-price-missing");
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
    expect(planQuote(priced(studentPlan("go"), 0), { included: null, added: ["a", "b"] }, cents).total).toEqual(usd(0.3));
  });

  it("keeps the choice in the URL: Ultra's included variant first, marked +", () => {
    const selection = { included: "v2", added: ["v1", "v3"] };
    expect(selectionToParam(selection)).toBe("+v2,v1,v3");
    expect(selectionFromParam("+v2,v1,v3")).toEqual(selection);
    expect(selectionToParam(NO_ADDONS)).toBeNull();
    expect(selectionFromParam(null)).toEqual(NO_ADDONS);
  });
});

describe("plans page", () => {
  it("asks for the exam board first, and shows no plans without one", () => {
    renderPage("", null);
    expect(screen.getByRole("heading", { level: 2, name: /Choose your exam board/ })).toBeInTheDocument();
    expect(screen.queryByRole("radiogroup", { name: "Level" })).toBeNull();
    expect(planCards()).toHaveLength(0);
  });

  it("asks for the level before showing any plan, and keeps the choice in the URL", () => {
    renderPage();
    const levels = screen.getByRole("radiogroup", { name: "Level" });
    expect(within(levels).getAllByRole("radio").map((radio) => radio.textContent)).toEqual(["O Level", "IGCSE", "AS Level", "A Level", "Both AS & A Level"]);
    expect(planCards()).toHaveLength(0);
    expect(screen.getByText(/Choose your level to see its plans/)).toBeInTheDocument();
    fireEvent.click(within(levels).getByRole("radio", { name: "IGCSE" }));
    expect(nav.replace).toHaveBeenCalledWith("/pricing?level=igcse", { scroll: false });
  });

  it("shows the four plans for the chosen level only, with Ultra at $399 and no invented prices or features", () => {
    const { container } = renderPage("level=igcse");
    expect(screen.getByRole("heading", { level: 2, name: /IGCSE plans$/ })).toBeInTheDocument();
    const cards = planCards();
    expect(cards.map((card) => within(card).getByRole("heading", { level: 3 }).textContent)).toEqual(["Go", "Plus", "Pro", "Ultra"]);
    for (const card of cards) expect(card.querySelector(".prc-card__eyebrow")).toHaveTextContent("IGCSE");
    for (const card of cards.slice(0, 3)) {
      expect(card).toHaveTextContent("Price not set");
      expect(card).toHaveTextContent("Predicted Papers as an optional add-on");
    }
    expect(cards[3]).toHaveTextContent("$399");
    expect(cards[3]).toHaveTextContent("Includes Predicted Papers in one variant you choose");
    for (const card of cards) expect(card).toHaveTextContent(/includes is not confirmed yet/);
    expect(container.textContent).not.toMatch(OLD_PLANS);
    expect(container.textContent).not.toMatch(/30 June 2027/);
    fireEvent.click(within(cards[3]!).getByRole("button", { name: "Choose Ultra" }));
    expect(nav.replace).toHaveBeenCalledWith("/pricing?level=igcse&plan=ultra", { scroll: false });
  });

  it("clears the plan and add-ons when the level changes", () => {
    renderPage("level=igcse&plan=ultra&variants=%2Bv1");
    fireEvent.click(screen.getByRole("radio", { name: "O Level" }));
    expect(nav.replace).toHaveBeenCalledWith("/pricing?level=o-level", { scroll: false });
  });

  it("summarises Ultra at $399 and says plainly that no variant can be chosen yet and nothing is on sale", () => {
    const { container } = renderPage("level=as-and-a-level&plan=ultra");
    const predicted = screen.getByRole("region", { name: "Predicted Papers" });
    expect(predicted).toHaveTextContent("The Predicted Papers variants and their add-on prices are not confirmed yet");
    const summary = screen.getByRole("region", { name: "Purchase summary" });
    expect(summary).toHaveTextContent("Ultra · CAIE Both AS & A Level");
    expect(summary.querySelector(".pcfg__total")).toHaveTextContent("$399");
    expect(within(summary).getByRole("button", { name: "Not on sale yet" })).toBeDisabled();
    expect(summary).toHaveTextContent(PRICING_AVAILABILITY);
    expect(container.textContent).toContain(PRICING_PAYMENT);
  });

  it("gives no total for a plan whose price is not set", () => {
    renderPage("level=o-level&plan=go");
    const summary = screen.getByRole("region", { name: "Purchase summary" });
    expect(summary.querySelector(".pcfg__total")).toHaveTextContent("Not available");
    expect(summary).toHaveTextContent("The Go price is not set yet, so there is no total.");
  });

  it("lets Ultra include one variant and add others, updating the count and total (synthetic variants, PC_FIXTURES=1)", () => {
    vi.stubEnv("PC_FIXTURES", "1");
    {
      renderPage("level=igcse&plan=ultra&variants=%2Bv1,v3");
      const predicted = screen.getByRole("region", { name: "Predicted Papers" });
      const included = within(predicted).getByRole("group", { name: "Included variant · choose one" });
      expect(within(included).getByRole("radio", { name: /Variant 1/ })).toBeChecked();
      const extra = within(predicted).getByRole("group", { name: "Additional variants · optional" });
      // The included variant can't be added again.
      expect(within(extra).getByRole("checkbox", { name: /Variant 1/ })).toBeDisabled();
      expect(within(extra).getByRole("checkbox", { name: /Variant 3/ })).toBeChecked();
      expect(within(predicted).getByRole("status")).toHaveTextContent("2 variants chosen");
      // Test-currency samples are never added into the dollar price.
      const summary = screen.getByRole("region", { name: "Purchase summary" });
      expect(summary.querySelector(".pcfg__total")).toHaveTextContent("Not available");
      expect(summary).toHaveTextContent("Sample");
      act(() => {
        fireEvent.click(within(extra).getByRole("checkbox", { name: /Variant 2/ }));
      });
      expect(nav.replace).toHaveBeenLastCalledWith("/pricing?level=igcse&plan=ultra&variants=%2Bv1%2Cv3%2Cv2", { scroll: false });
    }
  });

  it("answers only from decisions, with honest wording and metadata", () => {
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

  it("keeps colours in theme tokens: no colour values in the route stylesheet", () => {
    const css = read("app/pricing/pricing.css");
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|oklch\(/i);
    expect(css).toMatch(/prefers-reduced-motion: reduce/);
  });
});
