import ProPage from "@/app/pro/page";
import ProAccessPage from "@/app/prototype/pro-access/page";
import { AppProviders } from "@/components/providers";
import {
  addMonths,
  COMPARISON,
  describeAccess,
  proHref,
  proposedNewEnd,
  PRO_DURATIONS,
  PRO_FAQ,
  returnLabel,
  safeReturnPath,
  SAMPLE_ACCESS,
} from "@/data/pro";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(window.location.search),
  usePathname: () => window.location.pathname,
}));

/** Money in any form. Sample durations ("3 months") are allowed now, but always labelled. */
const MONEY_LIKE = /[$£€₹]|\b(USD|GBP|EUR|PKR|INR)\b|\/\s*(mo|month|year)\b|\bper (month|year)\b/i;
const PAPER = "/boards/caie/igcse/mathematics-0580/past-papers/2025-mj-42";

const renderPage = (ui: ReactNode) => render(<AppProviders>{ui}</AppProviders>);

beforeEach(() => {
  window.history.replaceState(null, "", "/pro");
});

describe("Pro fixtures and rules", () => {
  it("has sample durations with no price, and promotes none", () => {
    expect(PRO_DURATIONS.map((d) => d.id)).toEqual(["1m", "3m", "12m"]);
    for (const duration of PRO_DURATIONS) expect(duration.price).toBeNull();
    expect(new Set(PRO_DURATIONS.map((d) => d.months)).size).toBe(PRO_DURATIONS.length);
  });

  it("counts calendar months and clamps to the month's end", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
    expect(addMonths("2026-11-13", 1)).toBe("2026-12-13");
    expect(addMonths("2026-09-01", 12)).toBe("2027-09-01");
  });

  it("describes the sample passes from the fixed today, never the device clock", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2031-05-05T12:00:00Z"));
    try {
      expect(describeAccess(SAMPLE_ACCESS.free)).toMatchObject({ state: "free" });
      expect(describeAccess(SAMPLE_ACCESS.active)).toMatchObject({ state: "active", daysLeft: 267 });
      expect(describeAccess(SAMPLE_ACCESS.expiring)).toMatchObject({ state: "expiring", daysLeft: 5 });
      expect(describeAccess(SAMPLE_ACCESS.expired)).toMatchObject({ state: "expired", daysLeft: 0, daysSinceEnd: 37 });
    } finally {
      vi.useRealTimers();
    }
  });

  it("proposes extensions after the current end, and a new period after it has ended", () => {
    expect(proposedNewEnd(SAMPLE_ACCESS.expiring, "1m")).toEqual({ start: "2026-12-13", end: "2027-01-13" });
    expect(proposedNewEnd(SAMPLE_ACCESS.expired, "3m")).toEqual({ start: "2026-12-08", end: "2027-03-08" });
    expect(proposedNewEnd(null, "12m")).toEqual({ start: "2026-12-08", end: "2027-12-08" });
  });

  it("adds no restriction to anything open today", () => {
    const openToday = ["papers", "topical", "resources", "reader", "split-view", "annotations", "course-previews"];
    const rows = COMPARISON.flatMap((group) => group.rows);
    for (const row of rows) {
      expect(row.free.status, row.id).not.toBe("excluded");
      if (openToday.includes(row.id)) expect(row.free.status, row.id).toBe("available");
    }
  });

  it("only returns to this site's study pages", () => {
    expect(safeReturnPath(`${PAPER}?view=split`)).toBe(`${PAPER}?view=split`);
    expect(safeReturnPath("/courses/igcse-maths")).toBe("/courses/igcse-maths");
    for (const bad of [null, "", "//evil.example/boards", "https://evil.example/boards", "/\\evil.example", "/pro", "javascript:alert(1)", "/admin", `/boards/${"a".repeat(700)}`]) {
      expect(safeReturnPath(bad)).toBeNull();
    }
    expect(returnLabel(PAPER)).toBe("Back to your paper");
    expect(returnLabel("/products")).toBe("Back to study packs");
    expect(proHref(PAPER, "plans")).toBe(`/pro?from=${encodeURIComponent(PAPER)}#plans`);
    expect(proHref("//evil.example")).toBe("/pro");
  });

  it("keeps Pro route styles in layers and colours in tokens", () => {
    const css = readFileSync(resolve(import.meta.dirname, "../app/pro/pro.css"), "utf8");
    // The layer order comes before any rule (comments aside).
    expect(css.replace(/\/\*[\s\S]*?\*\//g, "").trimStart().startsWith("@layer theme, base, components, utilities;")).toBe(true);
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });
});

describe("Pro page", () => {
  it("states the confirmed rules, labels every duration a sample and shows no price", () => {
    renderPage(<ProPage />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Pro for a fixed period. Never a subscription." }),
    ).toBeInTheDocument();
    const group = screen.getByRole("radiogroup", { name: "Pro access duration" });
    const options = within(group).getAllByRole("radio");
    expect(options).toHaveLength(3);
    expect(options[0]).toHaveAttribute("aria-checked", "true");
    expect(within(group).getAllByText("Sample")).toHaveLength(3);
    expect(within(group).getAllByText("Price not set")).toHaveLength(3);
    expect(document.body.textContent).not.toMatch(MONEY_LIKE);
    expect(document.body.textContent).not.toMatch(/\b(\d+%|testimonial|students? (love|trust)|limited time|offer ends|countdown)\b/i);
  });

  it("keeps the chosen duration in the URL and restores it", async () => {
    const { unmount } = renderPage(<ProPage />);
    fireEvent.click(screen.getByRole("radio", { name: "Choose 3 months" }));
    expect(screen.getByRole("radio", { name: "3 months selected" })).toHaveAttribute("aria-checked", "true");
    await waitFor(() => expect(window.location.search).toBe("?duration=3m"));
    unmount();

    window.history.replaceState(null, "", "/pro?duration=12m");
    renderPage(<ProPage />);
    expect(screen.getByRole("radio", { name: "12 months selected" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("button", { name: /Review 12 months of Pro/ })).toBeInTheDocument();
  });

  it("ignores an unknown duration in the URL", () => {
    window.history.replaceState(null, "", "/pro?duration=forever");
    renderPage(<ProPage />);
    expect(screen.getByRole("radio", { name: "1 month selected" })).toHaveAttribute("aria-checked", "true");
  });

  it("reviews access in a labelled prototype summary that collects nothing and only adds to the demo cart", async () => {
    renderPage(<ProPage />);
    fireEvent.click(screen.getByRole("button", { name: /Review 1 month of Pro/ }));
    const dialog = await screen.findByRole("dialog", { name: "Review your Pro access" });
    expect(within(dialog).getByText("Prototype summary · no payment is taken")).toBeInTheDocument();
    const add = within(dialog).getByRole("button", { name: "Add to cart" });
    expect(add).toHaveAccessibleDescription(/nothing\s+is charged and no access is granted/);
    expect(within(dialog).getByText("Never automatic")).toBeInTheDocument();
    expect(dialog.querySelector("form, input, textarea, select")).toBeNull();
    expect(dialog.textContent).not.toMatch(/success|thank you|receipt|order (number|placed)|payment (complete|received)/i);
    expect(dialog.textContent).not.toMatch(MONEY_LIKE);

    fireEvent.click(add);
    expect(within(dialog).getByRole("status")).toHaveTextContent("1 month of Pro is in your cart.");
    expect(within(dialog).getByRole("link", { name: "Go to demo checkout" })).toHaveAttribute("href", "/checkout");
    expect(JSON.parse(window.sessionStorage.getItem("pc_cart_v1") ?? "[]")).toEqual([
      expect.objectContaining({ id: "pro", kind: "pro", duration: "1m" }),
    ]);
    window.sessionStorage.clear();
  });

  it("returns to the paper the student came from, and only to a safe path", () => {
    window.history.replaceState(null, "", `/pro?from=${encodeURIComponent(PAPER)}`);
    const { unmount } = renderPage(<ProPage />);
    expect(screen.getAllByRole("link", { name: "Back to your paper" })[0]).toHaveAttribute("href", PAPER);
    unmount();

    window.history.replaceState(null, "", `/pro?from=${encodeURIComponent("//evil.example/boards")}`);
    renderPage(<ProPage />);
    expect(screen.queryByRole("link", { name: /Back to/ })).toBeNull();
  });

  it("compares Free and Pro in an accessible table with every rule labelled", () => {
    renderPage(<ProPage />);
    const table = screen.getByRole("table", { name: /Free and Pro compared/ });
    expect(within(table).getByRole("columnheader", { name: /Free/ })).toBeInTheDocument();
    expect(within(table).getByRole("columnheader", { name: /Pro/ })).toBeInTheDocument();
    const rows = COMPARISON.flatMap((group) => group.rows);
    for (const row of rows) expect(within(table).getByRole("rowheader", { name: row.label })).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "What the marks mean" })).toHaveTextContent(/Proposed/);
  });

  it("opens and closes FAQ answers, one at a time or all together", () => {
    renderPage(<ProPage />);
    const first = screen.getByRole("button", { name: PRO_FAQ[0]!.q });
    expect(first).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(first);
    expect(first).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(screen.getByRole("button", { name: "Expand all" }));
    for (const item of PRO_FAQ) expect(screen.getByRole("button", { name: item.q })).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(screen.getByRole("button", { name: "Collapse all" }));
    expect(first).toHaveAttribute("aria-expanded", "false");
  });

  it("explains a proposed feature from the benefit explorer, without locking anything", async () => {
    renderPage(<ProPage />);
    const tabs = screen.getByRole("tablist", { name: "Pro benefits" });
    fireEvent.click(within(tabs).getByRole("tab", { name: "Study tools" }));
    expect(within(tabs).getByRole("tab", { name: "Study tools" })).toHaveAttribute("aria-selected", "true");
    fireEvent.click(screen.getAllByRole("button", { name: /What.s proposed/ })[0]!);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/Nothing is locked in this prototype/)).toBeInTheDocument();
  });
});

describe("Pro access states (prototype)", () => {
  beforeEach(() => window.history.replaceState(null, "", "/prototype/pro-access"));

  it("switches between free, active, ending soon and ended, kept in the URL", async () => {
    renderPage(<ProAccessPage />);
    const states = screen.getByRole("radiogroup", { name: "Sample access state" });
    expect(screen.getByRole("heading", { level: 2, name: "Pro is active until 1 September 2027" })).toBeInTheDocument();
    expect(screen.getAllByText(/does not renew automatically/).length).toBeGreaterThan(0);

    fireEvent.click(within(states).getByRole("radio", { name: "Ending soon" }));
    expect(screen.getByRole("heading", { level: 2, name: "Your Pro access ends in 5 days" })).toBeInTheDocument();
    await waitFor(() => expect(window.location.search).toBe("?state=expiring"));

    fireEvent.click(within(states).getByRole("radio", { name: "Expired" }));
    expect(screen.getByRole("heading", { level: 2, name: "Your Pro access ended on 1 November 2026" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Buy Pro again" })).toBeInTheDocument();

    fireEvent.click(within(states).getByRole("radio", { name: "Free" }));
    expect(screen.getByRole("heading", { level: 2, name: "You're using PapaCambridge free" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See Pro durations" })).toHaveAttribute("href", expect.stringMatching(/^\/pro/));
  });

  it("extends a running pass after its end date, with payment disabled", async () => {
    window.history.replaceState(null, "", "/prototype/pro-access?state=expiring");
    renderPage(<ProAccessPage />);
    fireEvent.click(screen.getByRole("button", { name: "Extend access" }));
    const dialog = await screen.findByRole("dialog", { name: "Extend your Pro access" });
    const options = within(dialog).getByRole("radiogroup", { name: "Extension duration" });
    expect(within(options).getByRole("radio", { name: /1 month.*Would end 13 January 2027 · proposed rule/ })).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Continue to payment" })).toBeDisabled();
    expect(dialog.querySelector("input, textarea, select")).toBeNull();
  });

  it("shows proposed Pro tools as locked for a free pass and explains them", async () => {
    window.history.replaceState(null, "", "/prototype/pro-access?state=free");
    renderPage(<ProAccessPage />);
    fireEvent.click(screen.getByRole("button", { name: "Study assistant, proposed for Pro: about this tool" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("button", { name: "Back to access states" })).toBeInTheDocument();
    expect(within(dialog).getByText(/no access is checked/)).toBeInTheDocument();
  });
});
