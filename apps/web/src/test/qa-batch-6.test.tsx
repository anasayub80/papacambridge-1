import PricingPage from "@/app/pricing/page";
import { McqPicker } from "@/components/mcq/mcq-picker";
import { PaperAnswerWorkspace, type AnswerContext } from "@/components/papers/answer/answer-workspace";
import { AppProviders } from "@/components/providers";
import { BOARD_STORAGE_KEY } from "@/data/boards";
import { allMcqPapers } from "@/data/mcq/catalog";
import { MATHS_SAMPLE_PAPER } from "@/data/papers/interactive/maths-sample-paper";
import { THEME_STORAGE_KEY } from "@papacambridge/theme";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ search: new URLSearchParams(), path: "/" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => nav.search,
  usePathname: () => nav.path,
}));

/*
 * Phase 1A.QA correction batch 6 (owner, 15 Dec 2026, from the final public website regression):
 * QA-44 and QA-45, layout shift on `/mcq` and Answer online; QA-46, link contrast on the plans band;
 * QA-47, the plans page's heading order. The real components are rendered and, for colours, the real
 * token and route stylesheets are loaded, so each value is the one the cascade gives the element.
 */

const SRC = resolve(import.meta.dirname, "..");
const read = (path: string) => readFileSync(resolve(SRC, path), "utf8");
/** Route sheets wrap their rules in `@layer components { … }`: unwrap it so jsdom applies them. */
const unlayer = (css: string) => css.replace(/@layer [\w\s,-]+;/g, "").replace(/@layer [\w-]+\s*\{([\s\S]*)\}\s*$/, "$1");
const ANSWER_CSS = read("app/boards/[board]/[qualification]/[subject]/past-papers/[item]/answer/answer.css");

let styles: HTMLStyleElement[] = [];
function loadSheets(...sheets: string[]) {
  styles = sheets.map((css) => {
    const style = document.createElement("style");
    style.textContent = css;
    document.head.appendChild(style);
    return style;
  });
}

beforeEach(() => {
  nav.search = new URLSearchParams();
  nav.path = "/";
  vi.stubEnv("PC_FIXTURES", "0");
});

afterEach(() => {
  for (const style of styles) style.remove();
  styles = [];
  window.localStorage.clear();
  window.sessionStorage.clear();
  delete document.documentElement.dataset.theme;
  delete document.documentElement.dataset.themePreference;
  vi.unstubAllEnvs();
});

const renderUi = (ui: ReactNode) => render(<AppProviders>{ui}</AppProviders>);

describe("/mcq keeps the picker's space while the board is read (QA-44)", () => {
  const picker = () => <McqPicker papers={allMcqPapers()} />;

  it("server HTML: the picker is a one-screen board region with the prompt's quiet placeholder", () => {
    window.localStorage.setItem(BOARD_STORAGE_KEY, "caie");
    // renderToString uses the server snapshot: the board is not known yet, as in the real HTML.
    const html = renderToString(<AppProviders>{picker()}</AppProviders>);
    expect(html).toMatch(/^<div class="pg__block board-view">/);
    expect(html).toContain('class="bprompt bprompt--pending" aria-hidden="true"');
    // The empty, heightless slot that let the sections below jump is gone.
    expect(html).not.toContain("mq-pick");
  });

  it("the paper list (saved board) and the prompt (no board) render inside the same region", () => {
    window.localStorage.setItem(BOARD_STORAGE_KEY, "caie");
    const withBoard = renderUi(picker());
    expect(screen.getByRole("heading", { level: 2, name: "Choose a paper" }).closest(".board-view")).not.toBeNull();
    withBoard.unmount();

    window.localStorage.removeItem(BOARD_STORAGE_KEY);
    renderUi(picker());
    expect(screen.getByText(/Multiple-choice papers are listed for one exam board at a time\./).closest(".board-view")).not.toBeNull();
  });

  it("a keyboard choice in its prompt moves focus to the list's heading (QA-38); a pointer choice does not", () => {
    const first = renderUi(picker());
    const chip = within(screen.getByRole("radiogroup", { name: "Exam board" })).getByRole("radio", { name: "CAIE" });
    chip.focus();
    fireEvent.click(chip, { detail: 0 });
    const heading = screen.getByRole("heading", { level: 2, name: "Choose a paper" });
    expect(heading).toHaveFocus();
    expect(window.localStorage.getItem(BOARD_STORAGE_KEY)).toBe("caie");
    first.unmount();

    window.localStorage.clear();
    renderUi(picker());
    fireEvent.click(within(screen.getByRole("radiogroup", { name: "Exam board" })).getByRole("radio", { name: "CAIE" }), { detail: 1 });
    expect(screen.getByRole("heading", { level: 2, name: "Choose a paper" })).not.toHaveFocus();
  });
});

describe("Answer online's loading state has the workspace's shape (QA-45)", () => {
  const CTX: AnswerContext = {
    subjectLabel: "Mathematics 0580",
    paperLabel: "May/June 2025 · Paper 4 · Variant 2",
    readerHref: "/boards/caie/igcse/mathematics-0580/past-papers/2025-mj-42",
    backHref: "/boards/caie/igcse/mathematics-0580/past-papers/2025-mj-42",
    backLabel: "the paper",
    progressHref: "/learn/subjects/caie/igcse/mathematics-0580/progress",
  };
  const workspace = () => (
    <AppProviders>
      <PaperAnswerWorkspace paper={MATHS_SAMPLE_PAPER} ctx={CTX} attemptParam={null} partParam={null} />
    </AppProviders>
  );

  it("renders the body, the parts column and the answer column before the saved answers are read", () => {
    const host = document.createElement("div");
    // The server snapshot: not hydrated, so this is the loading state the browser paints first.
    host.innerHTML = renderToString(workspace());
    const root = host.querySelector(".ws.pa")!;
    expect(root).toHaveAttribute("aria-busy", "true");
    expect(root.querySelector(":scope > header")).toHaveClass("ws-head", "pa-head");
    const body = root.querySelector(":scope > .ws-body.pa-body")!;
    expect(body).not.toBeNull();
    const nav = body.querySelector(":scope > .pa-nav.pa-loading__nav")!;
    expect(nav).toHaveAttribute("aria-hidden", "true");
    const column = body.querySelector(":scope > .pa-main > .pa-col.pa-loading")!;
    expect(column).toHaveAttribute("role", "status");
    expect(column.textContent).toContain("Loading your answers…");
  });

  it("puts the answers in the same body and column once they are read", () => {
    render(workspace());
    const column = document.querySelector(".ws.pa > .ws-body.pa-body > .pa-main > .pa-col");
    expect(column).not.toBeNull();
    expect(document.querySelector(".pa-loading")).toBeNull();
  });

  it("shows the parts placeholder only where the real parts column appears, and sizes the column like the real one", () => {
    const breakpoint = read("components/papers/answer/answer-workspace.tsx").match(/const wide = useMedia\("\(min-width: (\d+)px\)"\)/)?.[1];
    expect(breakpoint).toBe("1061");
    expect(ANSWER_CSS).toMatch(/\.pa-loading__nav \{ display: none; \}/);
    expect(ANSWER_CSS).toMatch(new RegExp(`@media \\(min-width: ${breakpoint}px\\) \\{\\s*\\.pa-loading__nav \\{ display: block; \\}`));
    // Width and padding come from `.pa-col`, never a width of the loading box's own.
    const loading = ANSWER_CSS.match(/\.pa-loading \{([^}]*)\}/)?.[1] ?? "";
    expect(loading).not.toMatch(/width|margin|padding/);
  });
});

/** WCAG 2.2 relative luminance and contrast ratio of two rgb() colours. */
function rgb(value: string): number[] {
  const parts = value.match(/[\d.]+/g)?.map(Number);
  if (!parts || parts.length < 3) throw new Error(`Not an rgb() colour: "${value}"`);
  return parts;
}
function luminance([r, g, b]: number[]): number {
  const linear = (channel: number) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r!) + 0.7152 * linear(g!) + 0.0722 * linear(b!);
}
function ratio(foreground: string, background: string): number {
  const [a, b] = [luminance(rgb(foreground)), luminance(rgb(background))];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
/** The colour behind an element: the nearest ancestor with an opaque background. */
function backdrop(element: Element): string {
  for (let node: Element | null = element; node; node = node.parentElement) {
    const background = getComputedStyle(node).backgroundColor;
    if (background && background !== "transparent" && (rgb(background)[3] ?? 1) > 0) return background;
  }
  return "rgb(255, 255, 255)";
}

const PLAN_BAND = "rgb(238, 243, 251)"; // #eef3fb, --plan-band (light)
const DARK_PLAN_BAND = "rgb(10, 10, 10)"; // #0a0a0a, --plan-band (dark)
const DEEP_BLUE = "rgb(0, 76, 168)"; // #004ca8, --accent-deep-text (light)
const ACCENT = "rgb(0, 112, 243)"; // #0070f3, --accent-text (light)
const DARK_TEXT = "rgb(236, 236, 236)"; // #ececec, both tokens in dark mode

describe("links on the plans band meet AA contrast (QA-46)", () => {
  function renderPricing(search: string, theme: "light" | "dark") {
    loadSheets(
      "button { background-color: transparent; }",
      read("../../../packages/theme/src/tokens.css"),
      read("app/site.css"),
      unlayer(read("app/pricing/pricing.css")),
    );
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    window.localStorage.setItem(BOARD_STORAGE_KEY, "caie");
    nav.search = new URLSearchParams(search);
    nav.path = "/pricing";
    return renderUi(<PricingPage />);
  }
  const bandLinks = () => [screen.getByRole("link", { name: /Compare all features/ }), screen.getByRole("link", { name: "bought one at a time" })];

  it("light: “Compare all features” and “bought one at a time” are the deep blue on the band, 4.5:1 or more", () => {
    renderPricing("level=igcse", "light");
    expect(document.documentElement.dataset.theme).toBe("light");
    for (const link of bandLinks()) {
      expect(backdrop(link)).toBe(PLAN_BAND);
      const { color } = getComputedStyle(link);
      expect(color).toBe(DEEP_BLUE);
      expect(ratio(color, PLAN_BAND)).toBeGreaterThanOrEqual(4.5);
      // The accent the links had is under AA on this band.
      expect(ratio(ACCENT, PLAN_BAND)).toBeLessThan(4.5);
    }
  });

  it("dark: unchanged, the neutral text on the dark band", () => {
    renderPricing("level=igcse", "dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
    for (const link of bandLinks()) {
      expect(backdrop(link)).toBe(DARK_PLAN_BAND);
      expect(getComputedStyle(link).color).toBe(DARK_TEXT);
      expect(ratio(DARK_TEXT, DARK_PLAN_BAND)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("the step 3 terms links stay the accent on the white summary card, where it passes", () => {
    renderPricing("level=igcse&plan=plus&step=review", "light");
    const terms = screen.getByRole("link", { name: "Terms of use" });
    const background = backdrop(terms);
    expect(background).toBe("rgb(255, 255, 255)");
    expect(getComputedStyle(terms).color).toBe(ACCENT);
    expect(ratio(ACCENT, background)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("the plans page's headings go down one level at a time (QA-47)", () => {
  const levels = () => [...document.querySelectorAll("h1, h2, h3, h4, h5, h6")].map((heading) => Number(heading.tagName[1]));
  const skips = (list: number[]) => list.filter((level, index) => index > 0 && level > list[index - 1]! + 1);

  for (const [step, search] of [
    ["step 1", "level=igcse"],
    ["step 2", "level=igcse&plan=pro&step=add-ons"],
    ["step 3", "level=igcse&plan=plus&step=review"],
  ] as const) {
    it(`${step}: no skipped level`, () => {
      window.localStorage.setItem(BOARD_STORAGE_KEY, "caie");
      nav.search = new URLSearchParams(search);
      nav.path = "/pricing";
      renderUi(<PricingPage />);
      const list = levels();
      expect(list[0]).toBe(1);
      expect(skips(list)).toEqual([]);
    });
  }

  it("names each plan with a level-2 heading under the page's h1, adding no visible heading", () => {
    window.localStorage.setItem(BOARD_STORAGE_KEY, "caie");
    nav.search = new URLSearchParams("level=igcse");
    nav.path = "/pricing";
    renderUi(<PricingPage />);
    const cards = [...document.querySelectorAll<HTMLElement>(".spc-card[data-plan]")];
    expect(cards.map((card) => within(card).getByRole("heading", { level: 2 }).textContent)).toEqual(["Go", "Plus", "Pro", "Ultra"]);
    expect(screen.queryByRole("heading", { name: /Choose your Student Plan/ })).toBeNull();
  });
});
