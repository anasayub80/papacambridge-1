import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import PricingPage from "@/app/pricing/page";
import { AppProviders } from "@/components/providers";
import { textEm, tileEm } from "@/components/store/configurator";
import { EXAM_BOARDS } from "@/data/boards";
import { getSubjects } from "@/data/curriculum";
import { POPULAR_SUBJECTS, popularSubjectIds } from "@/data/popular-subjects";
import { productConfiguration } from "@/data/products";
import { planLevel, planLevels } from "@/data/student-plans";
import { planPopularSubjects } from "@/lib/plan-addons";
import { stepAction, summaryAction } from "@/test/plan-step-helpers";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * The owner brief "Checkout Flow & Predicted Papers" (18 Dec 2026): the package words, exam sessions with no slash,
 * Predicted Papers added as the student moves on (no add button), the step named "Predicted Papers", the step's action
 * beside the summary, popular subjects first, and tiles as wide as their words.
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
  Pro: "Questions with Mark Scheme and Detailed Answers",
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
    const packages = within(picker).getByRole("group", { name: "Mathematics 0580 Predicted Papers: Package" });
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

describe("Predicted Papers added as the student moves on (no add button)", () => {
  it("adds each subject's choice on Next subject and on Continue to review, each with its own plan, and totals them", async () => {
    const { unmount } = renderPage(`step=add-ons&${TWO}`);
    let picker = await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    const pick = (product: string, group: string, value: RegExp) =>
      fireEvent.click(within(within(picker).getByRole("group", { name: `${product} Predicted Papers: ${group}` })).getByRole("radio", { name: value }));
    expect(within(picker).queryByRole("button", { name: /Add to purchase|Replace in purchase/ })).toBeNull();
    pick("Mathematics 0580", "Exam session", /^May June 2027/);
    pick("Mathematics 0580", "Variant", /^Variant 1/);
    pick("Mathematics 0580", "Package", /^Basic/);
    expect(nav.replace).not.toHaveBeenCalled();
    fireEvent.click(stepAction("Next subject"));
    expect(lastQuery().get("variants")).toBe(MATHS_LINE);
    expect(lastQuery().get("variants2")).toBeNull();
    expect(screen.getByRole("tab", { name: /^Accounting 0452/ })).toHaveAttribute("aria-selected", "true");
    picker = screen.getByRole("group", { name: "Choose your Predicted Papers" });
    pick("Accounting 0452", "Exam session", /^May June 2027/);
    pick("Accounting 0452", "Variant", /^Variant 3/);
    pick("Accounting 0452", "Package", /^Basic/);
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

  it("goes back and on again without a duplicate, and edits a subject's choice in place", async () => {
    const added = new URLSearchParams(TWO);
    added.set("variants", MATHS_LINE);
    added.set("variants2", ACCOUNTING_LINE);
    renderPage(`step=add-ons&${added}`);
    const picker = await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    expect(within(picker).getByText("In your purchase")).toBeInTheDocument();
    // Next subject with nothing changed writes nothing.
    fireEvent.click(stepAction("Next subject"));
    expect(nav.replace).not.toHaveBeenCalled();
    // Accounting's package changed: it replaces Accounting's line only, and Mathematics' line stays.
    const accounting = screen.getByRole("group", { name: "Choose your Predicted Papers" });
    fireEvent.click(within(within(accounting).getByRole("group", { name: "Accounting 0452 Predicted Papers: Package" })).getByRole("radio", { name: /^Pro/ }));
    expect(within(accounting).getByText("Replaces your current choice when you continue")).toBeInTheDocument();
    fireEvent.click(stepAction("Continue to review"));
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
