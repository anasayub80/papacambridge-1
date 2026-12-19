import PricingPage from "@/app/pricing/page";
import { AppProviders } from "@/components/providers";
import { priceAmountLabel } from "@/data/pricing";
import {
  monthsUntil,
  PLAN_EXAM_SERIES,
  planMonthlyEquivalent,
  planQuote,
  seriesEndMonth,
  STUDENT_PLAN_TIERS,
  studentPlan,
  type StudentPlanId,
} from "@/data/student-plans";
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Student Plans — Dynamic Monthly Price Breakdown (owner brief, 19 Dec 2026; `qa/briefs/plan-monthly-equivalent-brief.md`):
 * each plan card shows its one-time price as a monthly figure, the price ÷ the calendar months from the visitor's month
 * to the end month of the board's exam series, both counted, to the cent. Hidden in the last month, after it, and with
 * no end month. Display only: the price, "USD · one-time", the quote and checkout are unchanged.
 */

const nav = vi.hoisted(() => ({ search: new URLSearchParams() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => nav.search,
  usePathname: () => "/pricing",
}));

/** A local date, as the visitor's browser has it: month 1 is January. */
const on = (year: number, month: number, day = 15, hour = 12) => new Date(year, month - 1, day, hour);
const CAIE = PLAN_EXAM_SERIES.caie;
const price = (id: StudentPlanId) => studentPlan(id).price;
/** Each plan's monthly figure as the card writes it, Go to Ultra; null where it is hidden. */
const figures = (series: string | null | undefined, now: Date) =>
  STUDENT_PLAN_TIERS.map((tier) => {
    const monthly = planMonthlyEquivalent(tier.price, series, now);
    return monthly ? priceAmountLabel(monthly.amount) : null;
  });

describe("the exam series' end month", () => {
  it("is the last month the series names, in its year", () => {
    expect(seriesEndMonth("May June 2027")).toEqual({ year: 2027, month: 6 });
    expect(seriesEndMonth("May 2027")).toEqual({ year: 2027, month: 5 });
    expect(seriesEndMonth("April May 2027")).toEqual({ year: 2027, month: 5 });
    expect(seriesEndMonth("October November 2026")).toEqual({ year: 2026, month: 11 });
  });

  it("is unknown, never guessed, for a series with no month or year", () => {
    for (const series of [null, undefined, "", "   ", "Summer 2027", "2027", "June", "May June", "Junee 2027", "May June 27", "June 2027 series"]) {
      expect(seriesEndMonth(series), String(series)).toBeNull();
    }
  });

  it("comes from each board's own series in PLAN_EXAM_SERIES, the one place they are written", () => {
    expect(Object.fromEntries(Object.entries(PLAN_EXAM_SERIES).map(([board, series]) => [board, seriesEndMonth(series)]))).toEqual({
      caie: { year: 2027, month: 6 },
      edexcel: { year: 2027, month: 6 },
      aqa: { year: 2027, month: 6 },
      ocr: { year: 2027, month: 6 },
      ib: { year: 2027, month: 5 },
      // "Summer 2027" names no month, so these boards show no monthly figure until one is set.
      wjec: null,
      ccea: null,
      sqa: { year: 2027, month: 5 },
    });
  });
});

describe("the calendar months left", () => {
  const june = { year: 2027, month: 6 };
  it("count this month and the end month, across the year's end", () => {
    expect(monthsUntil(june, on(2026, 12))).toBe(7);
    expect(monthsUntil(june, on(2026, 11))).toBe(8);
    expect(monthsUntil(june, on(2027, 1))).toBe(6);
    expect(monthsUntil(june, on(2027, 5))).toBe(2);
    expect(monthsUntil(june, on(2027, 6))).toBe(1);
    expect(monthsUntil(june, on(2027, 7))).toBe(0);
    expect(monthsUntil(june, on(2028, 1))).toBeLessThan(0);
  });

  it("go by the calendar month, whatever the day or hour", () => {
    expect(monthsUntil(june, on(2026, 12, 1, 0))).toBe(7);
    expect(monthsUntil(june, on(2026, 12, 31, 23))).toBe(7);
    expect(monthsUntil(june, on(2027, 1, 1, 0))).toBe(6);
  });
});

describe("a plan's monthly equivalent", () => {
  it("is the brief's figures for every plan from December 2026 to June 2027, to the cent", () => {
    expect(figures(CAIE, on(2026, 12, 19))).toEqual(["$2.71", "$14.14", "$21.29", "$28.43"]);
    for (const tier of STUDENT_PLAN_TIERS) expect(planMonthlyEquivalent(tier.price, CAIE, on(2026, 12))?.months, tier.id).toBe(7);
  });

  it("follows the calendar: more months, a new year, and fewer months as the exams come closer", () => {
    // November 2026: 8 months; halves of a cent round up ($19 ÷ 8 = $2.375).
    expect(figures(CAIE, on(2026, 11))).toEqual(["$2.38", "$12.38", "$18.63", "$24.88"]);
    expect(figures(CAIE, on(2027, 1))).toEqual(["$3.17", "$16.50", "$24.83", "$33.17"]);
    expect(figures(CAIE, on(2027, 3))).toEqual(["$4.75", "$24.75", "$37.25", "$49.75"]);
    expect(figures(CAIE, on(2027, 5))).toEqual(["$9.50", "$49.50", "$74.50", "$99.50"]);
  });

  it("is hidden in the series' last month and after it", () => {
    for (const now of [on(2027, 6, 1, 0), on(2027, 6, 30, 23), on(2027, 7, 1), on(2027, 12), on(2028, 3)]) {
      expect(figures(CAIE, now), now.toDateString()).toEqual([null, null, null, null]);
    }
  });

  it("is hidden when the series' end is unknown or the date is not one", () => {
    for (const series of [undefined, null, "", "Summer 2027", "not a series"]) expect(figures(series, on(2026, 12)), String(series)).toEqual([null, null, null, null]);
    expect(figures(CAIE, new Date(Number.NaN))).toEqual([null, null, null, null]);
  });

  it("uses the board's own series: IB's May and SQA's April May end a month before CAIE's May June", () => {
    expect(figures(PLAN_EXAM_SERIES.ib, on(2026, 12))).toEqual(["$3.17", "$16.50", "$24.83", "$33.17"]);
    expect(figures(PLAN_EXAM_SERIES.sqa, on(2026, 12))).toEqual(["$3.17", "$16.50", "$24.83", "$33.17"]);
    // May 2027 is IB's and SQA's last month, but CAIE's second last.
    expect(figures(PLAN_EXAM_SERIES.ib, on(2027, 5))).toEqual([null, null, null, null]);
    expect(figures(PLAN_EXAM_SERIES.sqa, on(2027, 5))).toEqual([null, null, null, null]);
    expect(figures(CAIE, on(2027, 5))).toEqual(["$9.50", "$49.50", "$74.50", "$99.50"]);
    expect(figures(PLAN_EXAM_SERIES.wjec, on(2026, 12))).toEqual([null, null, null, null]);
  });

  it("is never shown for a plan without a price, and counts a price's cents", () => {
    expect(planMonthlyEquivalent({ amount: null, currency: null }, CAIE, on(2026, 12))).toBeNull();
    expect(planMonthlyEquivalent({ amount: 0, currency: "USD" }, CAIE, on(2026, 12))).toBeNull();
    expect(planMonthlyEquivalent({ amount: 19.99, currency: "USD" }, CAIE, on(2027, 4))).toEqual({ amount: { amount: 6.66, currency: "USD" }, months: 3 });
  });

  it("changes no price, payment wording or quote", () => {
    const before = STUDENT_PLAN_TIERS.map((tier) => ({ ...tier.price }));
    const quotes = STUDENT_PLAN_TIERS.map((tier) => planQuote(tier, { included: null, added: [] }).total);
    figures(CAIE, on(2026, 12));
    expect(STUDENT_PLAN_TIERS.map((tier) => ({ ...tier.price }))).toEqual(before);
    expect(STUDENT_PLAN_TIERS.map((tier) => planQuote(tier, { included: null, added: [] }).total)).toEqual(quotes);
    expect(quotes.map((total) => total && priceAmountLabel(total))).toEqual(["$19.00", "$99.00", "$149.00", "$199.00"]);
    expect(STUDENT_PLAN_TIERS.map((tier) => [tier.priceUnit, tier.billing])).toEqual(Array(4).fill(["USD · one-time", "one-time"]));
    expect(price("plus")).toEqual({ amount: 99, currency: "USD" });
  });
});

describe("the plan cards' monthly line", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  function renderPlans(now: Date, board = "caie", search = "") {
    vi.setSystemTime(now);
    nav.search = new URLSearchParams(search);
    window.localStorage.setItem("pc_selected_board", board);
    render(
      <AppProviders>
        <PricingPage />
      </AppProviders>,
    );
    const cards = [...document.querySelectorAll<HTMLElement>(".spc-card[data-plan]")];
    expect(cards).toHaveLength(4);
    return cards;
  }
  const lines = (cards: readonly HTMLElement[]) => cards.map((card) => card.querySelector(".spc-card__monthly"));

  it("sits under each price, before the access line, and keeps \"USD · one-time\"", () => {
    const cards = renderPlans(on(2026, 12, 19), "caie", "level=igcse");
    expect(cards.map((card) => card.dataset.plan)).toEqual(["go", "plus", "pro", "ultra"]);
    expect(lines(cards).map((line) => line?.textContent)).toEqual([
      "Equivalent to $2.71/month a month",
      "Equivalent to $14.14/month a month",
      "Equivalent to $21.29/month a month",
      "Equivalent to $28.43/month a month",
    ]);
    for (const card of cards) {
      const line = card.querySelector(".spc-card__monthly")!;
      expect(line.previousElementSibling).toHaveClass("spc-card__price");
      expect(line.nextElementSibling).toHaveClass("spc-card__access");
      expect(line.closest(".spc-card__pricebox")).not.toBeNull();
      expect(card.querySelector(".spc-card__price")).toHaveTextContent(/^\$\d+USD · one-time$/);
      // No recurring-payment words anywhere on the card.
      expect(card.textContent, card.dataset.plan).not.toMatch(/per month|monthly|instal?ment|subscription|billed|per session|per year/i);
    }
  });

  it("reads as words to a screen reader: the amount, then \"a month\", never \"slash month\"", () => {
    const [, plus] = renderPlans(on(2026, 12, 19), "caie", "level=igcse");
    const line = plus!.querySelector(".spc-card__monthly")!;
    expect(line.querySelector("b")).toHaveTextContent("$14.14");
    expect(line.querySelector("[aria-hidden='true']")).toHaveTextContent("/month");
    expect(line.querySelector(".sr-only")).toHaveTextContent("a month");
    // What assistive technology reads, in order: the price, then this line, then the access line.
    const read = [...plus!.querySelectorAll(".spc-card__pricebox > p")].map((p) =>
      [...p.childNodes]
        .filter((node) => !(node instanceof HTMLElement && node.getAttribute("aria-hidden") === "true"))
        .map((node) => node.textContent)
        .join("")
        .replace(/\s+/g, " ")
        .trim(),
    );
    expect(read).toEqual(["$99USD · one-time", "Equivalent to $14.14 a month", "Full access through your May June 2027 CAIE exams"]);
  });

  it("is on no card in the series' last month or after it", () => {
    expect(lines(renderPlans(on(2027, 6, 1), "caie", "level=igcse"))).toEqual([null, null, null, null]);
    expect(document.querySelectorAll(".spc-card__access")).toHaveLength(4);
  });

  it("is on no card after the series", () => {
    expect(lines(renderPlans(on(2027, 8, 2), "caie", "level=igcse"))).toEqual([null, null, null, null]);
  });

  it("uses the chosen board's series: IB to May 2027, none for WJEC's Summer 2027", () => {
    expect(lines(renderPlans(on(2026, 12, 19), "ib")).map((line) => line?.textContent)).toEqual([
      "Equivalent to $3.17/month a month",
      "Equivalent to $16.50/month a month",
      "Equivalent to $24.83/month a month",
      "Equivalent to $33.17/month a month",
    ]);
  });

  it("shows none for a board whose series has no end month", () => {
    const cards = renderPlans(on(2026, 12, 19), "wjec");
    expect(lines(cards)).toEqual([null, null, null, null]);
    expect(cards[0]!.querySelector(".spc-card__access")).toHaveTextContent("Full access through your Summer 2027 WJEC exams");
  });

  it("catches up with a new month when the tab is shown again", () => {
    const cards = renderPlans(on(2027, 5, 31, 23), "caie", "level=igcse");
    expect(lines(cards)[1]).toHaveTextContent("Equivalent to $49.50/month");
    vi.setSystemTime(on(2027, 6, 1, 9));
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(lines([...document.querySelectorAll<HTMLElement>(".spc-card[data-plan]")])).toEqual([null, null, null, null]);
  });
});
