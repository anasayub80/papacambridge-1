import ProPage from "@/app/pro/page";
import ProAccessPage from "@/app/prototype/pro-access/page";
import { AppProviders } from "@/components/providers";
import { COMPARISON, PRO_FAQ, proHref, returnLabel, safeReturnPath } from "@/data/pro";
import { FEATURE_RULES } from "@/data/learner-access";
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

/** Money in any form, and any per-period price. Sample sessions are allowed, always labelled. */
const MONEY_LIKE = /[$£€₹]|\b(USD|GBP|EUR|PKR|INR|XTS)\b|\/\s*(mo|month|year)\b|\bper (month|year)\b/i;
const PAPER = "/boards/caie/igcse/mathematics-0580/past-papers/2025-mj-42";

const renderPage = (ui: ReactNode) => render(<AppProviders>{ui}</AppProviders>);

beforeEach(() => {
  window.history.replaceState(null, "", "/pro");
});

describe("Pro presentation rules", () => {
  it("adds no restriction to anything open today, and keeps the MCQ solver free", () => {
    const openToday = ["past-papers", "reader", "annotations", "topical-papers", "revision-notes", "course-previews", "mcq-solver"];
    const rows = COMPARISON.flatMap((group) => group.rows);
    for (const row of rows) {
      // Only an owner-confirmed Pro feature that isn't built yet may be "Not included" in Free.
      if (row.free.status === "excluded") {
        expect(FEATURE_RULES[row.id].tier, row.id).toBe("pro");
        // Crash courses are sold separately; interactive topical questions (1B.4), videos (1B.6) and the study assistant (1B.7) are built as Pro prototypes.
        if (!["crash-courses", "topic-questions", "solving-videos", "revision-videos", "study-assistant"].includes(row.id)) expect(FEATURE_RULES[row.id].built, row.id).not.toBe(true);
      }
      if (openToday.includes(row.id)) expect(row.free.status, row.id).toBe("available");
    }
    // Built in 1B.3: open to everyone today, with nothing planned or held back.
    const mcq = rows.find((row) => row.id === "mcq-solver")!;
    expect(mcq.free.status).toBe("available");
    expect(mcq.free.note).toBeUndefined();
  });

  it("only returns to this site's study pages", () => {
    expect(safeReturnPath(`${PAPER}?view=split`)).toBe(`${PAPER}?view=split`);
    expect(safeReturnPath("/courses/igcse-maths")).toBe("/courses/igcse-maths");
    for (const bad of [null, "", "//evil.example/boards", "https://evil.example/boards", "/\\evil.example", "/pro", "javascript:alert(1)", "/admin", `/boards/${"a".repeat(700)}`]) {
      expect(safeReturnPath(bad)).toBeNull();
    }
    expect(returnLabel(PAPER)).toBe("Back to your paper");
    expect(returnLabel("/products")).toBe("Back to study packs");
    expect(returnLabel("/cart")).toBe("Back to your cart");
    expect(returnLabel("/prototype/pro-access")).toBe("Back to access states");
    expect(returnLabel("/learn/subjects/caie/igcse/mathematics-0580/topics/algebra")).toBe("Back to your topic");
    expect(proHref(null, "plans", "pro-2027-06")).toBe("/pro?session=pro-2027-06#plans");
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
  it("states the confirmed rules, labels every session a sample and shows no price", () => {
    renderPage(<ProPage />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Pro for your exam session. Never a subscription." }),
    ).toBeInTheDocument();
    const group = screen.getByRole("radiogroup", { name: "Pro exam session" });
    const options = within(group).getAllByRole("radio");
    // Only the sessions on sale on the sample "today" (8 Dec 2026) can be chosen.
    expect(options.map((option) => option.textContent)).toEqual(["June 2027 session selected", "Choose November 2027 session"]);
    expect(options[0]).toHaveAttribute("aria-checked", "true");
    expect(within(group).getAllByText("Sample")).toHaveLength(2);
    expect(within(group).getAllByText("Price not set")).toHaveLength(2);
    expect(within(group).getByText("30 June 2027", { selector: ".pdur__until b" })).toBeInTheDocument();
    expect(within(group).getByText("31 December 2027", { selector: ".pdur__until b" })).toBeInTheDocument();
    expect(within(group).getAllByText("One-time payment · no automatic renewal")).toHaveLength(2);
    expect(document.body.textContent).not.toMatch(MONEY_LIKE);
    expect(document.body.textContent).not.toMatch(/\b(\d+%|testimonial|students? (love|trust)|limited time|offer ends|countdown)\b/i);
    expect(document.body.textContent).not.toMatch(/\b(1|3|12) months?\b|Choose a duration|See Pro durations|Change duration/);
  });

  it("lists sessions that can't be bought with the reason, never as disabled choices", () => {
    renderPage(<ProPage />);
    const others = screen.getByRole("region", { name: "Other sessions" });
    expect(within(others).getByText(/November 2026 session/)).toBeInTheDocument();
    expect(within(others).getByText(/Sales ended on 15 November 2026/)).toBeInTheDocument();
    expect(within(others).getByText(/June 2028 session/)).toBeInTheDocument();
    expect(within(others).getByText(/On sale from 1 July 2027/)).toBeInTheDocument();
    expect(within(others).queryByRole("radio")).toBeNull();
    // An ended session's access is over: it isn't offered at all.
    expect(within(others).queryByText(/June 2026 session/)).toBeNull();
  });

  it("keeps the chosen session in the URL and restores it", async () => {
    const { unmount } = renderPage(<ProPage />);
    fireEvent.click(screen.getByRole("radio", { name: "Choose November 2027 session" }));
    expect(screen.getByRole("radio", { name: "November 2027 session selected" })).toHaveAttribute("aria-checked", "true");
    await waitFor(() => expect(window.location.search).toBe("?session=pro-2027-11"));
    unmount();

    window.history.replaceState(null, "", "/pro?session=pro-2027-11");
    renderPage(<ProPage />);
    expect(screen.getByRole("radio", { name: "November 2027 session selected" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("button", { name: /Review November 2027 session/ })).toBeInTheDocument();
  });

  it("says when a linked session is no longer on sale or unknown, and selects nothing from it", () => {
    window.history.replaceState(null, "", "/pro?session=pro-2026-11");
    const { unmount } = renderPage(<ProPage />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "The November 2026 session is no longer on sale. Sales ended on 15 November 2026. Choose another session below.",
    );
    expect(screen.getByRole("radio", { name: "June 2027 session selected" })).toBeInTheDocument();
    unmount();

    window.history.replaceState(null, "", "/pro?session=pro-forever");
    renderPage(<ProPage />);
    expect(screen.getByRole("status")).toHaveTextContent("That Pro session isn’t available. Choose a session below.");
  });

  it("never turns an old duration link into a session", () => {
    window.history.replaceState(null, "", "/pro?duration=12m");
    renderPage(<ProPage />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Pro is now sold by exam session, not by length. Your earlier choice hasn’t been carried over: choose a session below.",
    );
    // The default selection is shown, but nothing was derived from "12m".
    expect(screen.getByRole("radio", { name: "June 2027 session selected" })).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/12 months/);
  });

  it("reviews a session in a labelled prototype summary that collects nothing and only adds to the demo cart", async () => {
    renderPage(<ProPage />);
    fireEvent.click(screen.getByRole("button", { name: /Review June 2027 session/ }));
    const dialog = await screen.findByRole("dialog", { name: "Review your Pro session" });
    expect(within(dialog).getByText("Prototype summary · no payment is taken")).toBeInTheDocument();
    expect(within(dialog).getByText("June 2027 session")).toBeInTheDocument();
    expect(within(dialog).getByText("30 June 2027")).toBeInTheDocument();
    expect(within(dialog).getByText("That day included · the same date whenever you buy it")).toBeInTheDocument();
    expect(within(dialog).getByText("205 days if bought on 8 December 2026")).toBeInTheDocument();
    expect(within(dialog).getByText("One-time payment")).toBeInTheDocument();
    expect(within(dialog).getByText("Never automatic")).toBeInTheDocument();
    const add = within(dialog).getByRole("button", { name: "Add to cart" });
    expect(add).toHaveAccessibleDescription(/nothing\s+is charged and no access is granted/);
    expect(dialog.querySelector("form, input, textarea, select")).toBeNull();
    expect(dialog.textContent).not.toMatch(/success|thank you|receipt|order (number|placed)|payment (complete|received)/i);
    expect(dialog.textContent).not.toMatch(MONEY_LIKE);
    expect(within(dialog).getByRole("button", { name: "Change session" })).toBeInTheDocument();

    fireEvent.click(add);
    expect(within(dialog).getByRole("status")).toHaveTextContent("The June 2027 session pass is in your cart.");
    expect(within(dialog).getByRole("link", { name: "Go to demo checkout" })).toHaveAttribute("href", "/checkout");
    const cart = JSON.parse(window.sessionStorage.getItem("pc_cart_v2") ?? "[]");
    expect(cart).toEqual([expect.objectContaining({ id: "pro", kind: "pro", sessionPackage: "pro-2027-06", href: "/pro?session=pro-2027-06#plans" })]);
    expect(cart[0]).not.toHaveProperty("duration");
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
    const legend = screen.getByRole("list", { name: "What the marks mean" });
    for (const word of ["Available now", "Included", "Not included", "Sold separately", "Proposed", "Not decided"]) {
      expect(legend).toHaveTextContent(word);
    }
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

  it("shows the four core benefits, each beside what stays free, without claiming they exist", async () => {
    renderPage(<ProPage />);
    const tabs = screen.getByRole("tablist", { name: "Pro benefits" });
    expect(within(tabs).getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
      "Solving videos",
      "Notes and crash courses",
      "AI study tools",
      "Topical questions",
    ]);
    fireEvent.click(within(tabs).getByRole("tab", { name: "Topical questions" }));
    const panel = screen.getByRole("tabpanel");
    expect(within(panel).getByRole("heading", { name: "Topical past-paper questions" })).toBeInTheDocument();
    // Built as a prototype in 1B.4: no longer labelled planned.
    expect(within(panel).queryByText(/Planned/)).toBeNull();
    expect(within(panel).getByRole("heading", { name: "Topical past papers" })).toBeInTheDocument();
    expect(within(panel).getByText("Stays free")).toBeInTheDocument();

    fireEvent.click(within(tabs).getByRole("tab", { name: "AI study tools" }));
    expect(within(screen.getByRole("tabpanel")).getByRole("heading", { name: "MCQ solver" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /What it includes/ }));
    const dialog = await screen.findByRole("dialog", { name: "AI study tools" });
    expect(within(dialog).getByText("PapaCambridge Pro benefit")).toBeInTheDocument();
    expect(within(dialog).getByText(/Planned features aren.t available yet. Nothing is locked in this prototype/)).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: /Choose your exam session/ })).toBeInTheDocument();
  });

  it("offers Choose your exam session at the end of the page", () => {
    renderPage(<ProPage />);
    expect(screen.getByRole("link", { name: "Choose your exam session" })).toHaveAttribute("href", "#plans");
  });
});

describe("Pro access states (prototype)", () => {
  beforeEach(() => window.history.replaceState(null, "", "/prototype/pro-access"));

  it("switches between Free, active, ending soon and expired, kept in the URL", async () => {
    renderPage(<ProAccessPage />);
    const states = screen.getByRole("radiogroup", { name: "Sample access state" });
    expect(screen.getByRole("heading", { level: 2, name: "Pro is active until 30 June 2027" })).toBeInTheDocument();
    expect(screen.getByText("June 2027 session pass, bought 20 November 2026.")).toBeInTheDocument();
    expect(screen.getAllByText(/doesn't renew automatically/).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Choose another session" })).toBeInTheDocument();

    fireEvent.click(within(states).getByRole("radio", { name: "Ending soon" }));
    expect(screen.getByRole("heading", { level: 2, name: "Your November 2026 session pass ends on 14 December 2026" })).toBeInTheDocument();
    expect(screen.getByText("7 days left, that day included.")).toBeInTheDocument();
    await waitFor(() => expect(window.location.search).toBe("?state=expiring"));

    fireEvent.click(within(states).getByRole("radio", { name: "Expired" }));
    expect(screen.getByRole("heading", { level: 2, name: "Your June 2026 session pass ended on 30 June 2026" })).toBeInTheDocument();
    expect(screen.getByText(/You're back on Free/)).toBeInTheDocument();
    expect(screen.getByText(/Your subjects, study history, free resources and purchases all stay/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Choose your exam session" })).toBeInTheDocument();

    fireEvent.click(within(states).getByRole("radio", { name: "Free" }));
    expect(screen.getByRole("heading", { level: 2, name: "You're using PapaCambridge free" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Choose your exam session" })).toHaveAttribute("href", expect.stringMatching(/^\/pro/));
  });

  it("chooses another session without extending the running pass, and holds the purchase", async () => {
    window.history.replaceState(null, "", "/prototype/pro-access?state=expiring");
    renderPage(<ProAccessPage />);
    fireEvent.click(screen.getByRole("button", { name: "Choose another session" }));
    const dialog = await screen.findByRole("dialog", { name: "Choose another session" });
    expect(within(dialog).getByText(/it never extends this pass/)).toBeInTheDocument();
    const options = within(dialog).getByRole("radiogroup", { name: "Exam session" });
    expect(within(options).getAllByRole("radio").map((radio) => radio.querySelector("b")?.textContent)).toEqual([
      "June 2027 session",
      "November 2027 session",
    ]);
    fireEvent.click(within(options).getByRole("radio", { name: /November 2027 session/ }));
    // The later session ends on its own configured date: nothing is added to the current pass.
    expect(within(dialog).getByText("31 December 2027")).toBeInTheDocument();
    expect(within(dialog).getByText("Nothing is added to it: each pass ends on its own date.")).toBeInTheDocument();
    const closed = within(dialog).getByRole("region", { name: "Not on sale" });
    expect(within(closed).getByText("November 2026 session · your pass")).toBeInTheDocument();
    const add = within(dialog).getByRole("button", { name: "Add to cart" });
    expect(add).toBeDisabled();
    expect(add).toHaveAccessibleDescription(/overlaps, early repurchase and stacking are open questions/);
    expect(dialog.querySelector("input, textarea, select")).toBeNull();
  });

  it("lets an expired pass choose a new session for the demo cart", async () => {
    window.history.replaceState(null, "", "/prototype/pro-access?state=expired");
    renderPage(<ProAccessPage />);
    fireEvent.click(screen.getByRole("button", { name: "Choose your exam session" }));
    const dialog = await screen.findByRole("dialog", { name: "Choose your exam session" });
    expect(within(dialog).getByText(/you’re on Free/)).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Add to cart" })).toBeEnabled();
    window.sessionStorage.clear();
  });

  it("labels the four Pro benefits for a free pass and explains them", async () => {
    window.history.replaceState(null, "", "/prototype/pro-access?state=free");
    renderPage(<ProAccessPage />);
    const tools = screen.getByRole("complementary", { name: "Study tools with this pass" });
    for (const name of ["Past-paper solving videos", "Notes and crash courses", "AI study tools", "Topical past-paper questions"]) {
      expect(within(tools).getByRole("button", { name: new RegExp(`^${name}, Pro`) })).toBeInTheDocument();
    }
    expect(within(tools).getByRole("button", { name: "MCQ solver, free: about this tool" })).toBeInTheDocument();
    fireEvent.click(within(tools).getByRole("button", { name: /^AI study tools, Pro/ }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("button", { name: "Back to access states" })).toBeInTheDocument();
    expect(within(dialog).getByText(/no access is checked/)).toBeInTheDocument();
  });

  it("links to the session scenarios the Pro page and cart handle", () => {
    renderPage(<ProAccessPage />);
    expect(screen.getByRole("link", { name: /A session that is no longer on sale/ })).toHaveAttribute(
      "href",
      "/pro?session=pro-2026-11&from=%2Fprototype%2Fpro-access#plans",
    );
    expect(screen.getByRole("link", { name: /A link from before sessions/ })).toHaveAttribute("href", expect.stringContaining("duration=3m"));
  });
});
