import { CoursesBand } from "@/components/home/home-bands";
import { PricingFaq } from "@/components/pricing/pricing-faq";
import { AppProviders } from "@/components/providers";
import { THEME_STORAGE_KEY } from "@papacambridge/theme";
import { render, screen } from "@testing-library/react";
import Link from "next/link";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useParams: () => ({}),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

/*
 * QA-10 (Phase 1A.QA): accent text on the grey section surface. The real token and site stylesheets
 * are loaded into the page and the real components are rendered, so each colour below is the one the
 * cascade gives the element (jsdom resolves custom properties), measured with the WCAG 2.2 formula.
 */

const SRC = resolve(import.meta.dirname, "..");
const read = (path: string) => readFileSync(path, "utf8");
/** Route sheets wrap their rules in `@layer components { … }`: unwrap it so jsdom applies them. */
const unlayer = (css: string) => css.replace(/@layer [\w\s,-]+;/g, "").replace(/@layer [\w-]+\s*\{([\s\S]*)\}\s*$/, "$1");
const SHEETS = [
  // Tailwind's preflight (globals.css) clears the browser's default button background; jsdom can't
  // load Tailwind, so its one rule that matters here stands in for it.
  "button { background-color: transparent; }",
  read(resolve(SRC, "../../../packages/theme/src/tokens.css")),
  read(resolve(SRC, "app/site.css")),
  unlayer(read(resolve(SRC, "app/pricing/pricing.css"))),
];

function rgb(value: string): [number, number, number, number] {
  const parts = value.match(/[\d.]+/g)?.map(Number);
  if (!parts || parts.length < 3) throw new Error(`Not an rgb() colour: "${value}"`);
  return [parts[0]!, parts[1]!, parts[2]!, parts[3] ?? 1];
}

/** WCAG 2.2 relative luminance of an sRGB colour. */
function luminance([r, g, b]: readonly number[]): number {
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

/** The colour behind an element: its own background, else the nearest ancestor's, else the page's. */
function backdrop(element: Element): string {
  for (let node: Element | null = element; node; node = node.parentElement) {
    const background = getComputedStyle(node).backgroundColor;
    if (background && rgb(background)[3] > 0 && background !== "transparent") return background;
  }
  return getComputedStyle(document.documentElement).getPropertyValue("--bg").trim() === "#000000" ? "rgb(0, 0, 0)" : "rgb(255, 255, 255)";
}

/** What a declared colour (a token, a var() chain) resolves to at an element. */
function resolveAt(element: Element, value: string): string {
  const probe = document.createElement("span");
  probe.style.color = value;
  element.appendChild(probe);
  const colour = getComputedStyle(probe).color;
  probe.remove();
  return colour;
}

const STATE = /:(hover|focus-visible|focus-within|focus|active)\b|\[(aria-(pressed|expanded|current|checked|selected)|data-open)[^\]]*\]/g;

/** Rules that restyle an element in a hover, focus, active, open or selected state, and their colours. */
function stateColours(element: Element): { selector: string; color?: string; background?: string }[] {
  const found: { selector: string; color?: string; background?: string }[] = [];
  const visit = (rules: CSSRuleList) => {
    for (const rule of Array.from(rules)) {
      if ("cssRules" in rule && !(rule instanceof CSSStyleRule)) visit((rule as CSSGroupingRule).cssRules);
      if (!(rule instanceof CSSStyleRule)) continue;
      for (const selector of rule.selectorText.split(",").map((part) => part.trim())) {
        if (!selector.match(STATE)) continue;
        const plain = selector.replace(STATE, "").trim();
        let matches = false;
        try {
          matches = plain.length > 0 && element.matches(plain);
        } catch {
          matches = false;
        }
        if (!matches) continue;
        const color = rule.style.getPropertyValue("color");
        const background = rule.style.getPropertyValue("background-color") || rule.style.getPropertyValue("background");
        if (color || background) found.push({ selector, ...(color ? { color } : {}), ...(background ? { background } : {}) });
      }
    }
  };
  for (const sheet of Array.from(document.styleSheets)) visit(sheet.cssRules);
  return found;
}

const DEEP_BLUE = "rgb(0, 76, 168)"; // #004ca8, --accent-deep-text (light)
const ACCENT = "rgb(0, 112, 243)"; // #0070f3, --accent (light)
const GREY = "rgb(248, 249, 250)"; // #f8f9fa, --gray-50 (light)
const DARK_TEXT = "rgb(236, 236, 236)"; // #ececec, --accent-text and --accent-deep-text (dark)
const DARK_GREY = "rgb(28, 28, 28)"; // #1c1c1c, --gray-50 (dark)

let styles: HTMLStyleElement[] = [];

beforeEach(() => {
  styles = SHEETS.map((css) => {
    const style = document.createElement("style");
    style.textContent = css;
    document.head.appendChild(style);
    return style;
  });
  window.localStorage.setItem("pc_selected_board", "caie");
});

afterEach(() => {
  for (const style of styles) style.remove();
  delete document.documentElement.dataset.theme;
  delete document.documentElement.dataset.themePreference;
});

/** The theme as a visitor's choice: the theme provider applies it to the page when it mounts. */
function chooseTheme(theme: "light" | "dark") {
  window.localStorage.setItem(THEME_STORAGE_KEY, theme);
}

function renderBands() {
  return render(
    <AppProviders>
      <CoursesBand />
      <PricingFaq />
      <section data-testid="white-band">
        <Link className="link-arrow" href="/courses">
          On white
        </Link>
        <Link className="btn btn--primary" href="/pricing">
          Primary on white
        </Link>
      </section>
    </AppProviders>,
  );
}

/** The three QA-10 elements: "View all courses", the course-card category labels and "Expand all". */
function affected() {
  const viewAll = screen.getByRole("link", { name: "View all courses" });
  const categories = [...document.querySelectorAll<HTMLElement>("#courses .cc__cat")];
  const expandAll = screen.getByRole("button", { name: "Expand all" });
  return { viewAll, categories, expandAll, all: [viewAll, ...categories, expandAll] };
}

describe("accent text on the grey section surface (QA-10)", () => {
  it("measures what QA-10 found: the accent on the grey surface is under 4.5:1, the deep blue passes", () => {
    expect(ratio(ACCENT, GREY)).toBeCloseTo(4.32, 2);
    expect(ratio(ACCENT, GREY)).toBeLessThan(4.5);
    expect(ratio(DEEP_BLUE, GREY)).toBeCloseTo(7.66, 1);
    expect(ratio(ACCENT, "rgb(255, 255, 255)")).toBeGreaterThanOrEqual(4.5);
  });

  it("light: the three elements are the deep blue on the grey band, at least 4.5:1", () => {
    chooseTheme("light");
    renderBands();
    expect(document.documentElement.dataset.theme).toBe("light");
    const { categories, all } = affected();
    // Only courses in a category are in the row (owner brief, 17 Dec 2026), and their labels are on the band.
    expect(categories.length).toBeGreaterThan(0);
    expect(new Set(categories.map((label) => label.className))).toEqual(new Set(["cc__cat"]));
    for (const element of all) {
      expect(element.closest(".band--soft")).not.toBeNull();
      const { color } = getComputedStyle(element);
      expect(color).toBe(DEEP_BLUE);
      expect(backdrop(element)).toBe(GREY);
      expect(ratio(color, backdrop(element))).toBeGreaterThanOrEqual(4.5);
    }
    // The pricing questions are a grey band too.
    expect(getComputedStyle(document.getElementById("faq")!).backgroundColor).toBe(GREY);
  });

  it("dark: the same elements keep the dark theme's neutral accent text, at least 4.5:1", () => {
    chooseTheme("dark");
    renderBands();
    expect(document.documentElement.dataset.theme).toBe("dark");
    for (const element of affected().all) {
      const { color } = getComputedStyle(element);
      expect(color).toBe(DARK_TEXT);
      expect(backdrop(element)).toBe(DARK_GREY);
      expect(ratio(color, backdrop(element))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("every hover, focus, active, open or selected rule in the two grey bands stays at least 4.5:1, in both themes", () => {
    for (const theme of ["light", "dark"] as const) {
      chooseTheme(theme);
      const view = renderBands();
      const checked: string[] = [];
      for (const element of document.querySelectorAll(".band--soft, .band--soft *")) {
        for (const state of stateColours(element)) {
          const colour = resolveAt(element, state.color ?? getComputedStyle(element).color);
          const behind = state.background ? resolveAt(element, state.background) : backdrop(element);
          expect(ratio(colour, behind), `${theme} ${state.selector}`).toBeGreaterThanOrEqual(4.5);
          checked.push(state.selector);
        }
      }
      // Among them, a hovered course card's title takes the accent text (4.32:1 on the band before QA-10).
      expect(checked).toContain(".cc__link:hover .cc__title");
      // No state rule recolours the three QA-10 elements themselves (hover underlines or moves the arrow),
      // so the colours measured above hold in every state. A rule that adds one is checked above.
      expect(affected().all.flatMap(stateColours)).toEqual([]);
      view.unmount();
    }
  });

  it("leaves the accent unchanged off the grey surface, and the focus ring and filled buttons on it", () => {
    renderBands();
    const white = screen.getByTestId("white-band");
    // No global darkening: the same link style on white is still the accent, and passes there.
    const onWhite = white.querySelector<HTMLElement>(".link-arrow")!;
    expect(getComputedStyle(onWhite).color).toBe(ACCENT);
    expect(ratio(ACCENT, backdrop(onWhite))).toBeGreaterThanOrEqual(4.5);
    // The focus ring is set on the root, so on the band it is still the accent (a 3:1 boundary there).
    const viewAll = screen.getByRole("link", { name: "View all courses" });
    expect(resolveAt(viewAll, "var(--focus)")).toBe(ACCENT);
    expect(ratio(ACCENT, GREY)).toBeGreaterThanOrEqual(3);
  });

  it("keeps primary buttons white on the accent, on the band and off it, and dark text on the dark accent", () => {
    for (const theme of ["light", "dark"] as const) {
      chooseTheme(theme);
      const view = renderBands();
      const outside = screen.getByRole("link", { name: "Primary on white" });
      const inside = document.createElement("a");
      inside.className = "btn btn--primary";
      inside.textContent = "Primary on the band";
      document.getElementById("courses")!.appendChild(inside);
      for (const button of [outside, inside]) {
        const { color, backgroundColor } = getComputedStyle(button);
        expect([color, backgroundColor]).toEqual(theme === "light" ? ["rgb(255, 255, 255)", ACCENT] : ["rgb(4, 21, 41)", "rgb(56, 163, 255)"]);
        expect(ratio(color, backgroundColor)).toBeGreaterThanOrEqual(4.5);
        const hover = resolveAt(button, "var(--accent-hover)");
        expect(ratio(color, hover)).toBeGreaterThanOrEqual(4.5);
      }
      inside.remove();
      view.unmount();
    }
  });
});
