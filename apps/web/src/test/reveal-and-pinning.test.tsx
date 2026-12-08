import { StudyPacksCarousel } from "@/components/home/study-packs-carousel";
import { RevealObserver } from "@/components/reveal-observer";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useParams: () => ({}),
}));

type Callback = (entries: Partial<IntersectionObserverEntry>[]) => void;

class FakeObserver {
  static instances: FakeObserver[] = [];
  targets: Element[] = [];
  constructor(
    public callback: Callback,
    public options?: IntersectionObserverInit,
  ) {
    FakeObserver.instances.push(this);
  }
  observe(target: Element) {
    this.targets.push(target);
  }
  unobserve(target: Element) {
    this.targets = this.targets.filter((t) => t !== target);
  }
  disconnect() {
    this.targets = [];
  }
}

const realIO = window.IntersectionObserver;
const realMatchMedia = window.matchMedia;

function mockMotion(reduce: boolean, phone = false) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes("reduce") ? reduce : query.includes("max-width: 720px") ? phone : false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}

afterEach(() => {
  window.IntersectionObserver = realIO;
  window.matchMedia = realMatchMedia;
  FakeObserver.instances = [];
  vi.restoreAllMocks();
});

describe("reveal on scroll never hides content while it waits", () => {
  it("has no stylesheet rule that hides a .reveal block before it is revealed", () => {
    const css = readFileSync(resolve(import.meta.dirname, "../app/site.css"), "utf8");
    expect(css).not.toMatch(/\.js\s+\.reveal/);
    for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!selector!.includes(".reveal") || selector!.includes(".is-in")) continue;
      expect(body, selector).not.toMatch(/opacity\s*:\s*0(?!\.\d*[1-9])|visibility\s*:\s*hidden|display\s*:\s*none/);
    }
  });

  it("animates blocks entering from below and leaves blocks already in view alone", () => {
    window.IntersectionObserver = FakeObserver as unknown as typeof IntersectionObserver;
    mockMotion(false);
    render(
      <>
        <div className="reveal" data-testid="below" />
        <div className="reveal" data-testid="in-view" />
        <RevealObserver />
      </>,
    );
    const below = screen.getByTestId("below");
    const inView = screen.getByTestId("in-view");
    // Before anything intersects, both are plain (visible) blocks.
    expect(below.className).toBe("reveal");
    expect(inView.className).toBe("reveal");

    const io = FakeObserver.instances[0]!;
    // It starts the fade just before a block reaches the window, not after it is half visible.
    expect(io.options?.rootMargin).toMatch(/^0px 0px \d+px 0px$/);
    act(() =>
      io.callback([
        { isIntersecting: true, target: below, boundingClientRect: { top: window.innerHeight + 30 } as DOMRect },
        { isIntersecting: true, target: inView, boundingClientRect: { top: 120 } as DOMRect },
      ]),
    );
    expect(below).toHaveClass("is-in");
    expect(inView).toHaveClass("is-shown");
    expect(inView).not.toHaveClass("is-in");
    expect(io.targets).toHaveLength(0);
  });

  it("shows everything at once for reduced motion, without observing", () => {
    window.IntersectionObserver = FakeObserver as unknown as typeof IntersectionObserver;
    mockMotion(true);
    render(
      <>
        <div className="reveal" data-testid="a" />
        <RevealObserver />
      </>,
    );
    expect(screen.getByTestId("a")).toHaveClass("is-shown");
    expect(FakeObserver.instances).toHaveLength(0);
  });
});

describe("pinned study-packs carousel", () => {
  /** Lays the carousel out like a 1200px-wide desktop with six 500px cards, its top at `top()`. */
  function fakeLayout(top: () => number) {
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
      return this.classList.contains("fc") ? 500 : 0;
    });
    vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockImplementation(function (this: HTMLElement) {
      return this.classList.contains("fc") ? [...this.parentElement!.children].indexOf(this) * 516 : 0;
    });
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.classList.contains("hscroll__sticky") ? 800 : 0;
    });
    vi.spyOn(Element.prototype, "clientWidth", "get").mockImplementation(function (this: Element) {
      return this.classList.contains("carousel__track") ? 1200 : 0;
    });
    const rect = Element.prototype.getBoundingClientRect;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      return this.classList.contains("hscroll") ? ({ top: top(), bottom: top() + 800 } as DOMRect) : rect.call(this);
    });
  }

  it("reserves the sideways travel as soon as it can pin, and keeps it while scrolling", async () => {
    mockMotion(false);
    let top = window.innerHeight + 1000;
    fakeLayout(() => top);
    const { container } = render(<StudyPacksCarousel />);
    const pin = container.querySelector<HTMLElement>(".hscroll")!;
    const cards = container.querySelectorAll(".fc").length;
    const padStart = parseFloat(getComputedStyle(container.querySelector(".carousel__track")!).paddingLeft) || 0;
    const travel = (cards - 1) * 516 + 500 + padStart - 1200;
    expect(travel).toBeGreaterThan(0);

    // Reserved before the reader gets near it, so focus or a jump past it lands on its target.
    expect(pin.style.height).toBe(`${800 + travel}px`);

    // Scrolling anywhere never changes the page height.
    for (const next of [window.innerHeight + 100, -400, window.innerHeight + 5000]) {
      top = next;
      fireEvent.scroll(window);
      await new Promise((r) => setTimeout(r, 40));
      expect(pin.style.height).toBe(`${800 + travel}px`);
    }
  });

  it("keeps later content in place when the travel is added while that content is on screen", () => {
    mockMotion(false);
    // The section is above the window (a restored scroll position): its bottom grows with its height.
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
      return this.classList.contains("fc") ? 500 : 0;
    });
    vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockImplementation(function (this: HTMLElement) {
      return this.classList.contains("fc") ? [...this.parentElement!.children].indexOf(this) * 516 : 0;
    });
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.classList.contains("hscroll__sticky") ? 800 : 0;
    });
    vi.spyOn(Element.prototype, "clientWidth", "get").mockImplementation(function (this: Element) {
      return this.classList.contains("carousel__track") ? 1200 : 0;
    });
    const rect = Element.prototype.getBoundingClientRect;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      if (!this.classList.contains("hscroll")) return rect.call(this);
      const h = parseFloat((this as HTMLElement).style.height) || 800;
      return { top: -3000, bottom: -3000 + h } as DOMRect;
    });
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    const { container } = render(<StudyPacksCarousel />);
    const pin = container.querySelector<HTMLElement>(".hscroll")!;
    const added = parseFloat(pin.style.height) - 800;
    expect(added).toBeGreaterThan(0);
    expect(scrollTo).toHaveBeenCalledWith({ top: window.scrollY + added, behavior: "instant" });
  });

  it("never pins on phones", async () => {
    mockMotion(false, true);
    fakeLayout(() => 0);
    const { container } = render(<StudyPacksCarousel />);
    fireEvent.scroll(window);
    await new Promise((r) => setTimeout(r, 40));
    expect(container.querySelector<HTMLElement>(".hscroll")!.style.height).toBe("");
  });
});
