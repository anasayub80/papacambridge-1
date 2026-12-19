import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ParentPlanCheckoutPage from "@/app/parent/children/[child]/plan/checkout/page";
import { ChildOverview } from "@/components/parent/child-overview";
import { ChildPlanPage } from "@/components/parent/child-plan";
import { InvitationPage } from "@/components/parent/invitation";
import { invitationHref } from "@/components/parent/nav-config";
import { guardianNotifications } from "@/components/parent/notifications";
import { NotificationsPage } from "@/components/parent/notifications-page";
import { guardianView, PARENT_PREVIEW_KEY, type GuardianScenario } from "@/components/parent/parent-context";
import { ParentShell } from "@/components/parent/parent-shell";
import { WhatYouSee } from "@/components/parent/parts";
import { PortalHome } from "@/components/parent/portal-home";
import { AppProviders } from "@/components/providers";
import { SAMPLE_FAMILY } from "@/data/parent/sample-family";
import { planReviewFromSearch } from "@/lib/plan-checkout";
import { config as proxyConfig, isMalformedPath, MALFORMED_PARENT_PATH, proxy } from "@/proxy";
import { Checkbox } from "@papacambridge/ui/checkbox";
import { Tabs } from "@papacambridge/ui/tabs";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { NextRequest } from "next/server";
import type { ReactElement, ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ pathname: "/parent", search: "", push: vi.fn(), replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(nav.search),
  usePathname: () => nav.pathname,
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

function preview(scenario: GuardianScenario) {
  window.sessionStorage.setItem(PARENT_PREVIEW_KEY, JSON.stringify({ scenario, sections: "ready" }));
}

function renderPortal(pathname: string, page: ReactNode) {
  nav.pathname = pathname;
  return render(
    <AppProviders>
      <ParentShell>{page}</ParentShell>
    </AppProviders>,
  );
}

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("network disabled in tests"))));
  nav.search = "";
  window.sessionStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const [AISHA, , MAYA] = SAMPLE_FAMILY.children as unknown as [(typeof SAMPLE_FAMILY.children)[0], (typeof SAMPLE_FAMILY.children)[0], (typeof SAMPLE_FAMILY.children)[0]];

/*
 * Phase 1D.7 correction batches C to E (qa/phase-1d7/phase-1d7-report.md §18): one regression check per
 * corrected finding. Layout is checked in the browser (the report's evidence); here, the rules that
 * make it hold.
 */

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const UI = resolve(SRC, "../../../packages/ui/src");
const read = (path: string) => readFileSync(join(SRC, path), "utf8");
const PARENT_CSS = read("components/parent/parent.css");

/** The declarations of the first rule whose selector is exactly `selector`, inside `css`. */
function rule(css: string, selector: string): Record<string, string> {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = css.match(new RegExp(`(?:^|[}\\n])\\s*${escaped}\\s*\\{([^}]*)\\}`));
  if (!match) throw new Error(`no rule ${selector}`);
  return Object.fromEntries(
    match[1]!
      .split(";")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => [part.slice(0, part.indexOf(":")).trim(), part.slice(part.indexOf(":") + 1).trim()]),
  );
}

/** The body of the first `@media (…)` block with this exact condition. */
function media(css: string, condition: string): string {
  const start = css.indexOf(`@media ${condition} {`);
  if (start < 0) throw new Error(`no @media ${condition}`);
  let depth = 0;
  for (let i = css.indexOf("{", start); i < css.length; i++) {
    if (css[i] === "{") depth++;
    if (css[i] === "}" && --depth === 0) return css.slice(css.indexOf("{", start) + 1, i);
  }
  throw new Error("unclosed block");
}

describe("1D.7 batch C: responsive and keyboard", () => {
  it("PQA-005: the switcher's board and level give way before the child's name", () => {
    const name = rule(PARENT_CSS, ".gd-switch__name");
    const context = rule(PARENT_CSS, ".gd-switch__ctx");
    // Both may shrink, the context far sooner, and only the context is allowed to vanish to nothing.
    const shrink = (flex: string) => Number(flex.split(/\s+/)[1]);
    expect(shrink(name.flex!)).toBe(1);
    expect(shrink(context.flex!)).toBeGreaterThanOrEqual(100);
    expect(context["min-width"]).toBe("0");
    expect(context.overflow).toBe("hidden");
    expect(context["text-overflow"]).toBe("ellipsis");
    // Tablets show the name alone (phones already did), and the button's name still carries the board and level.
    expect(media(PARENT_CSS, "(max-width: 880px)")).toMatch(/\.gd-top__sep, \.gd-switch__ctx\s*\{\s*display:\s*none;\s*\}/);
    expect(read("components/parent/child-switcher.tsx")).toContain("aria-label={current ? `${current.name}, ${current.board} ${current.level}, switch child`");
  });

  it("PQA-006: the shared checkbox draws its focus ring (Tailwind 4 needs the outline style named)", () => {
    render(<Checkbox checked={false} onCheckedChange={() => {}} aria-label="New results" />);
    const box = screen.getByRole("checkbox", { name: "New results" });
    const classes = box.className.split(/\s+/);
    expect(classes).toContain("outline-none");
    expect(classes).toEqual(expect.arrayContaining(["focus-visible:outline-2", "focus-visible:outline-solid", "focus-visible:outline-[var(--focus)]"]));
  });

  it("PQA-014: the shared tabs and their open panel, both Tab stops, draw a focus ring (Tailwind 4 needs the outline style named)", () => {
    render(
      <Tabs label="Item" value="one" onValueChange={() => {}} items={[{ value: "one", label: "One" }, { value: "two", label: "Two", count: 7 }]}>
        <p>Panel</p>
      </Tabs>,
    );
    const panel = screen.getByRole("tabpanel");
    // Base UI makes the open panel a Tab stop of its own, so it needs a visible focus as much as the tabs do.
    expect(panel).toHaveAttribute("tabindex", "0");
    for (const stop of [...screen.getAllByRole("tab"), panel]) {
      const classes = stop.className.split(/\s+/);
      expect(classes).toContain("outline-none");
      expect(classes).toEqual(expect.arrayContaining(["focus-visible:outline-2", "focus-visible:outline-solid", "focus-visible:outline-[var(--focus)]"]));
    }
  });

  it("PQA-006 and PQA-014: no shared primitive hides the outline and then asks for a width alone", () => {
    const broken = readdirSync(UI)
      .filter((file) => file.endsWith(".tsx"))
      .filter((file) => {
        const code = readFileSync(join(UI, file), "utf8");
        return /\boutline-none\b/.test(code) && /focus-visible:outline-2\b/.test(code) && !/focus-visible:outline-solid\b/.test(code);
      });
    // Checkbox (PQA-006) and Tabs (PQA-014) had this cause; none may again.
    expect(broken).toEqual([]);
  });
});

describe("1D.7 batch D: copy and polish", () => {
  it("PQA-008: the panel lists the most a guardian can see, all five categories, never as what a child shares", async () => {
    render(<WhatYouSee />);
    expect(screen.getByRole("heading", { level: 2, name: "The most you can see" })).toBeInTheDocument();
    expect(screen.queryByText("Shared with you")).toBeNull();
    const most = within(screen.getByRole("heading", { name: "The most you can see" }).parentElement!).getAllByRole("listitem").map((item) => item.textContent);
    expect(most).toEqual([
      "Their name, exam board, level and subjects",
      expect.stringMatching(/^How their practice is going/),
      expect.stringMatching(/^Mock and practice test results/),
      "Course lessons and videos watched, and topic notes completed",
      expect.stringMatching(/^Which days they studied each week and what they finished/),
    ]);
    // Home, with a child who shares nothing: the child's card says "not shared", the panel doesn't contradict it.
    preview("shares-nothing");
    renderPortal("/parent", <PortalHome />);
    expect(await screen.findAllByText(/not shared/i)).not.toHaveLength(0);
    expect(screen.queryByText("Shared with you")).toBeNull();
  });

  it("PQA-009: an invitation for a child already linked says so before and after, and makes no second link", async () => {
    preview("all-states");
    renderPortal(invitationHref("iv-8d31b6c05e"), <InvitationPage token="iv-8d31b6c05e" />);
    fireEvent.click(await screen.findByRole("button", { name: "Continue" }));
    expect(await screen.findByRole("heading", { level: 1, name: `${MAYA.name} invited you` })).toBeInTheDocument();
    expect(screen.getByText(`You’re already linked to ${MAYA.name}`)).toBeInTheDocument();
    expect(screen.queryByText(/will be added to it/)).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: /parent or guardian/ }));
    fireEvent.click(screen.getByRole("button", { name: "Accept" }));
    expect(await screen.findByRole("heading", { level: 1, name: `You’re already linked to ${MAYA.name}` })).toBeInTheDocument();
    expect(screen.getByText(/Nothing has changed\. You were already linked to Maya, so this invitation didn’t make a second link/)).toBeInTheDocument();
    await waitFor(() => expect(document.title).toMatch(/^You’re already linked/));
    expect(screen.queryByRole("heading", { level: 1, name: `You’re linked to ${MAYA.name}` })).toBeNull();
    expect(screen.getByRole("link", { name: `Go to ${MAYA.name}’s overview` })).toHaveAttribute("href", `/parent/children/${MAYA.id}`);
  });

  it("PQA-011: a purchase reference is its own unbreakable piece, in notifications and on the plan page", async () => {
    const css = rule(PARENT_CSS, ".gd-ref");
    expect(css["white-space"]).toBe("nowrap");
    const links = guardianView(SAMPLE_FAMILY, "two-children");
    const purchase = guardianNotifications({ links, address: SAMPLE_FAMILY.guardian.address, account: SAMPLE_FAMILY.guardian.address, family: SAMPLE_FAMILY }).find((item) => item.kind === "plan-purchase")!;
    expect(purchase.reference).toMatch(/^DEMO-/);
    expect(purchase.body).not.toContain("Reference");

    preview("two-children");
    renderPortal("/parent/notifications", <NotificationsPage />);
    const row = (await screen.findByRole("link", { name: /Your Student Plan purchase for Aisha/ })).closest("li")!;
    expect(row.querySelector(".gd-nt__body")).toHaveTextContent(`${purchase.body} · Reference ${purchase.reference}`);
    expect(row.querySelector(".gd-ref")).toHaveTextContent(purchase.reference!);
  });

  it("PQA-011: the plan page's references sit in the same no-break span", async () => {
    preview("two-children");
    renderPortal(`/parent/children/${AISHA.id}/plan`, <ChildPlanPage linkId={AISHA.id} />);
    const refs = await screen.findAllByText(/^DEMO-/, { selector: ".gd-ref" });
    expect(refs.length).toBeGreaterThan(0);
  });

  it("PQA-017: the parent checkout's way back to the review keeps the whole choice, paper variants (answers) included", async () => {
    const choice = {
      board: "caie",
      level: "igcse",
      plan: "plus",
      subject: "chemistry-0620",
      answers: "variants:v1",
      variants: "caie-igcse-chemistry-0620-predicted-papers~caie-igcse-chemistry-0620-pred-2027-may-jun-v1-pkg-premium",
    };
    const page = (await ParentPlanCheckoutPage({ params: Promise.resolve({ child: "lk-7f3a9c2e" }), searchParams: Promise.resolve(choice) })) as ReactElement<{ changeQuery: string }>;
    const back = new URLSearchParams(page.props.changeQuery);
    expect(back.get("step")).toBe("review");
    // Every key the student's own way back carries for one subject; the board and level are the child's, not the address's.
    const student = new URL(planReviewFromSearch(new URLSearchParams(choice)), "http://localhost").searchParams;
    for (const [key, value] of student) if (key !== "board" && key !== "level") expect([key, back.get(key)]).toEqual([key, value]);
    expect(back.get("answers")).toBe("variants:v1");
  });

  it("PQA-012: an undecodable /parent address goes to the portal's 404 instead of a server error", () => {
    expect(proxyConfig.matcher).toEqual(["/parent", "/parent/:path*"]);
    expect(isMalformedPath("/parent/children/%E0%A4%A/progress")).toBe(true);
    expect(isMalformedPath("/parent/children/lk-7f3a9c2e/progress")).toBe(false);
    expect(isMalformedPath("/parent/children/%25/progress")).toBe(false);
    // A redirect, never a rewrite: a same-origin rewrite onto `[...rest]` still answers 500 under
    // `next start`, because Next.js decodes that route's params from the original path. The server-level
    // check is qa/phase-1d7/scripts/cde-pqa012-server.mjs.
    const bad = proxy(new NextRequest("http://localhost/parent/children/%E0%A4%A/progress?x=1"));
    expect(bad.status).toBe(307);
    expect(bad.headers.get("x-middleware-rewrite")).toBeNull();
    expect(new URL(bad.headers.get("location")!).pathname).toBe(MALFORMED_PARENT_PATH);
    expect(new URL(bad.headers.get("location")!).search).toBe("");
    expect(isMalformedPath(new URL(bad.headers.get("location")!).pathname)).toBe(false);
    const good = proxy(new NextRequest("http://localhost/parent/children/lk-7f3a9c2e"));
    expect(good.headers.get("x-middleware-next")).toBe("1");
    expect(good.headers.get("x-middleware-rewrite")).toBeNull();
    // The proxy stands apart from the app: it imports only next/server.
    expect([...read("proxy.ts").matchAll(/from\s+["']([^"']+)["']/g)].map((m) => m[1])).toEqual(["next/server"]);
  });

  it("PQA-013: the top bar and the page keep their place while the guardian loads", async () => {
    expect(rule(PARENT_CSS, ".gd-top__start")["min-height"]).toBe("40px");
    expect(rule(PARENT_CSS, ".gd-page").display).toBe("flow-root");
    const held = rule(PARENT_CSS, ".gd-nav--held");
    expect(held.height).toBe("calc(var(--gd-nav-h) + 1px)");
    expect(held.position).toBe("static");

    // An unknown child: the row's space stays, empty and hidden, with no section links.
    preview("two-children");
    const view = renderPortal("/parent/children/lk-nope", <ChildOverview linkId="lk-nope" />);
    expect(await screen.findByRole("heading", { level: 1, name: "This isn’t available" })).toBeInTheDocument();
    const hold = view.container.querySelector(".gd-nav--held");
    expect(hold).not.toBeNull();
    expect(hold).toHaveAttribute("aria-hidden", "true");
    expect(hold!.children).toHaveLength(0);
    expect(screen.queryByRole("navigation", { name: /sections/i })).toBeNull();
    view.unmount();

    // A linked child: the real row, and no held one.
    renderPortal(`/parent/children/${AISHA.id}`, <ChildOverview linkId={AISHA.id} />);
    expect(await screen.findByRole("heading", { level: 1, name: AISHA.name })).toBeInTheDocument();
    expect(document.querySelector(".gd-nav--held")).toBeNull();
    expect(document.querySelector(".gd-nav a")).not.toBeNull();
  });
});

describe("1D.7 batch E: PQA-007, the Buy page's gradient prices", () => {
  const PRICING_CSS = read("app/pricing/pricing.css");
  const TOKENS = readFileSync(resolve(SRC, "../../../packages/theme/src/tokens.css"), "utf8");
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const contrast = (a: string, b: string) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi! + 0.05) / (lo! + 0.05);
  };

  it("sizes the shared plan cards from one theme token, so the prices are large text wherever the cards show", () => {
    // Owner decision, 18 Dec 2026: the shared correction, in the centralized theme tokens.
    const k = TOKENS.match(/--plan-type-k:\s*([\d.]+);/)?.[1];
    expect(k).toBeTruthy();
    expect(PARENT_CSS).not.toMatch(/--plan-type-k:/);
    // /pricing's own copy, while it keeps one, can only repeat the token.
    const own = PRICING_CSS.match(/--plan-type-k:\s*([\d.]+);/)?.[1];
    if (own) expect(own).toBe(k);
    // The payment summary's figure is a fixed size, also large text.
    expect(parseFloat(rule(PRICING_CSS, ".spcw-sum__amount")["font-size"]!)).toBeGreaterThanOrEqual(24);
    // Large text (WCAG 1.4.3): 24px, or 18.66px bold. Both price sizes clear 24px at this scale.
    const amount = rule(PRICING_CSS, ".spc-card__amount")["font-size"]!;
    const text = rule(PRICING_CSS, ".spc-card__price[data-text] .spc-card__amount")["font-size"]!;
    for (const size of [amount, text]) {
      const px = Number(size.match(/calc\((\d+)px \* var\(--plan-type-k\)\)/)![1]);
      expect(px * Number(k)).toBeGreaterThanOrEqual(24);
    }
  });

  it("keeps the light gradient's lightest stop at 3:1 or more on white (the large-text minimum)", () => {
    const light = TOKENS.match(/--plan-price-grad:\s*linear-gradient\(90deg,\s*(#[0-9a-f]{6}),\s*(#[0-9a-f]{6})\)/i)!;
    const stops = [light[1]!, light[2]!];
    expect(Math.min(...stops.map((stop) => contrast(stop, "#ffffff")))).toBeGreaterThanOrEqual(3);
  });
});
