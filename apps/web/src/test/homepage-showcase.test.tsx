import { HeroSection } from "@/components/home/hero-section";
import { SLIDE_MS, showcaseMedia, stepAt } from "@/components/home/feature-showcase";
import { SHOWCASE, SHOWCASE_DISCLOSURE } from "@/components/home/showcase-data";
import { AppProviders } from "@/components/providers";
import { THEME_STORAGE_KEY } from "@papacambridge/theme";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * The homepage feature showcase (owner brief, 17 Dec 2026): the hero's five tiles are captures of
 * implemented features, and each opens its own demo (a desktop video, or phone screens on phones
 * and portrait tablets) with step controls, play and pause, and an honest disclosure.
 */

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useParams: () => ({}),
}));

const PUBLIC = join(__dirname, "..", "..", "public");
const LABELS = ["Past paper finder", "Past paper viewer", "Answer online", "MCQ solver", "Video courses"];
const realMatchMedia = window.matchMedia;

/** Media queries that match: "reduce" for reduced motion, "720px" for a phone-sized window. */
function mockMedia(...matching: string[]) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: matching.some((m) => query.includes(m)),
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}

function renderHero(theme: "light" | "dark" = "light") {
  window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  return render(
    <AppProviders>
      <HeroSection />
    </AppProviders>,
  );
}

const tile = (label: string) => screen.getByRole("button", { name: `View feature demo: ${label}` });
const stepText = (dialog: HTMLElement) => dialog.querySelector(".gx__step")?.textContent?.replace(/\s+/g, " ").trim();

beforeEach(() => {
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
});

afterEach(() => {
  window.matchMedia = realMatchMedia;
  vi.restoreAllMocks();
});

describe("homepage feature showcase", () => {
  it("shows five implemented features as tiles after the search, with light hero media only", () => {
    const { container } = renderHero();
    const tiles = screen.getAllByRole("button", { name: /^View feature demo:/ });
    expect(tiles.map((t) => t.getAttribute("aria-label"))).toEqual(LABELS.map((l) => `View feature demo: ${l}`));
    const search = screen.getByRole("combobox", { name: /search subjects, syllabus codes/i });
    for (const t of tiles) {
      expect(t).toHaveAttribute("aria-haspopup", "dialog");
      expect(search.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    // Each tile holds one capture per theme (CSS shows the active one; the hidden one is never
    // fetched): lazy, low priority, AVIF first, sized for the tile.
    for (const feature of SHOWCASE) {
      const t = tile(feature.label);
      expect(t.querySelector(".pv__tag")?.textContent).toBe("Prototype");
      expect(t.querySelector(".pv__url")?.textContent).toContain(feature.path);
      const pictures = [...t.querySelectorAll("picture")];
      expect(pictures.map((p) => p.className)).toEqual(["art art--light", "art art--dark"]);
      for (const [i, theme] of (["light", "dark"] as const).entries()) {
        const img = pictures[i]!.querySelector("img")!;
        expect(img).toHaveAttribute("src", showcaseMedia.thumb(feature.id, theme, 640, "webp"));
        expect(img).toHaveAttribute("loading", "lazy");
        expect(img).toHaveAttribute("fetchpriority", "low");
        expect(img).toHaveAttribute("alt", "");
        expect(pictures[i]!.querySelector('source[type="image/avif"]')?.getAttribute("srcset")).toBe(
          [400, 640, 960].map((w) => `${showcaseMedia.thumb(feature.id, theme, w, "avif")} ${w}w`).join(", "),
        );
      }
    }
    // Before a demo opens, the page holds no video, poster or phone screen.
    expect(container.querySelector("video")).toBeNull();
    expect(container.innerHTML).not.toMatch(/demo-(light|dark)\.mp4|poster-|phone-(light|dark)/);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens each tile on its own demo with its title, description and disclosure", () => {
    renderHero();
    for (const feature of SHOWCASE) {
      fireEvent.click(tile(feature.label));
      const dialog = screen.getByRole("dialog", { name: "Feature demos" });
      expect(dialog).toHaveAttribute("aria-describedby", "gx-caption");
      const caption = dialog.querySelector("#gx-caption")!;
      expect(caption.querySelector("b")?.textContent).toBe(feature.label);
      expect(caption).toHaveTextContent(feature.description);
      expect(caption).toHaveTextContent(SHOWCASE_DISCLOSURE);
      expect(stepText(dialog)).toBe(`Step 1 of ${feature.steps.length} · ${feature.steps[0]}`);
      const video = dialog.querySelector("video")!;
      expect(video).toHaveAttribute("src", showcaseMedia.video(feature.id, "light"));
      expect(video).toHaveAttribute("poster", showcaseMedia.poster(feature.id, "light"));
      expect(video.muted).toBe(true);
      expect(video).toHaveAttribute("aria-hidden", "true");
      fireEvent.keyDown(dialog, { key: "Escape" });
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(tile(feature.label)).toHaveFocus();
    }
  });

  it("loads only the dark theme's media in dark mode", () => {
    renderHero("dark");
    fireEvent.click(tile("MCQ solver"));
    const dialog = screen.getByRole("dialog", { name: "Feature demos" });
    const video = dialog.querySelector("video")!;
    expect(video).toHaveAttribute("src", "/showcase/mcq/demo-dark.mp4");
    expect(video).toHaveAttribute("poster", "/showcase/mcq/poster-dark.webp");
    expect(dialog.innerHTML).not.toMatch(/-light/);
  });

  it("plays by itself, pauses and resumes from the button or the space bar", () => {
    renderHero();
    fireEvent.click(tile("Answer online"));
    const dialog = screen.getByRole("dialog", { name: "Feature demos" });
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
    // While it plays, the step caption is not announced on every change.
    expect(dialog.querySelector(".gx__step")).toHaveAttribute("aria-live", "off");
    fireEvent.click(within(dialog).getByRole("button", { name: "Pause demo" }));
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    expect(dialog.querySelector(".gx__step")).toHaveAttribute("aria-live", "polite");
    fireEvent.keyDown(dialog, { key: " " });
    expect(within(dialog).getByRole("button", { name: "Pause demo" })).toBeInTheDocument();
  });

  it("moves through steps with the buttons, segments and arrow keys, then on to the next feature", () => {
    mockMedia("reduce");
    renderHero();
    fireEvent.click(tile("Past paper viewer"));
    const dialog = screen.getByRole("dialog", { name: "Feature demos" });
    const viewer = SHOWCASE.find((f) => f.id === "viewer")!;
    const segments = within(dialog).getAllByRole("button", { name: /^Step \d of 5:/ });
    expect(segments.map((s) => s.getAttribute("aria-label"))).toEqual(viewer.steps.map((s, i) => `Step ${i + 1} of 5: ${s}`));
    expect(segments[0]).toHaveAttribute("aria-current", "step");

    fireEvent.click(within(dialog).getByRole("button", { name: "Next step" }));
    expect(stepText(dialog)).toBe(`Step 2 of 5 · ${viewer.steps[1]}`);
    fireEvent.keyDown(dialog, { key: "ArrowRight" });
    expect(stepText(dialog)).toBe(`Step 3 of 5 · ${viewer.steps[2]}`);
    fireEvent.keyDown(dialog, { key: "ArrowLeft" });
    expect(stepText(dialog)).toBe(`Step 2 of 5 · ${viewer.steps[1]}`);
    fireEvent.click(segments[4]!);
    expect(within(dialog).getByRole("button", { name: /^Step 5 of 5:/ })).toHaveAttribute("aria-current", "step");
    expect(within(dialog).getByRole("button", { name: /^Step 1 of 5:/ }).className).toContain("is-done");

    // Past the last step comes the next feature's first; before the first, the previous one's last.
    fireEvent.click(within(dialog).getByRole("button", { name: "Next step" }));
    expect(dialog.querySelector("#gx-caption b")?.textContent).toBe("Answer online");
    expect(within(dialog).getByText("3 / 5")).toBeInTheDocument();
    expect(stepText(dialog)).toMatch(/^Step 1 of 5 · Write your working$/);
    fireEvent.click(within(dialog).getByRole("button", { name: "Previous step" }));
    expect(dialog.querySelector("#gx-caption b")?.textContent).toBe("Past paper viewer");
    expect(stepText(dialog)).toBe(`Step 5 of 5 · ${viewer.steps[4]}`);
    // The feature pill moves between features directly.
    fireEvent.click(within(dialog).getByRole("button", { name: "Previous feature" }));
    expect(dialog.querySelector("#gx-caption b")?.textContent).toBe("Past paper finder");
    expect(within(dialog).getByText("1 / 5")).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("button", { name: "Close feature demo" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(tile("Past paper finder")).toHaveFocus();
  });

  it("starts paused with reduced motion and never autoplays", () => {
    mockMedia("reduce");
    renderHero();
    fireEvent.click(tile("Video courses"));
    const dialog = screen.getByRole("dialog", { name: "Feature demos" });
    expect(within(dialog).getByRole("button", { name: "Play demo" })).toBeInTheDocument();
    expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled();
    expect(dialog.querySelector("video")).not.toHaveAttribute("autoplay");
  });

  it("shows phone screens one step at a time on phones, advancing on a timer only while playing", () => {
    mockMedia("720px");
    renderHero();
    fireEvent.click(tile("MCQ solver"));
    const dialog = screen.getByRole("dialog", { name: "Feature demos" });
    expect(dialog.querySelector("video")).toBeNull();
    expect(dialog.querySelector(".gx__slide")).toHaveAttribute("src", showcaseMedia.slide("mcq", "light", 0));
    const fill = () => dialog.querySelector(".gx__seg.is-on .gx__seg-fill") as HTMLElement;
    expect(fill().style.animationDuration).toBe(`${SLIDE_MS}ms`);
    expect(fill().style.animationPlayState).toBe("running");
    // jsdom has no AnimationEvent, so React listens for the prefixed name there; browsers send
    // the plain one. Either way, the end of the timed fill moves the slideshow on.
    act(() => {
      fireEvent(fill(), new Event(typeof AnimationEvent === "undefined" ? "webkitAnimationEnd" : "animationend", { bubbles: true }));
    });
    expect(dialog.querySelector(".gx__slide")).toHaveAttribute("src", showcaseMedia.slide("mcq", "light", 1));
    fireEvent.click(within(dialog).getByRole("button", { name: "Pause demo" }));
    expect(fill().style.animationPlayState).toBe("paused");
    fireEvent.click(within(dialog).getByRole("button", { name: "Next step" }));
    expect(dialog.querySelector(".gx__slide")).toHaveAttribute("src", showcaseMedia.slide("mcq", "light", 2));
  });

  it("falls back to the phone screens when a video cannot load", () => {
    renderHero();
    fireEvent.click(tile("Past paper finder"));
    const dialog = screen.getByRole("dialog", { name: "Feature demos" });
    fireEvent.error(dialog.querySelector("video")!);
    expect(dialog.querySelector("video")).toBeNull();
    expect(dialog.querySelector(".gx__slide")).toHaveAttribute("src", showcaseMedia.slide("finder", "light", 0));
  });
});

describe("feature showcase media", () => {
  it("has a step caption and measured, ordered timings for every step in both themes", () => {
    expect(SHOWCASE.map((f) => f.id)).toEqual(["finder", "viewer", "answer", "mcq", "course"]);
    for (const feature of SHOWCASE) {
      for (const theme of ["light", "dark"] as const) {
        const { duration, steps } = feature.timing[theme];
        expect(steps).toHaveLength(feature.steps.length);
        let last = -1;
        for (const s of steps) {
          expect(s.start).toBeGreaterThan(last);
          expect(s.still).toBeGreaterThanOrEqual(s.start);
          expect(s.still).toBeLessThan(duration);
          last = s.start;
        }
        // A time inside each step maps back to that step.
        steps.forEach((s, i) => expect(stepAt(feature, theme, s.still).step).toBe(i));
      }
    }
  });

  it("ships every file the showcase points at, within its size budget", () => {
    const kb = (file: string) => statSync(join(PUBLIC, file)).size / 1024;
    for (const feature of SHOWCASE) {
      for (const theme of ["light", "dark"] as const) {
        for (const w of [400, 640, 960]) {
          for (const ext of ["avif", "webp"] as const) {
            const file = showcaseMedia.thumb(feature.id, theme, w, ext);
            expect(existsSync(join(PUBLIC, file)), file).toBe(true);
            // The hero stays light: a tile's image is at most 70 KB even at its largest.
            expect(kb(file), file).toBeLessThanOrEqual(70);
          }
        }
        expect(kb(showcaseMedia.video(feature.id, theme)), feature.id).toBeLessThanOrEqual(3 * 1024);
        expect(kb(showcaseMedia.poster(feature.id, theme))).toBeLessThanOrEqual(200);
        feature.steps.forEach((_, i) => {
          const slide = showcaseMedia.slide(feature.id, theme, i);
          expect(existsSync(join(PUBLIC, slide)), slide).toBe(true);
          expect(kb(slide), slide).toBeLessThanOrEqual(200);
        });
        expect(existsSync(join(PUBLIC, showcaseMedia.slide(feature.id, theme, feature.steps.length)))).toBe(false);
      }
    }
  });
});
