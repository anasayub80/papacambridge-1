import { LearnerShell } from "@/components/learner/learner-shell";
import { LEARNER_NAV, LEARNER_NAV_ITEMS } from "@/components/learner/nav-config";
import { AppProviders } from "@/components/providers";
import { DEMO_ACCOUNT_KEY, SAMPLE_STUDENT } from "@/lib/demo-state";
import { RAIL_ATTRIBUTE, SIDEBAR_KEY } from "@/lib/learner-paths";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * The learner sidebar after the reference dashboard's pattern (owner brief, 12 Dec 2026): a second
 * line under every item, groups split by a hairline, the account block in the footer, and the
 * collapse to an icon rail by button or "[" (kept on this device).
 */

const nav = vi.hoisted(() => ({ pathname: "/learn" }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => nav.pathname,
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const css = readFileSync(resolve(import.meta.dirname, "../app/learn/learn.css"), "utf8");

function renderShell(pathname = "/learn") {
  nav.pathname = pathname;
  window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(SAMPLE_STUDENT));
  return render(
    <AppProviders>
      <LearnerShell>
        <p>page</p>
        <input aria-label="Notes field" />
      </LearnerShell>
    </AppProviders>,
  );
}

function sidebar() {
  return screen.getByRole("complementary", { name: "Sidebar" });
}

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("network disabled in tests"))));
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.documentElement.removeAttribute(RAIL_ATTRIBUTE);
});

describe("learner sidebar", () => {
  it("gives every destination a second line, once each, from the one navigation list", () => {
    for (const item of LEARNER_NAV_ITEMS) expect(item.sub.trim().length, item.id).toBeGreaterThan(0);
    expect(new Set(LEARNER_NAV_ITEMS.map((item) => item.sub)).size).toBe(LEARNER_NAV_ITEMS.length);

    renderShell();
    const side = sidebar();
    for (const item of LEARNER_NAV_ITEMS) {
      const link = within(side).getByRole("link", { name: new RegExp(`^${item.label}`) });
      expect(link).toHaveAttribute("href", item.href);
      // Pro's second line is the student's pass; the others describe the page and are not read twice.
      if (item.id === "pro") expect(link).toHaveTextContent("Free account");
      else expect(link).toHaveTextContent(item.sub);
    }
    expect(within(side).getByRole("link", { name: /^Home/ })).toHaveAttribute("aria-current", "page");
    // Group titles stay for the groups that have one.
    for (const group of LEARNER_NAV) if (group.title) expect(within(side).getByText(group.title)).toBeInTheDocument();
  });

  it("puts the account block in the sidebar footer, opening the same account menu", async () => {
    renderShell();
    const trigger = within(sidebar()).getByRole("button", { name: "Account menu, Sample Student, Free account" });
    expect(trigger).toHaveTextContent("Sample Student");
    fireEvent.click(trigger);
    const menu = await screen.findByRole("menu");
    for (const name of ["Personal details", "Security", "Orders and receipts", "Help centre", "Sign out of demo"]) {
      expect(within(menu).getByRole("menuitem", { name })).toBeInTheDocument();
    }
    // Settings and Pro stay in the navigation only.
    expect(within(menu).queryByRole("menuitem", { name: /Settings|Pro/ })).toBeNull();
  });

  it("shows one account menu per screen: the sidebar footer from 721px, the top bar's avatar on phones", () => {
    expect(css).toMatch(/@media \(min-width: 721px\) \{\s*\.ltb__end \.ltb__me \{ display: none; \}/);
    expect(css).toMatch(/\.ls__side :is\(\.lsb__who, \.lsb__selector\) \{ display: none; \}/);
  });

  it("collapses to the icon rail and expands again by button, kept on this device", () => {
    renderShell();
    fireEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    expect(document.documentElement.hasAttribute(RAIL_ATTRIBUTE)).toBe(true);
    expect(window.localStorage.getItem(SIDEBAR_KEY)).toBe("rail");
    const expand = screen.getByRole("button", { name: "Expand sidebar" });
    expect(expand).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(expand);
    expect(document.documentElement.hasAttribute(RAIL_ATTRIBUTE)).toBe(false);
    expect(window.localStorage.getItem(SIDEBAR_KEY)).toBeNull();
    expect(screen.getByRole("button", { name: "Collapse sidebar" })).toHaveAttribute("aria-expanded", "true");
  });

  it("toggles with the [ key, but not while typing or with a modifier", () => {
    renderShell();
    fireEvent.keyDown(window, { key: "[" });
    expect(document.documentElement.hasAttribute(RAIL_ATTRIBUTE)).toBe(true);
    fireEvent.keyDown(window, { key: "[", metaKey: true });
    expect(document.documentElement.hasAttribute(RAIL_ATTRIBUTE)).toBe(true);
    const field = screen.getByRole("textbox", { name: "Notes field" });
    field.focus();
    fireEvent.keyDown(field, { key: "[" });
    expect(document.documentElement.hasAttribute(RAIL_ATTRIBUTE)).toBe(true);
    fireEvent.keyDown(window, { key: "[" });
    expect(document.documentElement.hasAttribute(RAIL_ATTRIBUTE)).toBe(false);
  });

  it("names the rail's items and account block for its tooltips", () => {
    renderShell();
    const side = sidebar();
    for (const item of LEARNER_NAV_ITEMS.filter((entry) => entry.id !== "pro")) {
      expect(within(side).getByRole("link", { name: new RegExp(`^${item.label}`) })).toHaveAttribute("data-tip", item.label);
    }
    expect(within(side).getByRole("button", { name: /^Account menu/ })).toHaveAttribute("data-tip", "Sample Student");
  });
});
