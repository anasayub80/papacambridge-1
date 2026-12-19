/**
 * The Parent / Guardian Dashboard landing page (owner brief, 19 Dec 2026), at
 * `/features/parent-guardian-dashboard`: public, server-rendered, premium (a benefit of every Student
 * Plan), with no price, and demonstrating the parent portal with screens RECORDED from its prototype
 * (public code may not load the prototype itself: parent-boundary.test.ts).
 */
import FeaturePage, { generateMetadata } from "@/app/features/[feature]/page";
import ParentGuardianDashboardDemo from "@/components/features/demos/parent-guardian-dashboard-demo";
import { AppProviders } from "@/components/providers";
import { PARENT_GUARDIAN_DASHBOARD_PAGE } from "@/data/features/parent-guardian-dashboard-page";
import { parentGuardianDashboardDemoSetup } from "@/data/features/parent-guardian-dashboard-demo";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/features/parent-guardian-dashboard",
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const SLUG = "parent-guardian-dashboard";
const SRC = resolve(import.meta.dirname, "..");
const PUBLIC = resolve(SRC, "../public");
const params = (feature: string) => ({ params: Promise.resolve({ feature }) }) as Parameters<typeof generateMetadata>[0];

async function renderPage() {
  const page = await FeaturePage(params(SLUG));
  return render(<AppProviders>{page}</AppProviders>);
}

/** The page's visible words: without the structured data's script. */
function visibleText(container: HTMLElement): string {
  const copy = container.cloneNode(true) as HTMLElement;
  copy.querySelectorAll("script").forEach((script) => script.remove());
  return copy.textContent ?? "";
}

/** Every stored key, local and session, so a test can tell the demo wrote none. */
const storedKeys = () => [...Object.keys(window.localStorage).map((key) => `local:${key}`), ...Object.keys(window.sessionStorage).map((key) => `session:${key}`)].sort();

const PRICE = /\$\s?\d|USD|per month|discount|\bunlimited\b|\d+\s?(?:dollars|pounds)/i;

beforeEach(() => {
  window.localStorage.setItem("pc_selected_board", "caie");
});

describe("Parent / Guardian Dashboard landing page", () => {
  it("has its own title, description, canonical address and Open Graph", async () => {
    const meta = await generateMetadata(params(SLUG));
    expect(meta.title).toBe(PARENT_GUARDIAN_DASHBOARD_PAGE.metaTitle);
    expect(String(meta.title).length).toBeLessThanOrEqual(60);
    expect(String(meta.description).length).toBeLessThanOrEqual(160);
    expect(meta.alternates?.canonical).toBe(`/features/${SLUG}`);
    expect(meta.openGraph).toMatchObject({ type: "website", title: meta.title, url: `/features/${SLUG}` });
  });

  it("is one page with one h1 and the brief's sections in order", async () => {
    await renderPage();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1, name: "Your child’s study, shared their way." })).toBeInTheDocument();
    const sections = screen.getAllByRole("heading", { level: 2 }).filter((heading) => heading.id.startsWith("fl-")).map((heading) => heading.textContent);
    expect(sections).toEqual([
      "See the dashboard",
      "Why it helps",
      "How it works",
      "Everything in the dashboard",
      "Included in every Student Plan",
      "Related features",
      // The slash stays with "Parent" when the heading wraps (a no-break space before it).
      "Questions about Parent\u00a0/ Guardian Dashboard",
      "Stay close to their study.",
    ]);
  });

  it("says it is premium, in every Student Plan, from the access rules and the plans, with no price anywhere", async () => {
    const { container } = await renderPage();
    expect(container.querySelector(".fl-hero__eyebrow")).toHaveTextContent("Premium");
    expect(container.querySelector(".fl-hero__access")).toHaveTextContent("Included in Go, Plus, Pro and Ultra");
    const access = screen.getByRole("region", { name: "Included in every Student Plan" });
    expect(within(access).getByText("With a Student Plan", { selector: "dd" })).toBeInTheDocument();
    expect(within(access).getByText("In every plan: Go, Plus, Pro and Ultra")).toBeInTheDocument();
    // Built (as a prototype) and described as the full feature: never "Coming soon".
    expect(visibleText(container)).not.toMatch(/Coming soon|Not available yet/);
    expect(visibleText(container)).not.toMatch(PRICE);
  });

  it("offers the Student Plans (there is no public tool to open) and the demo, on the chosen board", async () => {
    await renderPage();
    await waitFor(() => expect(screen.getAllByRole("link", { name: /^Explore Student Plans/ })[0]).toHaveAttribute("href", "/pricing?board=caie#plans"));
    for (const link of screen.getAllByRole("link", { name: /^Explore Student Plans/ })) expect(link).toHaveAttribute("href", "/pricing?board=caie#plans");
    expect(screen.queryByRole("link", { name: /^Open Parent/ })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See the dashboard" })).toHaveAttribute("href", "#demo");
  });

  it("lists its questions as structured data, and claims no web application or price", async () => {
    const { container } = await renderPage();
    const data = JSON.parse(container.querySelector('script[type="application/ld+json"]')!.textContent!) as Record<string, unknown>[];
    expect(data).toHaveLength(1);
    expect(data[0]).toMatchObject({ "@type": "FAQPage" });
    expect((data[0]!.mainEntity as unknown[]).length).toBe(PARENT_GUARDIAN_DASHBOARD_PAGE.faqs.length);
  });

  it("keeps to the copy rules: sizes, counts and no prices, limits or unapproved claims", () => {
    const page = PARENT_GUARDIAN_DASHBOARD_PAGE;
    expect(page.soon).toBeUndefined();
    for (const line of page.hero.title) expect(line.length).toBeLessThanOrEqual(22);
    expect(page.benefits.items).toHaveLength(3);
    expect(page.steps.items.length).toBeGreaterThanOrEqual(3);
    expect(page.steps.items.length).toBeLessThanOrEqual(4);
    expect(page.capabilities.groups.length).toBeGreaterThanOrEqual(2);
    expect(page.capabilities.groups.length).toBeLessThanOrEqual(4);
    for (const group of page.capabilities.groups) expect(group.items.length, group.title).toBeGreaterThanOrEqual(3);
    for (const group of page.capabilities.groups) expect(group.items.length, group.title).toBeLessThanOrEqual(5);
    expect(page.faqs.length).toBeGreaterThanOrEqual(5);
    expect(page.faqs.length).toBeLessThanOrEqual(6);
    const copy = JSON.stringify(page);
    expect(copy).not.toMatch(PRICE);
    // No open owner decisions stated as rules: code or invitation lifetimes, report periods, a plan the
    // guardian must hold, email notifications (G14, G24, G26, G27); no grade, prediction or comparison.
    expect(copy).not.toMatch(/\b\d+\s?(?:hours?|days?|minutes?|weeks?)\b|24\/7|email(?:s|ed)? you|predicted grade|guarantee|every board|every subject/i);
    expect(copy).toMatch(/never an official, predicted or exam board grade/);
  });

  it("states what stays private as the portal does: never answers, notes or study assistant conversations", () => {
    const privacy = PARENT_GUARDIAN_DASHBOARD_PAGE.faqs.find((faq) => faq.id === "privacy")!.a;
    for (const word of ["answers", "working", "notes", "study assistant conversations", "study plan", "mistakes list", "own purchases", "email", "sign-in", "devices", "any other parent or guardian"]) {
      expect(privacy).toContain(word);
    }
  });
});

describe("the recorded-screens demo", () => {
  const setup = parentGuardianDashboardDemoSetup();

  it("has a light and a dark recording of every screen, desktop and phone, each a small WebP, with alt text and a caption", () => {
    expect(setup.screens.length).toBeGreaterThanOrEqual(4);
    expect(setup.screens.length).toBeLessThanOrEqual(6);
    for (const item of setup.screens) {
      expect(item.alt.length, item.id).toBeGreaterThan(40);
      expect(item.caption, item.id).toMatch(/\.$/);
      expect([item.desktop.width, item.desktop.height, item.phone.width, item.phone.height], item.id).toEqual([1280, 800, 390, 660]);
      for (const src of [item.desktop.light, item.desktop.dark, item.phone.light, item.phone.dark]) {
        expect(src).toMatch(/^\/features\/parent-guardian-dashboard\/[a-z]+(-phone)?-(light|dark)\.webp$/);
        const file = resolve(PUBLIC, `.${src}`);
        expect(statSync(file).size, src).toBeLessThanOrEqual(120 * 1024);
        // A WebP file: "RIFF" … "WEBP".
        const head = readFileSync(file).subarray(0, 12).toString("latin1");
        expect(head.startsWith("RIFF") && head.endsWith("WEBP"), src).toBe(true);
      }
    }
    // Plain, serializable data (it crosses from the server to the client demo).
    expect(JSON.parse(JSON.stringify(setup))).toEqual(setup);
  });

  it("shows one screen at a time in both themes, labelled as a synthetic sample, chosen from tabs", async () => {
    const before = storedKeys();
    render(<ParentGuardianDashboardDemo setup={setup} />);
    expect(screen.getByText("Synthetic sample")).toHaveClass("tag", "tag--amber");
    expect(screen.getByText("Recorded from the PapaCambridge parent prototype with a synthetic sample family")).toBeInTheDocument();
    const list = screen.getByRole("tablist", { name: "Dashboard screens" });
    const tabs = within(list).getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(setup.screens.map((item) => item.label));
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");

    const first = setup.screens[0]!;
    const images = screen.getAllByRole("img", { name: first.alt }) as HTMLImageElement[];
    // One picture per theme, CSS shows the active theme's; both lazy, with their size.
    expect(images.map((image) => image.getAttribute("src"))).toEqual([first.desktop.light, first.desktop.dark]);
    expect(images.map((image) => image.closest("picture")?.className)).toEqual(["art art--light", "art art--dark"]);
    for (const image of images) {
      expect(image).toHaveAttribute("loading", "lazy");
      expect(image).toHaveAttribute("width", String(first.desktop.width));
      expect(image).toHaveAttribute("height", String(first.desktop.height));
    }
    // Phones get the phone recording of the same screen and theme, with its own size.
    const sources = images.map((image) => image.closest("picture")!.querySelector("source")!);
    expect(sources.map((source) => [source.getAttribute("media"), source.getAttribute("srcset"), source.getAttribute("width"), source.getAttribute("height")])).toEqual([
      ["(max-width: 720px)", first.phone.light, "390", "660"],
      ["(max-width: 720px)", first.phone.dark, "390", "660"],
    ]);
    expect(screen.getByText(first.caption)).toBeInTheDocument();
    expect(screen.getByText(`Screen 1 of ${setup.screens.length}`)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();

    // A tab chooses its screen.
    const results = setup.screens.find((item) => item.id === "results")!;
    await act(async () => {
      fireEvent.click(within(list).getByRole("tab", { name: results.label }));
    });
    await waitFor(() => expect(within(list).getByRole("tab", { name: results.label })).toHaveAttribute("aria-selected", "true"));
    expect(screen.getAllByRole("img", { name: results.alt }).map((image) => image.getAttribute("src"))).toEqual([results.desktop.light, results.desktop.dark]);
    expect(screen.getByText(results.caption)).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: first.alt })).not.toBeInTheDocument();

    // Next and Previous step through the screens; Next stops at the last one.
    const at = setup.screens.indexOf(results);
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText(`Screen ${at + 2} of ${setup.screens.length}`)).toBeInTheDocument();
    expect(within(list).getByRole("tab", { name: setup.screens[at + 1]!.label })).toHaveAttribute("aria-selected", "true");
    fireEvent.click(screen.getByRole("button", { name: "Previous" }));
    expect(within(list).getByRole("tab", { name: results.label })).toHaveAttribute("aria-selected", "true");
    for (let step = 0; step < setup.screens.length; step++) fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
    expect(within(list).getAllByRole("tab").at(-1)).toHaveAttribute("aria-selected", "true");

    // The viewer stores nothing, local or session.
    expect(storedKeys()).toEqual(before);
  });

  it("moves between screens with the arrow keys, one Tab stop for the list", async () => {
    render(<ParentGuardianDashboardDemo setup={setup} />);
    const tabs = within(screen.getByRole("tablist", { name: "Dashboard screens" })).getAllByRole("tab");
    expect(tabs.filter((tab) => tab.getAttribute("tabindex") === "0")).toHaveLength(1);
    act(() => tabs[0]!.focus());
    await act(async () => {
      fireEvent.keyDown(tabs[0]!, { key: "ArrowRight" });
    });
    await waitFor(() => expect(tabs[1]).toHaveAttribute("aria-selected", "true"));
    expect(screen.getByText(setup.screens[1]!.caption)).toBeInTheDocument();
  });

  it("never loads the parent prototype or a learner store, and binds no single-letter shortcut", () => {
    const source = readFileSync(resolve(SRC, "components/features/demos/parent-guardian-dashboard-demo.tsx"), "utf8");
    const data = readFileSync(resolve(SRC, "data/features/parent-guardian-dashboard-demo.ts"), "utf8");
    for (const code of [source, data]) {
      expect(code).not.toMatch(/(?:components|data|app)\/parent\/|parent-paths|guardian-links|guardian-invitation/);
      expect(code).not.toMatch(/localStorage|sessionStorage|tab-store|demo-state|attempt-store/);
      expect(code).not.toMatch(/process\.env\.PC_FIXTURES/);
    }
    expect(source).not.toMatch(/addEventListener\(\s*["']key|onKeyDown/);
  });
});
