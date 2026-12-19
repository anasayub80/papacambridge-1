import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import PricingPage from "@/app/pricing/page";
import { AppProviders } from "@/components/providers";
import { predictedAppliedText, predictedSelectionFor } from "@/components/pricing/plan-product-addons";
import { textEm, tileEm } from "@/components/store/configurator";
import { EXAM_BOARDS } from "@/data/boards";
import { formatMoney, spokenMoney } from "@/data/commerce";
import { getSubjects } from "@/data/curriculum";
import { POPULAR_SUBJECTS, popularSubjectIds } from "@/data/popular-subjects";
import { productConfiguration } from "@/data/products";
import { planLevel, planLevels } from "@/data/student-plans";
import { valuePrice } from "@/lib/commerce/selection";
import { planPopularSubjects, planPredictedCatalogue } from "@/lib/plan-addons";
import { stepAction, summaryAction } from "@/test/plan-step-helpers";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * The owner brief "Checkout Flow & Predicted Papers" (18 Dec 2026): the package words, exam sessions with no slash,
 * Predicted Papers with no add button, the step named "Predicted Papers", the step's action beside the summary, popular
 * subjects first, and tiles as wide as their words. Since the owner brief "Fix Real-Time Pricing Updates" (19 Dec 2026)
 * a complete choice is in the purchase as soon as it is made, not when the student moves on: here the router's URL
 * never changes, so these tests read what is written (`predicted-papers-live-pricing.test.tsx` shows the page).
 */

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

const PACKAGE_WORDS = {
  Basic: "Questions with Mark Scheme",
  // "Standard", the Predicted Papers plan once called "Pro" (owner, 19 Dec 2026: "Name them apart").
  Standard: "Questions with Mark Scheme and Detailed Answers",
  Premium: "Questions with Mark Scheme and Detailed Answers plus Latest Cambridge Candidate Responses",
} as const;

/** Synthetic fixture lines (sample prices, never real): Mathematics 0580 on Plus, Accounting 0452 on Pro. */
const MATHS_LINE = "caie-igcse-mathematics-0580-predicted-papers~0580-pred-2027-may-jun-v1-pkg-basic";
const ACCOUNTING_LINE = "caie-igcse-accounting-0452-predicted-papers~caie-igcse-accounting-0452-pred-2027-may-jun-v3-pkg-basic";
const TWO = new URLSearchParams({
  board: "caie",
  level: "igcse",
  plan: "plus",
  subject: "mathematics-0580",
  answers: "variants:v2",
  subject2: "accounting-0452",
  answers2: "variants:v1",
  tier2: "pro",
});

describe("Predicted Papers packages and exam sessions", () => {
  it("names each package in the owner's words, letter for letter, wherever the packages show", async () => {
    const config = productConfiguration("caie-igcse-mathematics-0580-predicted-papers")!;
    const pkg = config.groups.find((group) => group.id === "package")!;
    expect(Object.fromEntries(pkg.values.map((value) => [value.label, value.note]))).toEqual(PACKAGE_WORDS);
    renderPage(`step=add-ons&${TWO}`);
    const picker = await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    const packages = within(picker).getByRole("group", { name: "Mathematics 0580 Predicted Papers: Plan" });
    for (const [name, words] of Object.entries(PACKAGE_WORDS)) {
      expect(within(packages).getByRole("radio", { name: new RegExp(`^${name}`) }).closest("label")).toHaveTextContent(words);
    }
  });

  it("names every Predicted Papers exam session with no slash or hyphen between its months", () => {
    for (const slug of ["caie-igcse-mathematics-0580-predicted-papers", "caie-igcse-physics-0625-predicted-papers", "caie-o-level-accounting-7707-predicted-papers"]) {
      const sessions = productConfiguration(slug)!.groups.find((group) => group.id === "session")!;
      for (const value of sessions.values) expect(value.label, slug).not.toMatch(/[A-Za-z][/-][A-Za-z]/);
    }
    for (const board of EXAM_BOARDS) expect(board.seriesPattern, board.slug).not.toMatch(/[/-]/);
  });
});

describe("Predicted Papers in the purchase as they are chosen (no add button)", () => {
  it("writes each subject's complete choice at once, each with its own plan; Next subject and Continue to review add nothing, and the review totals them", async () => {
    const { unmount } = renderPage(`step=add-ons&${TWO}`);
    let picker = await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    const pick = (product: string, group: string, value: RegExp) =>
      fireEvent.click(within(within(picker).getByRole("group", { name: `${product} Predicted Papers: ${group}` })).getByRole("radio", { name: value }));
    expect(within(picker).queryByRole("button", { name: /Add to purchase|Replace in purchase/ })).toBeNull();
    pick("Mathematics 0580", "Exam Session", /^May June 2027/);
    pick("Mathematics 0580", "Variant", /^Variant 1/);
    // Not complete yet: nothing written, nothing charged.
    expect(nav.replace).not.toHaveBeenCalled();
    pick("Mathematics 0580", "Plan", /^Basic/);
    // Complete: in the purchase at once (owner brief "Fix Real-Time Pricing Updates", 19 Dec 2026).
    expect(lastQuery().get("variants")).toBe(MATHS_LINE);
    expect(lastQuery().get("variants2")).toBeNull();
    expect(within(picker).getByText("In your purchase")).toBeInTheDocument();
    const writes = nav.replace.mock.calls.length;
    fireEvent.click(stepAction("Next subject"));
    // Moving on writes nothing more: the line is already there, once.
    expect(nav.replace.mock.calls.length).toBe(writes);
    expect(screen.getByRole("tab", { name: /^Accounting 0452/ })).toHaveAttribute("aria-selected", "true");
    picker = screen.getByRole("group", { name: "Choose your Predicted Papers" });
    pick("Accounting 0452", "Exam Session", /^May June 2027/);
    pick("Accounting 0452", "Variant", /^Variant 3/);
    pick("Accounting 0452", "Plan", /^Basic/);
    expect(lastQuery().get("variants2")).toBe(ACCOUNTING_LINE);
    // From the last subject, the summary's action is Continue to review, as the step's own is.
    fireEvent.click(summaryAction("Continue to review", screen.getByRole("complementary", { name: "Your purchase" })));
    const written = lastQuery();
    expect(written.get("step")).toBe("review");
    // Each subject's one line, never a second copy of the first.
    expect(written.get("variants")).toBe(MATHS_LINE);
    expect(written.get("variants2")).toBe(ACCOUNTING_LINE);
    // The plans and their variants are untouched.
    for (const key of ["plan", "tier2", "answers", "answers2"]) expect(written.get(key), key).toBe(TWO.get(key));
    unmount();

    // The review totals both plans and both lines from the one quote.
    renderPage(written.toString());
    const payment = await screen.findByRole("complementary", { name: "Payment summary" });
    const [maths, accounting] = [MATHS_LINE, ACCOUNTING_LINE].map((id) => {
      const [slug, variation] = id.split("~");
      return productConfiguration(slug!)!.variations.find((entry) => entry.id === variation)!.price!.amount;
    });
    // Shop prices are held in cents.
    const total = 99 + 149 + (maths! + accounting!) / 100;
    expect(payment.querySelector(".spcw-totals__total")).toHaveTextContent(`$${total.toFixed(2)}`);
  });

  it("goes back and on again without a duplicate, and edits a subject's choice in place at once", async () => {
    const added = new URLSearchParams(TWO);
    added.set("variants", MATHS_LINE);
    added.set("variants2", ACCOUNTING_LINE);
    renderPage(`step=add-ons&${added}`);
    const picker = await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    expect(within(picker).getByText("In your purchase")).toBeInTheDocument();
    // Next subject with nothing changed writes nothing.
    fireEvent.click(stepAction("Next subject"));
    expect(nav.replace).not.toHaveBeenCalled();
    // Accounting's package changed: it replaces Accounting's line only, at once, and Mathematics' line stays.
    const accounting = screen.getByRole("group", { name: "Choose your Predicted Papers" });
    fireEvent.click(within(within(accounting).getByRole("group", { name: "Accounting 0452 Predicted Papers: Plan" })).getByRole("radio", { name: /^Standard/ }));
    expect(lastQuery().get("variants2")).toBe(ACCOUNTING_LINE.replace("pkg-basic", "pkg-pro"));
    expect(lastQuery().get("variants")).toBe(MATHS_LINE);
    expect(within(accounting).getByText("In your purchase")).toBeInTheDocument();
    fireEvent.click(stepAction("Continue to review"));
    expect(lastQuery().get("step")).toBe("review");
    expect(lastQuery().get("variants")).toBe(MATHS_LINE);
    expect(lastQuery().get("variants2")).toBe(ACCOUNTING_LINE.replace("pkg-basic", "pkg-pro"));
  });

  it("names step 3 Predicted Papers in the steps, the headings and the buttons", async () => {
    renderPage(`step=subjects&${TWO}`);
    await screen.findByRole("list", { name: "Selected subjects" });
    const steps = screen.getByRole("navigation", { name: "Plan steps" });
    expect(within(steps).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["Student Plan (done)", "2Subjects", "3Predicted Papers", "4Review & checkout"]);
    expect(stepAction("Continue to Predicted Papers")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /add-ons/i })).toBeNull();
  });
});

describe("popular subjects first in the subject list", () => {
  it("lists only subjects the curriculum holds, once each", () => {
    for (const [board, levels] of Object.entries(POPULAR_SUBJECTS)) {
      for (const [qualification, ids] of Object.entries(levels!)) {
        const held = new Set(getSubjects(board as never, qualification).map((subject) => subject.slug));
        expect(ids.filter((id) => !held.has(id)), `${board} ${qualification}`).toEqual([]);
        expect(new Set(ids).size, `${board} ${qualification}`).toBe(ids.length);
        expect(popularSubjectIds(board as never, qualification)).toEqual(ids);
      }
    }
    // Every CAIE plan level has a list (the board this brief was written for).
    for (const level of planLevels("caie")) expect(planPopularSubjects("caie", level).length, level.id).toBeGreaterThan(0);
  });

  it("shows Popular Subjects, then Other Subjects, and one list of matches while searching", async () => {
    renderPage("board=caie&level=igcse&plan=plus&step=subjects");
    const popular = await screen.findByRole("group", { name: "Popular Subjects" });
    const other = screen.getByRole("group", { name: "Other Subjects" });
    const codes = (group: HTMLElement) => within(group).getAllByRole("checkbox").map((box) => box.closest("label")!.textContent!.match(/(\w+)$/)![1]);
    const ids = planPopularSubjects("caie", planLevel("caie", "igcse")!);
    expect(codes(popular)).toEqual(ids.map((id) => id.match(/(\w+)$/)![1]));
    const all = getSubjects("caie", "igcse").length;
    expect(codes(popular).length + codes(other).length).toBe(all);
    expect(codes(other).filter((code) => codes(popular).includes(code))).toEqual([]);
    // Choosing from either list works the same way.
    fireEvent.click(within(popular).getByRole("checkbox", { name: /0580$/ }));
    expect(lastQuery().get("subject")).toBe("mathematics-0580");
    // Searching: every match in one list, no headings.
    fireEvent.change(screen.getByRole("searchbox", { name: "Search subjects" }), { target: { value: "physics" } });
    await waitFor(() => expect(screen.queryByRole("group", { name: "Popular Subjects" })).toBeNull());
    expect(screen.queryByRole("heading", { name: /Popular Subjects|Other Subjects/ })).toBeNull();
    expect(screen.getAllByRole("checkbox").length).toBeGreaterThan(0);
  });
});

describe("tiles as wide as their words", () => {
  it("sizes a group's tiles from its widest label or note, in ems of the tile's type, a long note capped", () => {
    // Measured in Plus Jakarta Sans at 15px (18 Dec 2026): "All variants" 75.8px, "February March 2027" 150.5px.
    expect(textEm("All variants") * 15).toBeGreaterThan(75.8);
    expect(textEm("All variants") * 15).toBeLessThan(75.8 * 1.15);
    expect(textEm("February March 2027") * 15).toBeGreaterThan(150.5 * 0.95);
    expect(textEm("February March 2027") * 15).toBeLessThan(150.5 * 1.15);
    const sessions = [{ id: "a", label: "May June 2027" }, { id: "b", label: "February March 2027" }];
    expect(tileEm(sessions as never)).toBe(Math.round(textEm("February March 2027") * 100) / 100);
    expect(tileEm([{ id: "p", label: "Premium", note: PACKAGE_WORDS.Premium }] as never)).toBe(17);
    expect(tileEm([{ id: "b", label: "Basic", note: PACKAGE_WORDS.Basic }] as never)).toBe(Math.round(textEm(PACKAGE_WORDS.Basic) * 0.85 * 100) / 100);
  });
});

describe("option text on one line where the width allows (owner brief, 18 Dec 2026, site-wide)", () => {
  const css = (path: string) => readFileSync(resolve(import.meta.dirname, "..", path), "utf8");
  it("never lets a tile be narrower than its words on one line, nor wider than its row", () => {
    const rule = css("app/products/store.css").match(/\.cfg__tiles > \.cfg__tile \{[^}]*\}/)?.[0] ?? "";
    expect(rule).toContain("min-width: fit-content");
    expect(rule).toContain("max-width: 100%");
    expect(rule).not.toMatch(/font-size|white-space|text-overflow/);
  });
  it("draws no divider under the Your subjects tabs", () => {
    const rule = css("app/pricing/pricing.css").match(/\.spcw-tabs__bar \{[^}]*\}/)?.[0] ?? "";
    expect(rule).not.toBe("");
    expect(rule).not.toMatch(/border/);
  });
});

/*
 * The owner brief of 19 Dec 2026 (`qa/briefs/predicted-papers-step-brief.md`): each package with its own price, read
 * from the product's variations; "Apply to both subjects" (worded "Apply these options to both subjects", or "to all
 * subjects" with more, since the status badges brief of 19 Dec 2026), which gives the other subjects the
 * open subject's complete choice in their own products at their own prices; and the options in a card like "Your
 * subjects". Fixture prices are synthetic samples (PC_FIXTURES=1).
 */
const MATHS = "caie-igcse-mathematics-0580-predicted-papers";
const ACCOUNTING = "caie-igcse-accounting-0452-predicted-papers";
const PHYSICS = "caie-igcse-physics-0625-predicted-papers";
// Standard keeps the id `pkg-pro`, so saved selections and URLs still resolve.
const PACKAGE_IDS = { Basic: "pkg-basic", Standard: "pkg-pro", Premium: "pkg-premium" } as const;

/** A fixture variation's price (in cents) by its options. */
const priceOf = (slug: string, options: Readonly<Record<string, string>>) =>
  productConfiguration(slug)!.variations.find((variation) => Object.entries(options).every(([group, value]) => variation.options[group] === value))!.price!;
const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const pickIn = (picker: HTMLElement, subject: string, group: string, value: RegExp) =>
  fireEvent.click(within(within(picker).getByRole("group", { name: `${subject} Predicted Papers: ${group}` })).getByRole("radio", { name: value }));

describe("Predicted Papers packages with their prices (owner brief, 19 Dec 2026)", () => {
  it("prices a package from the product's variations with the other choices as they stand", () => {
    const config = productConfiguration(MATHS)!;
    const pkg = config.groups.find((group) => group.id === "package")!;
    const one = priceOf(MATHS, { session: "2027-may-jun", variant: "v1", package: "pkg-basic" });
    const all = priceOf(MATHS, { session: "2027-may-jun", variant: "all", package: "pkg-basic" });
    expect(all.amount).toBeGreaterThan(one.amount);
    // Nothing chosen: from the lowest; session and variant chosen: exact, whatever package is chosen.
    expect(valuePrice(config, {}, pkg, "pkg-basic")).toEqual({ kind: "from", money: one });
    expect(valuePrice(config, { session: ["2027-may-jun"], variant: ["v1"] }, pkg, "pkg-basic")).toEqual({ kind: "exact", money: one });
    expect(valuePrice(config, { session: ["2027-may-jun"], variant: ["all"], package: ["pkg-pro"] }, pkg, "pkg-basic")).toEqual({ kind: "exact", money: all });
    // February March runs Variant 2 only: one price as soon as the session is chosen.
    expect(valuePrice(config, { session: ["2027-feb-mar"] }, pkg, "pkg-basic")).toEqual({
      kind: "exact",
      money: priceOf(MATHS, { session: "2027-feb-mar", variant: "v2", package: "pkg-basic" }),
    });
    // A package the product doesn't sell has none.
    const physics = productConfiguration(PHYSICS)!;
    expect(valuePrice(physics, {}, physics.groups.find((group) => group.id === "package")!, "pkg-premium")).toEqual({ kind: "none" });
  });

  it("shows each package's own price, from the lowest until the session and variant pin it down, then exact, and says it", async () => {
    renderPage(`step=add-ons&${TWO}`);
    const picker = await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    const groupOf = (name: string) => within(picker).getByRole("group", { name: `Mathematics 0580 Predicted Papers: ${name}` });
    const config = productConfiguration(MATHS)!;
    const expectPrice = (name: string, text: string, spoken: string) => {
      const radio = within(groupOf("Plan")).getByRole("radio", { name: new RegExp(`^${name}`) });
      // As shown (the spoken words sit beside it for screen readers).
      expect(radio.closest("label")!.querySelector(".cfg__tile-price [aria-hidden='true']"), name).toHaveTextContent(new RegExp(`^${escaped(text)}$`));
      // Part of the package's spoken name.
      expect(radio).toHaveAccessibleName(new RegExp(`${escaped(spoken)}$`));
    };
    for (const [name, id] of Object.entries(PACKAGE_IDS)) {
      const amounts = config.variations.filter((variation) => variation.options.package === id && variation.price).map((variation) => variation.price!.amount);
      expect(new Set(amounts).size, name).toBeGreaterThan(1);
      const low = { amount: Math.min(...amounts), currency: config.currency };
      expectPrice(name, `From ${formatMoney(low)}`, `From ${spokenMoney(low)}`);
    }
    // Only the packages carry prices.
    expect(groupOf("Exam Session").querySelector(".cfg__tile-price")).toBeNull();
    expect(groupOf("Variant").querySelector(".cfg__tile-price")).toBeNull();
    // Session and variant chosen: each package's exact price for them; All variants: its own.
    pickIn(picker, "Mathematics 0580", "Exam Session", /^May June 2027/);
    for (const variant of ["v1", "all"]) {
      pickIn(picker, "Mathematics 0580", "Variant", variant === "all" ? /^All variants/ : /^Variant 1/);
      for (const [name, id] of Object.entries(PACKAGE_IDS)) {
        const money = priceOf(MATHS, { session: "2027-may-jun", variant, package: id });
        expectPrice(name, formatMoney(money), spokenMoney(money));
      }
    }
    // The line under the options still gives the chosen package's price.
    pickIn(picker, "Mathematics 0580", "Plan", /^Standard/);
    expect(picker.querySelector(".spcw-prod__price")).toHaveTextContent(formatMoney(priceOf(MATHS, { session: "2027-may-jun", variant: "all", package: "pkg-pro" })));
  });

  it("puts the options, the price line and Clear choices in a card like Your subjects, with no tint, gradient or small type off the theme's sizes", async () => {
    renderPage(`step=add-ons&${TWO}`);
    const picker = await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    const card = picker.closest<HTMLElement>(".spcw-addon")!;
    expect(card).toHaveClass("spcw-pred__card");
    expect(screen.getByRole("heading", { name: "Your subjects" }).closest(".spcw-addon")).not.toBeNull();
    // The card's title names the options' group.
    const title = within(card).getByRole("heading", { level: 4, name: "Choose your Predicted Papers" });
    expect(picker).toHaveAttribute("aria-labelledby", title.id);
    for (const name of ["Exam Session", "Variant", "Plan"]) expect(within(picker).getByRole("group", { name: `Mathematics 0580 Predicted Papers: ${name}` })).toBeInTheDocument();
    pickIn(picker, "Mathematics 0580", "Exam Session", /^May June 2027/);
    expect(picker.querySelector(".spcw-prod__price")).not.toBeNull();
    expect(within(picker).getByRole("button", { name: "Clear choices" })).toBeInTheDocument();
    const rules = readFileSync(resolve(import.meta.dirname, "../app/pricing/pricing.css"), "utf8").match(/[^{}]*(spcw-pred__|cfg__tile-price)[^{]*\{[^}]*\}/g) ?? [];
    expect(rules.length).toBeGreaterThan(4);
    for (const rule of rules) expect(rule).not.toMatch(/gradient|background|box-shadow/);
    expect(rules.join(" ").match(/font-size:[^;}]*/g)).toEqual(["font-size: var(--type-note)"]);
  });
});

describe("Apply to both subjects (owner brief, 19 Dec 2026)", () => {
  it("gives the other subject the open subject's complete choice with one press, at its own price, in the purchase at once", async () => {
    renderPage(`step=add-ons&${TWO}`);
    let picker = await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    const card = picker.closest<HTMLElement>(".spcw-pred__card")!;
    // Worded "Apply these options to both subjects" since the owner brief of 19 Dec 2026 (status badges).
    const apply = within(card).getByRole("button", { name: "Apply these options to both subjects" });
    // Reachable and announced before the choice is complete: it says what is missing and moves there, writing nothing.
    expect(apply).toBeEnabled();
    expect(apply).toHaveAttribute("aria-disabled", "true");
    expect(apply).toHaveAccessibleDescription("Choose the exam session, variant and plan first.");
    fireEvent.click(apply);
    expect(within(card).getByRole("status")).toHaveTextContent("Choose the exam session, variant and plan first, then apply them to both subjects.");
    await waitFor(() => expect(within(picker).getByRole("group", { name: "Mathematics 0580 Predicted Papers: Exam Session" }).contains(document.activeElement)).toBe(true));
    pickIn(picker, "Mathematics 0580", "Exam Session", /^May June 2027/);
    // A new choice: the old line goes.
    expect(within(card).getByRole("status")).toBeEmptyDOMElement();
    pickIn(picker, "Mathematics 0580", "Variant", /^Variant 1/);
    pickIn(picker, "Mathematics 0580", "Plan", /^Basic/);
    expect(apply).not.toHaveAttribute("aria-disabled");
    expect(lastQuery().get("variants")).toBe(MATHS_LINE);
    fireEvent.click(apply);
    const accounting = priceOf(ACCOUNTING, { session: "2027-may-jun", variant: "v1", package: "pkg-basic" });
    expect(within(card).getByRole("status")).toHaveTextContent(`Applied to Accounting 0452 at ${formatMoney(accounting)}. Added to your purchase.`);
    // In the purchase at once, as a choice made on each tab is, in one write; Mathematics' line stays.
    expect(lastQuery().get("variants")).toBe(MATHS_LINE);
    expect(lastQuery().get("variants2")).toBe(ACCOUNTING_LINE.replace("-v3-", "-v1-"));
    const writes = nav.replace.mock.calls.length;
    fireEvent.click(stepAction("Next subject"));
    expect(nav.replace.mock.calls.length).toBe(writes);
    // Accounting's tab shows the same options chosen, in the purchase.
    picker = screen.getByRole("group", { name: "Choose your Predicted Papers" });
    for (const [group, value] of [["Exam Session", /^May June 2027/], ["Variant", /^Variant 1/], ["Plan", /^Basic/]] as const) {
      expect(within(within(picker).getByRole("group", { name: `Accounting 0452 Predicted Papers: ${group}` })).getByRole("radio", { name: value })).toBeChecked();
    }
    expect(within(picker).getByText("In your purchase")).toBeInTheDocument();
    fireEvent.click(stepAction("Continue to review"));
    const written = lastQuery();
    expect(written.get("step")).toBe("review");
    expect(written.get("variants")).toBe(MATHS_LINE);
    expect(written.get("variants2")).toBe(ACCOUNTING_LINE.replace("-v3-", "-v1-"));
    for (const key of ["plan", "tier2", "answers", "answers2"]) expect(written.get(key), key).toBe(TWO.get(key));
  });

  it("says Apply these options to all subjects with three, and leaves a subject whose product doesn't sell the choice as it was", async () => {
    const three = new URLSearchParams(TWO);
    three.set("subject3", "physics-0625");
    three.set("answers3", "variants:v1");
    renderPage(`step=add-ons&${three}`);
    const picker = await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    const card = picker.closest<HTMLElement>(".spcw-pred__card")!;
    pickIn(picker, "Mathematics 0580", "Exam Session", /^May June 2027/);
    pickIn(picker, "Mathematics 0580", "Variant", /^Variant 1/);
    pickIn(picker, "Mathematics 0580", "Plan", /^Premium/);
    fireEvent.click(within(card).getByRole("button", { name: "Apply these options to all subjects" }));
    const accounting = priceOf(ACCOUNTING, { session: "2027-may-jun", variant: "v1", package: "pkg-premium" });
    // Physics 0625 has no Premium package: it keeps its own choice (none), never a near match.
    expect(within(card).getByRole("status")).toHaveTextContent(
      `Applied to Accounting 0452 at ${formatMoney(accounting)}. Added to your purchase. Not applied to Physics 0625: it isn't sold with these options. Choose on its own tab.`,
    );
    expect(lastQuery().get("variants2")).toBe(ACCOUNTING_LINE.replace("-v3-", "-v1-").replace("pkg-basic", "pkg-premium"));
    expect(lastQuery().get("variants3")).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: /^Physics 0625/ }));
    const physics = screen.getByRole("group", { name: "Choose your Predicted Papers" });
    expect(within(physics).getAllByRole("radio").some((radio) => (radio as HTMLInputElement).checked)).toBe(false);
    fireEvent.click(stepAction("Continue to review"));
    const written = lastQuery();
    expect(written.get("variants")).toBe(MATHS_LINE.replace("pkg-basic", "pkg-premium"));
    expect(written.get("variants2")).toBe(ACCOUNTING_LINE.replace("-v3-", "-v1-").replace("pkg-basic", "pkg-premium"));
    expect(written.get("variants3")).toBeNull();
  });

  it("maps a complete choice onto another subject's own product and prices it there, never a near match, with no discount", () => {
    const catalogue = planPredictedCatalogue("caie", planLevel("caie", "igcse")!);
    const product = (slug: string) => catalogue.find((entry) => entry.slug === slug)!;
    const premium = { session: ["2027-may-jun"], variant: ["v1"], package: ["pkg-premium"] };
    expect(predictedSelectionFor(product(MATHS), premium, product(ACCOUNTING))).toEqual({
      selection: premium,
      price: priceOf(ACCOUNTING, { session: "2027-may-jun", variant: "v1", package: "pkg-premium" }),
    });
    expect(predictedSelectionFor(product(MATHS), premium, product(PHYSICS))).toBeNull();
    // February March, Variant 2 (the only one it runs), All variants and Basic carry over where sold.
    const febMarch = { session: ["2027-feb-mar"], variant: ["v2"], package: ["pkg-basic"] };
    expect(predictedSelectionFor(product(MATHS), febMarch, product(PHYSICS))?.price).toEqual(priceOf(PHYSICS, { session: "2027-feb-mar", variant: "v2", package: "pkg-basic" }));
    const allVariants = { session: ["2027-may-jun"], variant: ["all"], package: ["pkg-pro"] };
    expect(predictedSelectionFor(product(MATHS), allVariants, product(ACCOUNTING))?.price).toEqual(priceOf(ACCOUNTING, { session: "2027-may-jun", variant: "all", package: "pkg-pro" }));
    // Part of a choice is never applied.
    expect(predictedSelectionFor(product(MATHS), { session: ["2027-may-jun"], package: ["pkg-basic"] }, product(ACCOUNTING))).toBeNull();
    // The line it leaves.
    const money = { amount: 1300, currency: "USD" };
    expect(
      predictedAppliedText([
        { subject: "Accounting 0452", kind: "applied", price: money },
        { subject: "Physics 0625", kind: "skipped", reason: "not-offered" },
        { subject: "Chemistry 0620", kind: "skipped", reason: "details" },
      ]),
    ).toBe(
      `Applied to Accounting 0452 at ${formatMoney(money)}. Added to your purchase. Not applied to Physics 0625: it isn't sold with these options. Choose on its own tab. Not applied to Chemistry 0620 yet: give its details in the subjects step first.`,
    );
  });

  it("shows no apply control with one subject", async () => {
    const one = new URLSearchParams({ board: "caie", level: "igcse", plan: "plus", subject: "mathematics-0580", answers: "variants:v2" });
    renderPage(`step=add-ons&${one}`);
    const picker = await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    expect(within(picker.closest<HTMLElement>(".spcw-pred__card")!).queryByRole("button", { name: /^Apply\b/ })).toBeNull();
  });
});
