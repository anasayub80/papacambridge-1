import PricingPage, { metadata } from "@/app/pricing/page";
import { PlanCards } from "@/components/pricing/plan-cards";
import { PlanCompare } from "@/components/pricing/plan-compare";
import { PlanHighlights } from "@/components/pricing/plan-highlights";
import {
  accessLabel,
  featuresAddedBy,
  groupedFeatures,
  highlightsFor,
  includes,
  PRICING_ACCESS_UNTIL,
  PRICING_CURRENCY,
  PRICING_FEATURES,
  PRICING_GROUPS,
  PRICING_PAYMENT,
  PRICING_PAYMENT_NOTE,
  PRICING_HIGHLIGHTS,
  PRICING_TIERS,
  priceLabel,
  pricingCurrency,
  sharedAccessDay,
  TIER_ORDER,
  tierById,
  type PricingTier,
} from "@/data/pricing";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

/**
 * Plans are one-time passes (owner, 12 Dec 2026): no billing period, renewal or subscription wording,
 * except to say that a plan does not renew.
 */
const RECURRING = /\/\s*(mo|month|yr|year)\b|\bper (month|year)\b|\b(monthly|annual(ly)?)\b|\bbilled\b|\b(a|every) (month|year)\b|(?<!(never|not) )renews?\b|(?<!no )automatic renewal|auto-?renew|subscri(be|ption)/i;
/** Prices are in one currency, US dollars. */
const OTHER_MONEY = /[£€₹¥]|\b(GBP|EUR|PKR|INR)\b/;

describe("pricing configuration", () => {
  it("has Basic, Pro and Premium in order, each with a unique id", () => {
    expect(PRICING_TIERS.map((tier) => tier.name)).toEqual(["Basic", "Pro", "Premium"]);
    expect(TIER_ORDER).toEqual(PRICING_TIERS.map((tier) => tier.id));
    expect(new Set(PRICING_FEATURES.map((feature) => feature.id)).size).toBe(PRICING_FEATURES.length);
  });

  it("follows the owner's package structure, each plan including the one before it", () => {
    const ids = (tier: "basic" | "pro" | "premium") => featuresAddedBy(tier).map((feature) => feature.id);
    expect(ids("basic")).toEqual(["subjects", "access", "notes", "flash-reveal", "crash-course", "mark-my-answer", "evaluate", "assistant-more"]);
    expect(ids("pro")).toEqual(["topical-papers", "topical-videos"]);
    expect(ids("premium")).toEqual(["yearly-papers", "mock-papers"]);
    for (const feature of PRICING_FEATURES) {
      const from = TIER_ORDER.indexOf(feature.from);
      TIER_ORDER.forEach((tier, rank) => expect(includes(tier, feature)).toBe(rank >= from));
    }
  });

  it("covers all 7 subjects with full access until 30 June 2027 in every plan", () => {
    const subjects = PRICING_FEATURES.find((feature) => feature.id === "subjects")!;
    const access = PRICING_FEATURES.find((feature) => feature.id === "access")!;
    expect(subjects.label).toBe("All 7 subjects included");
    expect(access.label).toBe("Full access until 30 June 2027");
    for (const tier of TIER_ORDER) {
      expect(includes(tier, subjects)).toBe(true);
      expect(includes(tier, access)).toBe(true);
    }
  });

  it("puts every feature in a known group and drops empty groups", () => {
    const groupIds = PRICING_GROUPS.map((group) => group.id);
    for (const feature of PRICING_FEATURES) expect(groupIds).toContain(feature.group);
    expect(groupedFeatures((feature) => feature.from === "basic").map(({ group }) => group.id)).toEqual(["coverage", "study", "assistant"]);
  });

  it("has the owner's final prices and one access date for every plan, and nothing on sale", () => {
    expect(PRICING_CURRENCY).toBe("USD");
    expect(PRICING_PAYMENT).toBe("One-time payment · no automatic renewal");
    expect(PRICING_PAYMENT_NOTE).toBe(
      "Every plan is a one-time payment. Access lasts until 30 June 2027 and does not renew automatically.",
    );
    expect(PRICING_ACCESS_UNTIL).toBe("2027-06-30");
    expect(PRICING_TIERS.map((tier) => tier.price)).toEqual([
      { amount: 199, currency: "USD" },
      { amount: 259, currency: "USD" },
      { amount: 299, currency: "USD" },
    ]);
    expect(PRICING_TIERS.map((tier) => priceLabel(tier.price))).toEqual(["$199", "$259", "$299"]);
    for (const tier of PRICING_TIERS) {
      expect(tier.accessUntil).toBe(PRICING_ACCESS_UNTIL);
      expect(accessLabel(tier)).toBe("Full access until 30 June 2027");
      expect(tier.ctaHref).toBeNull();
    }
    expect(pricingCurrency()).toBe("USD");
    expect(sharedAccessDay()).toBe("30 June 2027");
  });

  it("formats changed prices and dates from the one configuration, and says when one is not set", () => {
    expect(priceLabel({ amount: 12.5, currency: "GBP" })).toBe("£12.50");
    expect(priceLabel({ amount: 12.5, currency: null })).toBe("Price not set");
    expect(priceLabel({ amount: null, currency: "USD" })).toBe("Price not set");
    const pro = tierById("pro");
    expect(accessLabel({ ...pro, accessUntil: null })).toBe("Access period not decided");
    const later: PricingTier = { ...pro, accessUntil: "2027-12-31" as PricingTier["accessUntil"] };
    expect(accessLabel(later)).toBe("Full access until 31 December 2027");
    expect(sharedAccessDay([tierById("basic"), later])).toBeNull();
    expect(pricingCurrency([tierById("basic"), { ...pro, price: { amount: 20, currency: "GBP" } }])).toBeNull();
    expect(pricingCurrency([{ ...pro, price: { amount: null, currency: null } }])).toBeNull();
  });

  it("has highlights only for known tiers, every tier with at least one", () => {
    for (const highlight of PRICING_HIGHLIGHTS) expect(TIER_ORDER).toContain(highlight.tier);
    for (const tier of TIER_ORDER) expect(highlightsFor(tier).length).toBeGreaterThan(0);
  });
});

describe("plan cards", () => {
  it("renders one card per tier, with the shared features on every card and what each plan adds", () => {
    render(<PlanCards />);
    const cards = screen.getAllByRole("article");
    expect(cards).toHaveLength(3);
    const [basic, pro, premium] = cards as [HTMLElement, HTMLElement, HTMLElement];
    expect(within(basic).getByRole("heading", { level: 3, name: "Basic" })).toBeInTheDocument();
    cards.forEach((card, index) => {
      expect(within(card).getByText(["$199", "$259", "$299"][index]!)).toHaveClass("prc-card__price");
      expect(card.querySelector(".prc-card__billed")).toHaveTextContent("One-time payment · no automatic renewal");
      // Subjects and access sit by the price, once each, not again in the feature list.
      expect(within(card).getByText("Full access until 30 June 2027")).toHaveClass("prc-card__period");
      expect(within(card).getByText("All 7 subjects included")).toHaveClass("prc-card__spec");
      expect(within(card).getByText("Included in every plan")).toBeInTheDocument();
      for (const label of ["Notes", "Flash Reveal", "Crash Course", "Mark My Answer", "Evaluate", "Other related assistant features"]) {
        expect(within(card).getByText(label)).toBeInTheDocument();
      }
      expect(within(card).getByRole("button", { name: "Not on sale yet" })).toBeDisabled();
      expect(card.textContent).not.toMatch(RECURRING);
    });
    expect(within(basic).queryByText("Topical past papers")).toBeNull();
    expect(within(basic).queryByText(/^Added in/)).toBeNull();
    expect(within(pro).getByText("Added in Pro")).toBeInTheDocument();
    expect(within(pro).getByText("Topical solved past-paper videos")).toBeInTheDocument();
    expect(within(pro).queryByText("Mock papers and practice papers")).toBeNull();
    expect(within(premium).getByText("Added in Pro")).toBeInTheDocument();
    expect(within(premium).getByText("Added in Premium")).toBeInTheDocument();
    expect(within(premium).getByText("Yearly solved past papers and videos")).toBeInTheDocument();
    expect(premium).toHaveTextContent("latest session available");
    expect(pro).toHaveAttribute("data-featured");
    expect(basic).not.toHaveAttribute("data-featured");
  });

  it("links the button once a tier has somewhere to go, and follows a changed configuration", () => {
    const tiers: PricingTier[] = [{ ...tierById("basic"), name: "Starter", ctaHref: "/sign-up" }];
    render(<PlanCards tiers={tiers} />);
    expect(screen.getByRole("heading", { level: 3, name: "Starter" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Choose Starter" })).toHaveAttribute("href", "/sign-up");
    expect(screen.queryByRole("button", { name: "Not on sale yet" })).toBeNull();
  });
});

describe("plan comparison", () => {
  it("marks each feature included or not for every plan, read out in words", () => {
    render(<PlanCompare />);
    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual([
      "Feature",
      "Basic$199Full access until 30 June 2027",
      "Pro$259Full access until 30 June 2027",
      "Premium$299Full access until 30 June 2027",
    ]);
    // Feature rows only (a group heading can share a feature's words): matched on the label before any qualifier.
    const row = (label: string) =>
      within(table)
        .getAllByRole("row")
        .find((tr) => tr.classList.contains("prc-cmp__row") && tr.querySelector("th")?.firstChild?.textContent === label)!;
    expect(within(row("All 7 subjects included")).getAllByText("Included")).toHaveLength(3);
    expect(within(row("Full access until 30 June 2027")).getAllByText("Included")).toHaveLength(3);
    expect(within(row("Notes")).getAllByText("Included")).toHaveLength(3);
    expect(within(row("Topical past papers")).getAllByText("Not included")).toHaveLength(1);
    expect(within(row("Mock papers and practice papers")).getAllByText("Not included")).toHaveLength(2);
    expect(within(row("Mock papers and practice papers")).getAllByText("Included")).toHaveLength(1);
    expect(screen.getByText(PRICING_PAYMENT_NOTE)).toHaveClass("prc-cmp__note");
  });
});

describe("what each plan adds", () => {
  it("switches tabs by click and by arrow keys, Home and End", () => {
    render(<PlanHighlights />);
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Every plan", "Pro adds", "Premium adds"]);
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Flash Reveal");

    fireEvent.click(tabs[1]!);
    expect(screen.getByRole("tab", { name: "Pro adds" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Topical solved videos");

    fireEvent.keyDown(screen.getByRole("tab", { name: "Pro adds" }), { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "Premium adds" })).toHaveFocus();
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Mock papers and practice papers");

    fireEvent.keyDown(screen.getByRole("tab", { name: "Premium adds" }), { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "Every plan" })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole("tab", { name: "Every plan" }), { key: "End" });
    expect(screen.getByRole("tab", { name: "Premium adds" })).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(screen.getByRole("tab", { name: "Premium adds" }), { key: "Home" });
    expect(screen.getByRole("tab", { name: "Every plan" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getAllByRole("tab").filter((tab) => tab.tabIndex === 0)).toHaveLength(1);
  });
});

describe("pricing page", () => {
  it("shows the prices, all 7 subjects and the access date for every plan, with no recurring billing wording", () => {
    const { container } = render(<PricingPage />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Every subject, one plan");
    expect(screen.getAllByRole("article")).toHaveLength(3);
    const bar = container.querySelector(".prc-plans__bar") as HTMLElement;
    expect(within(bar).getByText("All 7 subjects included in every plan")).toBeInTheDocument();
    expect(bar).toHaveTextContent("Full access until 30 June 2027");
    expect(within(bar).getByText("Prices in USD")).toBeInTheDocument();
    expect(screen.getByText(/Nothing can be bought on this page yet/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Compare every plan" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Not decided yet" })).toBeInTheDocument();
    for (const price of ["$199", "$259", "$299"]) expect(container.textContent).toContain(price);
    // Said on every plan, and once in full under the comparison.
    const billed = [...container.querySelectorAll(".prc-card__billed")];
    expect(billed).toHaveLength(3);
    for (const line of billed) expect(line).toHaveTextContent("One-time payment · no automatic renewal");
    expect(screen.getAllByText(PRICING_PAYMENT_NOTE)).toHaveLength(1);
    expect(container.textContent).not.toMatch(RECURRING);
    expect(container.textContent).not.toMatch(OTHER_MONEY);
    expect(metadata.description).toBe(
      "Basic $199, Pro $259 and Premium $299, each a one-time payment. Every plan includes all 7 subjects, with full access until 30 June 2027.",
    );
  });
});
