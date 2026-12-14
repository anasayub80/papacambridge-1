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

  it("keeps the three AI add-ons apart from the plans, with no credit or variant price invented", () => {
    expect(AI_ADDONS.map((addon) => addon.title)).toEqual(["AI Pro pass", "AI credits", "Predicted Paper variants"]);
    expect(AI_ADDONS.map((addon) => addon.price)).toEqual([usd(19), null, null]);
    expect(STUDENT_PLAN_IDS).not.toContain("ai-pro-pass");
    // Offered with: the pass only where AI isn't included; credits with every plan; variants not with Go.
    expect(addonsFor(studentPlan("go")).map((addon) => addon.id)).toEqual(["ai-pro-pass", "ai-credits"]);
    expect(addonsFor(studentPlan("plus")).map((addon) => addon.id)).toEqual(["ai-pro-pass", "ai-credits", "predicted-variants"]);
    for (const id of ["pro", "ultra"] as const) expect(addonsFor(studentPlan(id)).map((addon) => addon.id)).toEqual(["ai-credits", "predicted-variants"]);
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

  it("adds the AI Pro pass ($19) to Go and Plus only, never to Pro or Ultra, which include its features", () => {
    const go = planQuote(studentPlan("go"), { ...NO_ADDONS, pass: true }, []);
    expect(go.lines.map((line) => [line.kind, line.label, line.price])).toEqual([
      ["plan", "Go plan", usd(0)],
      ["pass", "AI Pro pass", usd(19)],
    ]);
    expect(go.total).toEqual(usd(19));
    expect(planQuote(studentPlan("plus"), { included: null, added: ["v1"], pass: true }, VARIANTS).total).toEqual(usd(143));
    for (const id of ["pro", "ultra"] as const) {
      const quote = planQuote(studentPlan(id), { ...NO_ADDONS, pass: true }, []);
      expect(quote.selection.pass, id).toBe(false);
      expect(quote.lines.some((line) => line.kind === "pass")).toBe(false);
    }
  });

  it("adds a chosen AI credit option at its own price, and ignores one that isn't offered", () => {
    const packs = [{ id: "c1", label: "Credits A", price: usd(7.5) }];
    const quote = planQuote(studentPlan("go"), { ...NO_ADDONS, pass: true, credits: "c1" }, [], packs);
    expect(quote.lines.at(-1)).toMatchObject({ kind: "credits", label: "AI credits: Credits A", price: usd(7.5) });
    expect(quote.total).toEqual(usd(26.5));
    expect(planQuote(studentPlan("ultra"), { ...NO_ADDONS, credits: "c9" }, [], packs).selection.credits).toBeNull();
    // An unpriced option is "confirmed at checkout": no total is invented.
    const unpriced = planQuote(studentPlan("plus"), { ...NO_ADDONS, credits: "c1" }, [], [{ id: "c1", label: "Credits A", price: { amount: null, currency: null } }]);
    expect(unpriced.total).toBeNull();
    expect(unpriced.problems).toContain("addon-price-missing");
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

  it("chooses a level by default so the plans always show, and keeps a change in the URL", () => {
    renderPage();
    const levels = screen.getByRole("radiogroup", { name: "Level" });
    expect(within(levels).getAllByRole("radio").map((radio) => radio.textContent)).toEqual(["O Level", "IGCSE", "AS Level", "A Level", "Both AS & A Level"]);
    // The board's first level, with no URL written until the student changes it.
    expect(within(levels).getByRole("radio", { name: "O Level" })).toHaveAttribute("aria-checked", "true");
    expect(planCards()).toHaveLength(4);
    expect(nav.replace).not.toHaveBeenCalled();
    fireEvent.click(within(levels).getByRole("radio", { name: "IGCSE" }));
    expect(nav.replace).toHaveBeenCalledWith("/pricing?level=igcse", { scroll: false });
  });

  it("opens on the level the student last browsed on the board", () => {
    window.localStorage.setItem("pc_recent_qualifications", JSON.stringify({ caie: "igcse" }));
    renderPage();
    expect(screen.getByRole("radio", { name: "IGCSE" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByText("IGCSE plans")).toBeInTheDocument();
    window.localStorage.removeItem("pc_recent_qualifications");
  });

  it("shows three steps with the first current, and the later ones closed until a plan is chosen", () => {
    renderPage("level=igcse");
    const steps = screen.getByRole("navigation", { name: "Plan steps" });
    expect(within(steps).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["1Student Plan", "2Add-ons", "3Review & checkout"]);
    expect(within(steps).getByText("Student Plan").closest("[aria-current]")).toHaveAttribute("aria-current", "step");
    expect(within(steps).queryAllByRole("button")).toHaveLength(0);
    // No add-ons tab or add-on cards beside the plans (owner brief, 14 Dec 2026).
    expect(screen.queryByRole("tab")).toBeNull();
    expect(screen.queryByText("AI Pro pass")).toBeNull();
  });

  it("shows the four plans by name only, with their prices, benefits and buttons", () => {
    const { container } = renderPage("level=igcse");
    const cards = planCards();
    expect(cards.map((card) => within(card).getByRole("heading", { level: 3 }).textContent)).toEqual(["Go", "Plus", "Pro", "Ultra"]);
    expect(container.textContent).not.toMatch(/PapaCambridge (Go|Plus|Pro|Ultra)\b/);
    expect(cards.map((card) => card.querySelector(".spc-card__amount")?.textContent)).toEqual(["$0", "$99", "$149", "$199"]);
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

  it("reveals each card's further benefits on its own, and offers no link where there are none", () => {
    renderPage("level=igcse");
    const [go, plus, , ultra] = planCards();
    const hiddenRow = within(go!).getByText("Yearly Past Papers").closest("li")!;
    expect(hiddenRow).not.toBeVisible();
    const more = within(go!).getByRole("button", { name: "See more benefits: Go" });
    expect(more).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(more);
    expect(hiddenRow).toBeVisible();
    expect(within(go!).getByRole("button", { name: "See fewer benefits: Go" })).toHaveAttribute("aria-expanded", "true");
    expect(within(plus!).getByRole("button", { name: "See more benefits: Plus" })).toHaveAttribute("aria-expanded", "false");
    expect(within(ultra!).queryByRole("button", { name: /benefits/ })).toBeNull();
  });

  it("clears the plan, step and add-ons when the level changes", () => {
    renderPage("level=igcse&plan=ultra&variants=%2Bv1");
    fireEvent.click(screen.getByRole("radio", { name: "O Level" }));
    expect(nav.replace).toHaveBeenCalledWith("/pricing?level=o-level", { scroll: false });
  });
});

describe("plans page: step 2, add-ons beside a live preview", () => {
  const preview = (name: string) => screen.getByRole("complementary", { name: `Your ${name} plan` });

  it("offers Go the AI Pro pass and AI credits, and no Predicted Papers", () => {
    renderPage("level=igcse&plan=go&step=add-ons");
    expect(screen.getByRole("heading", { level: 2, name: "Add-ons for Go" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "AI Pro pass" })).toHaveTextContent("$19 USD · per session");
    expect(screen.getByRole("region", { name: "AI credits" })).toHaveTextContent("Credit amounts and their prices aren’t set yet");
    expect(screen.queryByRole("region", { name: "Predicted Paper variants" })).toBeNull();
    // Nothing is added on its own: Go alone is $0.
    expect(within(preview("Go")).getByText("No add-ons chosen.")).toBeInTheDocument();
    expect(preview("Go").querySelector(".spcw-totals__total")).toHaveTextContent("$0");
  });

  it("adds the AI Pro pass to the preview and total, and takes it off again", () => {
    renderPage("level=igcse&plan=go&step=add-ons");
    fireEvent.click(screen.getByRole("checkbox", { name: "Add the AI Pro pass to Go" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/pricing?level=igcse&plan=go&step=add-ons&pass=1", { scroll: false });
  });

  it("shows the pass's features as unlocked and the $19 in the total once chosen", () => {
    renderPage("level=igcse&plan=go&step=add-ons&pass=1");
    expect(screen.getByRole("checkbox", { name: "Add the AI Pro pass to Go" })).toBeChecked();
    const sum = preview("Go");
    expect(within(sum).getByText("Unlocked through your add-ons")).toBeInTheDocument();
    expect(within(sum).getByText("Study Assistant")).toBeInTheDocument();
    expect(sum.querySelector(".spcw-totals__total")).toHaveTextContent("$19");
    fireEvent.click(screen.getByRole("checkbox", { name: "Add the AI Pro pass to Go" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/pricing?level=igcse&plan=go&step=add-ons", { scroll: false });
  });

  it("never offers the AI Pro pass with Pro or Ultra, and says Pro includes one variant", () => {
    renderPage("level=igcse&plan=pro&step=add-ons&pass=1");
    expect(screen.queryByRole("region", { name: "AI Pro pass" })).toBeNull();
    expect(screen.getByRole("region", { name: "Predicted Paper variants" })).toHaveTextContent("Pro includes 1 variant you choose, at no extra charge");
    const sum = preview("Pro");
    expect(sum.querySelector(".spcw-totals__total")).toHaveTextContent("$149");
    expect(within(sum).queryByText("Unlocked through your add-ons")).toBeNull();
  });

  it("goes back to the plans and on to the review, keeping every choice", () => {
    renderPage("level=igcse&plan=plus&step=add-ons&pass=1");
    fireEvent.click(screen.getByRole("button", { name: "Continue to review" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/pricing?level=igcse&plan=plus&step=review&pass=1", { scroll: false });
    fireEvent.click(screen.getByRole("button", { name: "Change plan" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/pricing?level=igcse&plan=plus&pass=1", { scroll: false });
    const steps = screen.getByRole("navigation", { name: "Plan steps" });
    fireEvent.click(within(steps).getByRole("button", { name: /Review & checkout/ }));
    expect(nav.replace).toHaveBeenLastCalledWith("/pricing?level=igcse&plan=plus&step=review&pass=1", { scroll: false });
  });

  it("lets Ultra include one variant and add others, and adds sample credits, never into a dollar total (PC_FIXTURES=1)", () => {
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
      const credits = screen.getByRole("group", { name: "AI credits · optional" });
      expect(within(credits).getByRole("radio", { name: /Sample credits A/ })).toBeChecked();
      const sum = preview("Ultra");
      expect(sum).toHaveTextContent(/Predicted Papers: Variant 1(Sample)?Included/);
      expect(sum).toHaveTextContent("AI credits: Sample credits A");
      // Test-currency samples are never added into the dollar price.
      expect(sum.querySelector(".spcw-totals__total")).toHaveTextContent("Not available");
      act(() => {
        fireEvent.click(within(extra).getByRole("checkbox", { name: /Variant 2/ }));
      });
      expect(nav.replace).toHaveBeenLastCalledWith("/pricing?level=igcse&plan=ultra&step=add-ons&variants=%2Bv1%2Cv3%2Cv2&credits=c1", { scroll: false });
    }
  });
});

describe("plans page: step 3, review & checkout", () => {
  it("reviews a paid plan with its board, level, access and add-ons, and starts no checkout", () => {
    const { container } = renderPage("level=as-and-a-level&plan=plus&step=review&pass=1");
    expect(screen.getByRole("heading", { level: 2, name: "Review your order" })).toBeInTheDocument();
    const plan = screen.getByRole("region", { name: "Student Plan" });
    for (const text of ["Plus", "CAIE", "Both AS & A Level", "$99 USD · one-time", "Until 30 June 2027, no automatic renewal"]) expect(plan).toHaveTextContent(text);
    const addons = screen.getByRole("region", { name: "Add-ons" });
    expect(addons).toHaveTextContent("AI Pro pass");
    expect(addons).toHaveTextContent("Study Assistant, Evaluate");
    const pay = screen.getByRole("complementary", { name: "Payment summary" });
    expect(pay.querySelector(".spcw-totals__total")).toHaveTextContent("$118");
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

  it("keeps colours in theme tokens: no colour values in the route stylesheet", () => {
    const css = read("app/pricing/pricing.css");
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|oklch\(/i);
    expect(css).toMatch(/prefers-reduced-motion: reduce/);
  });
});
