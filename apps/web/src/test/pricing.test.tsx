import PricingPage, { metadata } from "@/app/pricing/page";
import { AppProviders } from "@/components/providers";
import { FeatureShowcase } from "@/components/pricing/feature-showcase";
import { PlanBenefits } from "@/components/pricing/plan-benefits";
import { PlanCards } from "@/components/pricing/plan-cards";
import { PlanCompare } from "@/components/pricing/plan-compare";
import {
  accessLabel,
  featuresAddedBy,
  groupedFeatures,
  includedInText,
  includes,
  PRICING_ACCESS_UNTIL,
  PRICING_AVAILABILITY,
  PRICING_BENEFITS,
  PRICING_CURRENCY,
  PRICING_FAQS,
  PRICING_FEATURES,
  PRICING_GROUPS,
  PRICING_PAYMENT,
  PRICING_PAYMENT_NOTE,
  PRICING_SHOWCASE,
  PRICING_TIERS,
  priceLabel,
  pricingCurrency,
  sharedAccessDay,
  startingPrice,
  TIER_ORDER,
  tierById,
  type PricingTier,
} from "@/data/pricing";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/pricing",
}));

/**
 * Plans are one-time passes (owner, 12 Dec 2026): no billing period, renewal or subscription wording,
 * except to say that a plan does not renew. The questions band asks the owner's questions ("Is this a
 * subscription?"), so it is checked on its own: those answers start with "No."
 */
const RECURRING = /\/\s*(mo|month|yr|year)\b|\bper (month|year)\b|\b(monthly|annual(ly)?)\b|\bbilled\b|\b(a|every) (month|year)\b|(?<!(never|not) )renews?\b|(?<!no )automatic renewal|auto-?renew|subscri(be|ption)|cancel/i;
/** No trial is offered. */
const TRIAL = /\btrial\b/i;
/** Prices are in one currency, US dollars. */
const OTHER_MONEY = /[£€₹¥]|\b(GBP|EUR|PKR|INR)\b/;
/** Claims nobody has made. */
const CLAIMS = /most popular|best ?seller|recommended|save \d|\d+%|\bdiscount/i;

function withProviders(ui: ReactNode) {
  return render(<AppProviders>{ui}</AppProviders>);
}

/** The page's text outside the questions band. */
function textOutsideFaq(container: HTMLElement): string {
  const copy = container.cloneNode(true) as HTMLElement;
  copy.querySelector("#faq")?.remove();
  return copy.textContent ?? "";
}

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

  it("groups the features in the owner's six groups and drops empty groups", () => {
    expect(PRICING_GROUPS.map((group) => group.title)).toEqual([
      "Subjects and access",
      "Revision and learning tools",
      "Study Assistant",
      "Topical past papers",
      "Yearly solved past papers",
      "Mock and practice papers",
    ]);
    const groupIds = PRICING_GROUPS.map((group) => group.id);
    for (const feature of PRICING_FEATURES) expect(groupIds).toContain(feature.group);
    expect(groupedFeatures((feature) => feature.from === "basic").map(({ group }) => group.id)).toEqual(["coverage", "study", "assistant"]);
    expect(groupedFeatures(() => true)).toHaveLength(6);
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
    expect(PRICING_TIERS.map((tier) => tier.description)).toEqual([
      "Notes, Flash Reveal, study assistance and crash courses.",
      "Everything in Basic, plus topical past-paper preparation.",
      "Everything in Pro, plus yearly solved papers and examination practice.",
    ]);
    for (const tier of PRICING_TIERS) {
      expect(tier.accessUntil).toBe(PRICING_ACCESS_UNTIL);
      expect(accessLabel(tier)).toBe("Full access until 30 June 2027");
      expect(tier.ctaHref).toBeNull();
      expect(tier.badge).toBeUndefined();
    }
    expect(pricingCurrency()).toBe("USD");
    expect(sharedAccessDay()).toBe("30 June 2027");
    expect(startingPrice()).toBe("$199");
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
    expect(startingPrice([pro, { ...tierById("premium"), price: { amount: 149, currency: "USD" } }])).toBe("$149");
    expect(startingPrice([{ ...pro, price: { amount: null, currency: null } }])).toBeNull();
  });

  it("showcases the owner's ten features, each tied to a plan feature so it names the right plans", () => {
    const titles = PRICING_SHOWCASE.flatMap((tab) => tab.items.map((item) => item.title));
    expect(titles).toEqual([
      "Revision notes",
      "Flash Reveal",
      "Crash courses",
      "Study Assistant",
      "Mark My Answer",
      "Evaluate",
      "Topical past papers",
      "Topical solved videos",
      "Yearly solved past papers",
      "Mock and practice papers",
    ]);
    const featureIds = PRICING_FEATURES.map((feature) => feature.id);
    for (const tab of PRICING_SHOWCASE) for (const item of tab.items) expect(featureIds).toContain(item.feature);
    expect(includedInText("topical-papers")).toBe("Included in the Pro and Premium plans");
    expect(includedInText("mock-papers")).toBe("Included in the Premium plan");
  });

  it("builds plan benefits from the same plans: every plan, then what Pro and Premium add", () => {
    expect(PRICING_BENEFITS.map((set) => set.label)).toEqual(["Every plan", "Pro", "Premium"]);
    const every = PRICING_BENEFITS[0]!.benefits;
    expect(every.map((benefit) => benefit.title)).toEqual(["All 7 subjects", "Access until 30 June 2027", "One-time payment"]);
    expect(every[2]!.tile).toEqual({
      kind: "rows",
      rows: [
        { label: "Basic", value: "$199" },
        { label: "Pro", value: "$259" },
        { label: "Premium", value: "$299" },
      ],
    });
    for (const set of PRICING_BENEFITS) expect(set.benefits).toHaveLength(3);
  });

  it("answers the owner's questions from the decisions only, never with a trial or a subscription", () => {
    const byQuestion = new Map(PRICING_FAQS.map((faq) => [faq.q, faq.a]));
    for (const question of [
      "What is a Student Plan?",
      "Which subjects are included?",
      "What is the difference between Basic, Pro and Premium?",
      "How long does my access last?",
      "Is this a subscription?",
      "Will my plan renew automatically?",
      "Can I purchase individual study packs separately?",
    ]) {
      expect(byQuestion.has(question), question).toBe(true);
    }
    expect(byQuestion.get("Is this a subscription?")).toMatch(/^No\. /);
    expect(byQuestion.get("Will my plan renew automatically?")).toMatch(/^No\. /);
    expect(byQuestion.get("How long does my access last?")).toContain("30 June 2027");
    expect(byQuestion.get("What is a Student Plan?")).toContain("Basic ($199), Pro ($259) and Premium ($299)");
    for (const faq of PRICING_FAQS) {
      expect(faq.a).not.toMatch(TRIAL);
      expect(faq.a).not.toMatch(/refund|upgrade|card|paypal|bank|next session|2028/i);
    }
    // The 7 subjects are not listed until confirmed.
    expect(byQuestion.get("Which subjects are included?")).not.toMatch(/mathematics|physics|biology|chemistry|english/i);
  });
});

describe("plan cards", () => {
  it("renders one card per tier: price, payment, subjects, access date, action and features", () => {
    render(<PlanCards />);
    const cards = screen.getAllByRole("article");
    expect(cards).toHaveLength(3);
    const [basic, pro, premium] = cards as [HTMLElement, HTMLElement, HTMLElement];
    expect(within(basic).getByRole("heading", { level: 3, name: "Basic" })).toBeInTheDocument();
    cards.forEach((card, index) => {
      expect(card.querySelector(".prc-card__amount")).toHaveTextContent(["$199", "$259", "$299"][index]!);
      expect(card.querySelector(".prc-card__per")).toHaveTextContent("one-time");
      expect(card.querySelector(".prc-card__billed")).toHaveTextContent("One-time payment · no automatic renewal");
      expect(card.querySelector(".prc-card__spec")).toHaveTextContent("All 7 subjects included · Access until 30 June 2027");
      expect(within(card).getByText("Included in every plan")).toBeInTheDocument();
      for (const label of [
        "All 7 subjects included",
        "Full access until 30 June 2027",
        "Revision notes",
        "Flash Reveal",
        "Crash courses",
        "Mark My Answer",
        "Evaluate",
        "Other related assistant features",
      ]) {
        expect(within(card).getByText(label, { selector: "b" })).toBeInTheDocument();
      }
      // Nothing can be bought: an unavailable button, never a checkout link.
      expect(within(card).getByRole("button", { name: "Not on sale yet" })).toBeDisabled();
      expect(within(card).queryByRole("link")).toBeNull();
      expect(card.textContent).not.toMatch(RECURRING);
      expect(card.textContent).not.toMatch(CLAIMS);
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
    expect(within(premium).getByText("Mock papers and practice papers")).toBeInTheDocument();
    expect(pro).toHaveAttribute("data-featured");
    expect(basic).not.toHaveAttribute("data-featured");
    expect(premium).not.toHaveAttribute("data-featured");
    // Anchors the header, nav and learner pages link to.
    expect(cards.map((card) => card.id)).toEqual(["plan-basic", "plan-pro", "plan-premium"]);
  });

  it("shows the plans bar in the reference's three places, and says plans can't be bought yet", () => {
    const { container } = render(<PlanCards />);
    const bar = container.querySelector(".prc-plans__bar") as HTMLElement;
    expect([...bar.children].map((child) => child.textContent)).toEqual([
      "All 7 subjects included",
      "Access until 30 June 2027",
      "Prices in USD",
    ]);
    expect(bar.querySelector("button, [role=group], [aria-pressed]")).toBeNull();
    expect(container.querySelector(".prc-plans__foot")).toHaveTextContent(
      `All prices are in USD. Every plan is a one-time payment with full access until 30 June 2027 and no automatic renewal. ${PRICING_AVAILABILITY}`,
    );
  });

  it("links the button once a tier has somewhere to go, and follows a changed configuration", () => {
    const tiers: PricingTier[] = [{ ...tierById("basic"), name: "Starter", ctaHref: "/sign-up" }];
    const { container } = render(<PlanCards tiers={tiers} />);
    expect(screen.getByRole("heading", { level: 3, name: "Starter" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Choose Starter" })).toHaveAttribute("href", "/sign-up");
    expect(screen.queryByRole("button", { name: "Not on sale yet" })).toBeNull();
    expect(container.querySelector(".prc-plans__foot")).not.toHaveTextContent(PRICING_AVAILABILITY);
  });
});

describe("plan comparison", () => {
  it("marks each feature included or not for every plan, read out in words, in the owner's groups", () => {
    render(<PlanCompare />);
    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual([
      "Feature",
      "Basic$199 one-timeuntil 30 June 2027",
      "Pro$259 one-timeuntil 30 June 2027",
      "Premium$299 one-timeuntil 30 June 2027",
    ]);
    const groups = [...table.querySelectorAll(".prc-cmp__group th")].map((cell) => cell.textContent);
    expect(groups).toEqual(PRICING_GROUPS.map((group) => group.title));
    // Feature rows only (a group heading can share a feature's words): matched on the label before any qualifier.
    const row = (label: string) =>
      within(table)
        .getAllByRole("row")
        .find((tr) => tr.classList.contains("prc-cmp__row") && tr.querySelector("th")?.firstChild?.textContent === label)!;
    expect(within(row("All 7 subjects included")).getAllByText("Included")).toHaveLength(3);
    expect(within(row("Full access until 30 June 2027")).getAllByText("Included")).toHaveLength(3);
    expect(within(row("Revision notes")).getAllByText("Included")).toHaveLength(3);
    expect(within(row("Topical past papers")).getAllByText("Not included")).toHaveLength(1);
    expect(within(row("Mock papers and practice papers")).getAllByText("Not included")).toHaveLength(2);
    expect(within(row("Mock papers and practice papers")).getAllByText("Included")).toHaveLength(1);
    expect(screen.getByText(PRICING_PAYMENT_NOTE)).toHaveClass("prc-cmp__note");
  });

  it("agrees with the cards: every card feature is ticked for that plan in the table", () => {
    const { container } = render(
      <>
        <PlanCards />
        <PlanCompare />
      </>,
    );
    const table = within(container).getByRole("table");
    const columns = PRICING_TIERS.map((tier) => tier.name);
    for (const [index, card] of screen.getAllByRole("article").entries()) {
      const listed = [...card.querySelectorAll("li b")].map((bold) => bold.textContent);
      for (const label of listed) {
        const tr = [...table.querySelectorAll("tr.prc-cmp__row")].find((r) => r.querySelector("th")?.firstChild?.textContent === label)!;
        expect(tr, `${columns[index]}: ${label}`).toBeTruthy();
        expect(tr.querySelectorAll("td")[index]).toHaveTextContent("Included");
      }
    }
  });
});

describe("feature showcase", () => {
  it("switches tabs and slides, names the plans for each feature, and keeps one tab stop", () => {
    render(<FeatureShowcase />);
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Revise", "Assistant", "Topical", "Exam practice"]);
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Revise every topic");
    expect(screen.getByRole("heading", { level: 3, name: "Revision notes" })).toBeInTheDocument();
    expect(screen.getByText("Included in every Student Plan")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Next feature" }));
    expect(screen.getByRole("heading", { level: 3, name: "Flash Reveal" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Previous feature" }));
    fireEvent.click(screen.getByRole("button", { name: "Previous feature" }));
    expect(screen.getByRole("heading", { level: 3, name: "Crash courses" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show Revision notes" }));
    expect(screen.getByRole("button", { name: "Show Revision notes" })).toHaveAttribute("aria-current", "true");

    fireEvent.keyDown(tabs[0]!, { key: "End" });
    expect(screen.getByRole("tab", { name: "Exam practice" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Exam practice" })).toHaveFocus();
    expect(screen.getByRole("heading", { level: 3, name: "Yearly solved past papers" })).toBeInTheDocument();
    expect(screen.getByText("Included in the Premium plan")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See the Premium plan" })).toHaveAttribute("href", "#plan-premium");

    fireEvent.keyDown(screen.getByRole("tab", { name: "Exam practice" }), { key: "ArrowLeft" });
    expect(screen.getByRole("tab", { name: "Topical" })).toHaveFocus();
    expect(screen.getByText("Included in the Pro and Premium plans")).toBeInTheDocument();
    expect(screen.getAllByRole("tab").filter((tab) => tab.tabIndex === 0)).toHaveLength(1);
    expect(screen.getByText(/none of these features is unlocked by a plan today/)).toBeInTheDocument();
  });
});

describe("plan benefits", () => {
  it("switches tabs by click and by arrow keys, Home and End", () => {
    render(<PlanBenefits />);
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Every plan", "Pro", "Premium"]);
    expect(screen.getByRole("tabpanel")).toHaveTextContent("All 7 subjects");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Access until 30 June 2027");

    fireEvent.click(tabs[1]!);
    expect(screen.getByRole("tab", { name: "Pro" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Topical solved videos");

    fireEvent.keyDown(screen.getByRole("tab", { name: "Pro" }), { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "Premium" })).toHaveFocus();
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Mock and practice papers");

    fireEvent.keyDown(screen.getByRole("tab", { name: "Premium" }), { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "Every plan" })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole("tab", { name: "Every plan" }), { key: "End" });
    expect(screen.getByRole("tab", { name: "Premium" })).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(screen.getByRole("tab", { name: "Premium" }), { key: "Home" });
    expect(screen.getByRole("tab", { name: "Every plan" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getAllByRole("tab").filter((tab) => tab.tabIndex === 0)).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Learn more about All 7 subjects" })).toHaveAttribute("href", "#compare");
  });
});

describe("pricing page", () => {
  it("shows the headline, the free resources, the plans and every section, with honest wording", () => {
    const { container } = withProviders(<PricingPage />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Get more out of every subject");
    expect(container.querySelector(".prc-hero__sub")).toHaveTextContent("Starting at $199. All 7 subjects included.");

    const free = container.querySelector(".prc-free") as HTMLElement;
    expect(within(free).getByRole("heading", { level: 2, name: "Start preparing for free" })).toBeInTheDocument();
    expect(within(free).getByRole("link", { name: "Explore past papers" }).getAttribute("href")).toMatch(/^\/boards\/[a-z]+/);
    expect(within(free).getByRole("link", { name: "Try MCQ practice" })).toHaveAttribute("href", "/mcq");

    expect(screen.getAllByRole("article")).toHaveLength(4);
    for (const name of ["Compare every plan", "Student Plans questions", "Choose your Student Plan."]) {
      expect(screen.getByRole("heading", { level: 2, name })).toBeInTheDocument();
    }
    expect(screen.getByRole("heading", { level: 2, name: /Every plan includes all 7 subjects, and more as you go up/ })).toBeInTheDocument();
    for (const faq of PRICING_FAQS) expect(screen.getByRole("button", { name: faq.q })).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("link", { name: "See the plans" })).toHaveAttribute("href", "#plans");
    expect(container.querySelector("#plans")).not.toBeNull();
    expect(container.querySelector("#compare")).not.toBeNull();

    for (const price of ["$199", "$259", "$299"]) expect(container.textContent).toContain(price);
    expect(screen.getAllByText(PRICING_PAYMENT_NOTE)).toHaveLength(1);
    expect(screen.getByText(new RegExp(PRICING_AVAILABILITY.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), { selector: ".prc-plans__foot" })).toBeInTheDocument();
    // No development notes, trials, recurring billing, other currencies or unsupported claims.
    expect(container.textContent).not.toMatch(/Not decided yet|Prototype/);
    expect(container.textContent).not.toMatch(TRIAL);
    expect(textOutsideFaq(container)).not.toMatch(RECURRING);
    expect(container.textContent).not.toMatch(OTHER_MONEY);
    expect(container.textContent).not.toMatch(CLAIMS);
    expect(metadata.description).toBe(
      "Basic $199, Pro $259 and Premium $299, each a one-time payment. Every plan includes all 7 subjects, with full access until 30 June 2027.",
    );
  });

  it("keeps colours in theme tokens: no colour values in the route stylesheet", () => {
    const css = readFileSync(resolve(import.meta.dirname, "../app/pricing/pricing.css"), "utf8");
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|oklch\(/i);
    expect(css).toMatch(/prefers-reduced-motion: reduce/);
  });
});
