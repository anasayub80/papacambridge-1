import RootLayout from "@/app/layout";
import { CourseCatalog } from "@/components/courses/course-catalog";
import { BoardSelector } from "@/components/header/board-selector";
import { AppProviders } from "@/components/providers";
import { SearchResults } from "@/components/search/search-results";
import { StoreCatalog } from "@/components/store/catalog";
import { BOARD_STORAGE_KEY } from "@/data/boards";
import { render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useParams: () => ({}),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

/*
 * QA-11 (Phase 1A.QA): layout shift on load. The remembered board is read only after hydration, so
 * the server HTML of the shop, courses and search has no list. Each now renders its board region with
 * `board-view` in every state, which keeps one screen of height, so the footer and notes after it are
 * below the first view and do not move when the list or the board prompt arrives. The header chip's
 * placeholder is a board code's width, and the web font has a metric-matched fallback and a preload.
 */

const SRC = resolve(import.meta.dirname, "..");
const read = (path: string) => readFileSync(resolve(SRC, path), "utf8");
const SITE_CSS = read("app/site.css");
const TOKENS_CSS = read("../../../packages/theme/src/tokens.css");

const REGIONS: { name: string; ui: () => ReactNode; list: RegExp; prompt: RegExp }[] = [
  { name: "the shop", ui: () => <StoreCatalog />, list: /^\d+ products$/, prompt: /one exam board’s products at a time/ },
  { name: "courses", ui: () => <CourseCatalog />, list: /^Courses$/, prompt: /Courses are listed for one exam board at a time/ },
  { name: "search", ui: () => <SearchResults />, list: /^Search results$/, prompt: /Search covers one exam board at a time/ },
];

let style: HTMLStyleElement;
beforeEach(() => {
  style = document.createElement("style");
  style.textContent = SITE_CSS;
  document.head.append(style);
});
afterEach(() => {
  style.remove();
  window.localStorage.clear();
});

describe("board regions keep their height while the board is read (QA-11)", () => {
  it("reserves one screen for the region in the site stylesheet", () => {
    const probe = document.createElement("div");
    probe.className = "board-view";
    document.body.append(probe);
    // jsdom resolves the viewport unit (100svh, or the 100vh fallback) to the window height.
    expect(getComputedStyle(probe).minHeight).toBe(`${window.innerHeight}px`);
    expect(SITE_CSS).toMatch(/\.board-view \{ min-height: 100vh; min-height: 100svh; \}/);
    probe.remove();
  });

  for (const region of REGIONS) {
    it(`${region.name}: the server HTML has the region and a quiet placeholder, never an empty slot`, () => {
      window.localStorage.setItem(BOARD_STORAGE_KEY, "caie");
      // renderToString uses the server snapshot: the board is not known yet, as in the real HTML.
      const html = renderToString(<AppProviders>{region.ui()}</AppProviders>);
      expect(html).toMatch(/class="(store )?board-view"/);
      expect(html).toMatch(/class="bprompt bprompt--pending" aria-hidden="true"/);
    });

    it(`${region.name}: the list (saved board) and the prompt (no board) render inside the same region`, () => {
      window.localStorage.setItem(BOARD_STORAGE_KEY, "caie");
      const withBoard = render(<AppProviders>{region.ui()}</AppProviders>);
      const list = region.name === "the shop" ? screen.getByText(region.list) : screen.getByRole("region", { name: region.list });
      expect(list.closest(".board-view")).not.toBeNull();
      withBoard.unmount();

      window.localStorage.removeItem(BOARD_STORAGE_KEY);
      render(<AppProviders>{region.ui()}</AppProviders>);
      expect(screen.getByText(region.prompt).closest(".board-view")).not.toBeNull();
    });
  }
});

describe("header chip placeholder (QA-11)", () => {
  it("is a four-letter code wide while the board is read", () => {
    window.localStorage.setItem(BOARD_STORAGE_KEY, "caie");
    const html = renderToString(
      <AppProviders>
        <BoardSelector />
      </AppProviders>,
    );
    expect(html).toContain('class="bpick__wait"');
    const probe = document.createElement("span");
    probe.className = "bpick__wait";
    document.body.append(probe);
    const { width, fontSize } = getComputedStyle(probe);
    expect(parseFloat(width) / parseFloat(fontSize)).toBeCloseTo(2.35, 2);
    probe.remove();
  });
});

describe("web font loading (QA-11)", () => {
  it("falls back to a metric-matched Arial for each weight band before the system fonts", () => {
    const stack = TOKENS_CSS.match(/--typeface-sans:\s*([^;]+);/)?.[1] ?? "";
    expect(stack.split(",").map((family) => family.trim().replace(/"/g, ""))).toEqual(
      expect.arrayContaining(["Plus Jakarta Sans Variable", "Plus Jakarta Sans", "Plus Jakarta Sans Fallback"]),
    );
    expect(stack.indexOf("Plus Jakarta Sans Fallback")).toBeLessThan(stack.indexOf("-apple-system"));
    expect(stack.indexOf("Plus Jakarta Sans Fallback")).toBeGreaterThan(stack.indexOf("Plus Jakarta Sans Variable"));

    const faces = [...TOKENS_CSS.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((match) => match[1]!);
    const fallback = faces.filter((face) => face.includes('"Plus Jakarta Sans Fallback"'));
    expect(fallback.map((face) => face.match(/font-weight:\s*([^;]+);/)?.[1])).toEqual(["100 449", "450 549", "550 1000"]);
    for (const face of fallback) {
      expect(face).toMatch(/src: local\("Arial( Bold)?"\)/);
      for (const descriptor of ["size-adjust", "ascent-override", "descent-override", "line-gap-override"]) {
        expect(face).toMatch(new RegExp(`${descriptor}: [\\d.]+%;`));
      }
    }
  });

  it("preloads the Latin font file the stylesheet uses", () => {
    const html = renderToString(
      <RootLayout>
        <p>Page</p>
      </RootLayout>,
    );
    // In the HTML <head> itself: a ReactDOM.preload() hint reached only Next's client payload.
    const head = html.match(/<head>([\s\S]*?)<\/head>/)?.[1] ?? "";
    const link = head.match(/<link[^>]*rel="preload"[^>]*as="font"[^>]*>/)?.[0] ?? "";
    expect(link).toMatch(/as="font"/);
    expect(link).toMatch(/type="font\/woff2"/);
    // Fonts are fetched in CORS mode; the preload must match or the browser downloads the file twice.
    expect(link).toMatch(/crossorigin="(anonymous)?"/i);
    expect(link).toMatch(/plus-jakarta-sans-latin-wght-normal[^"]*\.woff2/);
  });
});
