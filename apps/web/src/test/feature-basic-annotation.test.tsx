/**
 * The Basic Annotation landing page (owner brief, 19 Dec 2026, Phases 4, 5 and 8) at
 * `/features/basic-annotation`: free by the access rules, described only as built, and demonstrating
 * the reader's own annotation toolbar and layer on a synthetic sample, in memory only.
 */
import FeaturePage, { generateMetadata } from "@/app/features/[feature]/page";
import { AppProviders } from "@/components/providers";
import { annotationStore, forgetMemoryAnnotations, MEMORY_KEY_PREFIX, type StrokeAnnotation } from "@/components/workspace/annotations/store";
import { BASIC_ANNOTATION_PAGE } from "@/data/features/basic-annotation-page";
import { FULL_FEATURED_ANNOTATION_PAGE } from "@/data/features/full-featured-annotation-page";
import { MCQ_SOLVER_PAGE } from "@/data/features/mcq-solver-page";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/features/basic-annotation",
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const params = (feature: string) => ({ params: Promise.resolve({ feature }) }) as Parameters<typeof generateMetadata>[0];

async function renderPage() {
  const page = await FeaturePage(params("basic-annotation"));
  return render(<AppProviders>{page}</AppProviders>);
}

/** The page's visible words: without the structured data's script. */
function visibleText(container: HTMLElement): string {
  const copy = container.cloneNode(true) as HTMLElement;
  copy.querySelectorAll("script").forEach((script) => script.remove());
  return copy.textContent ?? "";
}

/** The demo, once its code and toolbar have loaded. */
async function openDemo() {
  const region = screen.getByRole("region", { name: "Try annotating" });
  await waitFor(() => expect(within(region).getByRole("toolbar", { name: "Annotation tools" })).toBeInTheDocument(), { timeout: 20_000 });
  return within(region);
}

/** A page's drawing surface, laid out as the 480 × 600 point page at 1:1 (jsdom has no layout). */
function ink(page: HTMLElement): SVGSVGElement {
  const svg = page.querySelector<SVGSVGElement>(".annot__ink")!;
  svg.getBoundingClientRect = () => ({ left: 0, top: 0, right: 480, bottom: 600, width: 480, height: 600, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
  svg.setPointerCapture = () => {};
  return svg;
}

/** One stroke, as a mouse, pen or finger draws it. */
function draw(svg: SVGSVGElement, pointerType: "mouse" | "touch" = "mouse") {
  const at = (clientX: number, clientY: number) => ({ pointerId: 7, isPrimary: true, button: 0, pointerType, clientX, clientY });
  fireEvent.pointerDown(svg, at(100, 100));
  for (const [x, y] of [
    [140, 110],
    [180, 130],
    [220, 150],
  ] as const)
    fireEvent.pointerMove(svg, at(x, y));
  fireEvent.pointerUp(svg, at(220, 150));
}

const annotationKeys = (storage: Storage) => Object.keys(storage).filter((key) => key.startsWith("pc_annotations"));

beforeEach(() => {
  window.localStorage.setItem("pc_selected_board", "caie");
});

describe("Basic Annotation landing page", () => {
  it("has its own title, description, canonical address and Open Graph", async () => {
    const meta = await generateMetadata(params("basic-annotation"));
    expect(meta.title).toBe(BASIC_ANNOTATION_PAGE.metaTitle);
    expect(String(meta.title).length).toBeLessThanOrEqual(60);
    expect(String(meta.description).length).toBeLessThanOrEqual(160);
    expect(meta.alternates?.canonical).toBe("/features/basic-annotation");
    expect(meta.openGraph).toMatchObject({ type: "website", url: "/features/basic-annotation" });
    // Unique among the pages written so far.
    for (const other of [MCQ_SOLVER_PAGE, FULL_FEATURED_ANNOTATION_PAGE]) {
      expect(other.metaTitle).not.toBe(BASIC_ANNOTATION_PAGE.metaTitle);
      expect(other.metaDescription).not.toBe(BASIC_ANNOTATION_PAGE.metaDescription);
    }
  });

  it("is one page with one h1 and the brief's sections in order", async () => {
    await renderPage();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1, name: "Mark up the paper, right on screen." })).toBeInTheDocument();
    const sections = screen.getAllByRole("heading", { level: 2 }).filter((heading) => heading.id.startsWith("fl-")).map((heading) => heading.textContent);
    expect(sections).toEqual([
      "Try annotating",
      "Why annotate here",
      "How it works",
      "What you can do",
      "From reading to notes",
      "Free for everyone",
      "Related features",
      "Questions about Basic Annotation",
      "Open a paper and mark it up.",
    ]);
  });

  it("says it is free for everyone, from the access rules, and shows no price", async () => {
    const { container } = await renderPage();
    expect(container.querySelector(".fl-hero__eyebrow")).toHaveTextContent("Basic Annotation·Free");
    const access = screen.getByRole("region", { name: "Free for everyone" });
    expect(within(access).getByText("Free for everyone", { selector: "dd" })).toBeInTheDocument();
    expect(within(access).getByText("Not a plan benefit")).toBeInTheDocument();
    expect(container.querySelector(".fl-hero__access")).toHaveTextContent(/^Free for everyone$/);
    expect(visibleText(container)).not.toMatch(/\$\s?\d|USD|per month|discount|\bunlimited\b/i);
  });

  it("opens the paper selection on the chosen board, and links its related features", async () => {
    await renderPage();
    await waitFor(() => expect(screen.getAllByRole("link", { name: /^Open Basic Annotation/ })[0]).toHaveAttribute("href", "/boards/caie/past-papers"));
    for (const link of screen.getAllByRole("link", { name: /^Open Basic Annotation/ })) expect(link).toHaveAttribute("href", "/boards/caie/past-papers");
    expect(screen.getByRole("link", { name: "Try annotating" })).toHaveAttribute("href", "#demo");
    const related = within(screen.getByRole("region", { name: "Related features" })).getByRole("list");
    expect(within(related).getByRole("link", { name: /^Full Featured Annotation/ })).toHaveAttribute("href", "/features/full-featured-annotation");
    expect(within(related).getByRole("link", { name: /^Full Featured Annotation/ })).toHaveTextContent("Premium");
  });

  it("shows the reader's recorded screens, with alt text", async () => {
    const { container } = await renderPage();
    const images = container.querySelectorAll<HTMLImageElement>(".fl-screens img");
    expect(images).toHaveLength(10);
    for (const image of images) {
      expect(image.getAttribute("src")).toMatch(/^\/showcase\/viewer\//);
      expect(image.getAttribute("alt")).toMatch(/^Basic Annotation on a phone: /);
    }
  });

  it("keeps to the copy rules: three benefits, short hero phrases, grounded claims", () => {
    const page = BASIC_ANNOTATION_PAGE;
    expect(page.benefits.items).toHaveLength(3);
    expect(page.steps.items.length).toBeGreaterThanOrEqual(3);
    expect(page.steps.items.length).toBeLessThanOrEqual(4);
    expect(page.faqs.length).toBeGreaterThanOrEqual(5);
    expect(page.faqs.length).toBeLessThanOrEqual(6);
    for (const line of page.hero.title) expect(line.length, line).toBeLessThanOrEqual(22);
    for (const group of page.capabilities.groups) {
      expect(group.items.length).toBeGreaterThanOrEqual(3);
      expect(group.items.length).toBeLessThanOrEqual(5);
    }
    const copy = JSON.stringify(page);
    // Nothing that isn't built: no saving to an account, syncing, export or download; no coverage, prices or figures.
    expect(copy).not.toMatch(/sync|export|download|cloud|to your account|every past paper|all past papers|official|guarantee|\$\d|\d+%/i);
  });
});

describe("Basic Annotation demo", () => {
  it("draws with the reader's own tools, undoes and redoes, and says nothing is saved", { timeout: 30_000 }, async () => {
    await renderPage();
    const demo = await openDemo();
    expect(demo.getByText("Synthetic sample")).toBeInTheDocument();
    // The reader's toolbar: tools, colours and widths, with the pen chosen first on a mouse.
    expect(demo.getByRole("radio", { name: "Pen" })).toHaveAttribute("aria-checked", "true");
    for (const name of ["Scroll and select text", "Highlighter", "Eraser", "Text note", "Red", "Blue", "Green", "Black", "Yellow", "Thin stroke", "Medium stroke", "Thick stroke"])
      expect(demo.getByRole("radio", { name })).toBeInTheDocument();
    expect(demo.getByRole("status")).toHaveTextContent("No annotations yet");

    const page = demo.getByRole("group", { name: "Question paper, page 1" });
    draw(ink(page));
    expect(page.querySelectorAll(".annot__stroke")).toHaveLength(1);
    expect(demo.getByRole("status")).toHaveTextContent("Unsaved changes");

    fireEvent.click(demo.getByRole("button", { name: "Undo on question paper" }));
    expect(page.querySelectorAll(".annot__stroke")).toHaveLength(0);
    fireEvent.click(demo.getByRole("button", { name: "Redo on question paper" }));
    expect(page.querySelectorAll(".annot__stroke")).toHaveLength(1);

    // The highlighter draws its own kind of stroke.
    fireEvent.click(demo.getByRole("radio", { name: "Highlighter" }));
    fireEvent.click(demo.getByRole("radio", { name: "Yellow" }));
    draw(ink(page));
    expect(page.querySelectorAll(".annot__stroke--highlighter")).toHaveLength(1);

    // Ctrl+Z undoes while focus is in the demo, as in the reader.
    fireEvent.keyDown(demo.getByRole("radio", { name: "Highlighter" }), { key: "z", ctrlKey: true });
    expect(page.querySelectorAll(".annot__stroke--highlighter")).toHaveLength(0);
  });

  it("annotates the mark scheme on its own, adds a typed note from the keyboard, and starts again", { timeout: 30_000 }, async () => {
    await renderPage();
    const demo = await openDemo();
    const paper = demo.getByRole("group", { name: "Question paper, page 1" });
    draw(ink(paper));

    // The document switch: the tools now act on the mark scheme, which has no marks yet.
    const documents = demo.getByRole("radiogroup", { name: "Document" });
    fireEvent.click(within(documents).getByRole("radio", { name: "Mark scheme" }));
    expect(demo.getByRole("button", { name: "Undo on mark scheme" })).toBeDisabled();
    expect(demo.getByRole("status")).toHaveTextContent("No annotations yet");

    // Text note: Add note places a note and opens it for typing.
    fireEvent.click(demo.getByRole("radio", { name: "Text note" }));
    fireEvent.click(demo.getByRole("button", { name: "Add note" }));
    const field = await demo.findByRole("textbox", { name: "Note on page 1" });
    await waitFor(() => expect(field).toHaveFocus());
    fireEvent.change(field, { target: { value: "Accept any lamp symbol" } });
    fireEvent.blur(field);
    const scheme = demo.getByRole("group", { name: "Mark scheme, page 1" });
    const note = within(scheme).getByRole("button", { name: "Note on page 1: Accept any lamp symbol" });
    // Arrow keys move it; Delete removes it.
    const before = note.style.left;
    fireEvent.keyDown(note, { key: "ArrowRight" });
    expect(within(scheme).getByRole("button", { name: /^Note on page 1/ }).style.left).not.toBe(before);
    expect(paper.querySelectorAll(".annot__stroke")).toHaveLength(1);

    fireEvent.click(demo.getByRole("button", { name: "Start again" }));
    await waitFor(() => expect(demo.getByRole("group", { name: "Question paper, page 1" }).querySelectorAll(".annot__stroke")).toHaveLength(0));
    expect(demo.queryByRole("button", { name: /^Note on page 1/ })).not.toBeInTheDocument();
    expect(within(demo.getByRole("radiogroup", { name: "Document" })).getByRole("radio", { name: "Question paper" })).toHaveAttribute("aria-checked", "true");
    expect(demo.getByRole("radio", { name: "Pen" })).toHaveAttribute("aria-checked", "true");
    expect(demo.getByRole("status")).toHaveTextContent("No annotations yet");
  });

  it("draws with a finger, starting on the pointer so a touch screen can still scroll", { timeout: 30_000 }, async () => {
    // A touch screen: the primary pointer is coarse.
    const original = window.matchMedia;
    window.matchMedia = ((query: string) =>
      ({ matches: query === "(pointer: coarse)", media: query, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false }) as MediaQueryList) as typeof window.matchMedia;
    try {
      await renderPage();
      const demo = await openDemo();
      expect(demo.getByRole("radio", { name: "Scroll and select text" })).toHaveAttribute("aria-checked", "true");
      const page = demo.getByRole("group", { name: "Question paper, page 1" });
      expect(page.querySelector(".annot__ink")).not.toHaveAttribute("data-drawing");
      fireEvent.click(demo.getByRole("radio", { name: "Pen" }));
      draw(ink(page), "touch");
      expect(page.querySelectorAll(".annot__stroke")).toHaveLength(1);
    } finally {
      window.matchMedia = original;
    }
  });

  it("reaches every tool from the keyboard: one Tab stop per group, arrows to choose", { timeout: 30_000 }, async () => {
    await renderPage();
    const demo = await openDemo();
    for (const group of ["Tool", "Colour", "Stroke width", "Document"]) {
      const radios = within(demo.getByRole("radiogroup", { name: group })).getAllByRole("radio");
      expect(radios.filter((radio) => radio.tabIndex === 0), group).toHaveLength(1);
    }
    const pen = demo.getByRole("radio", { name: "Pen" });
    pen.focus();
    fireEvent.keyDown(pen, { key: "ArrowRight" });
    expect(demo.getByRole("radio", { name: "Highlighter" })).toHaveAttribute("aria-checked", "true");
    expect(demo.getByRole("radio", { name: "Highlighter" })).toHaveFocus();
    // No single-letter shortcuts: a letter typed on the page changes nothing.
    fireEvent.keyDown(document.body, { key: "p" });
    fireEvent.keyDown(document.body, { key: "e" });
    expect(demo.getByRole("radio", { name: "Highlighter" })).toHaveAttribute("aria-checked", "true");
  });

  it("never writes the demo's marks to session or local storage", { timeout: 30_000 }, async () => {
    await renderPage();
    const demo = await openDemo();
    const before = { local: Object.keys(window.localStorage), session: Object.keys(window.sessionStorage) };
    draw(ink(demo.getByRole("group", { name: "Question paper, page 1" })));
    fireEvent.click(within(demo.getByRole("radiogroup", { name: "Document" })).getByRole("radio", { name: "Mark scheme" }));
    draw(ink(demo.getByRole("group", { name: "Mark scheme, page 1" })));
    // Past the store's save delay.
    await act(() => new Promise((done) => setTimeout(done, 600)));
    expect(annotationKeys(window.localStorage)).toEqual([]);
    expect(annotationKeys(window.sessionStorage)).toEqual([]);
    expect(Object.keys(window.localStorage).filter((key) => !before.local.includes(key))).toEqual([]);
    expect(Object.keys(window.sessionStorage).filter((key) => !before.session.includes(key))).toEqual([]);
    const source = readFileSync(resolve(import.meta.dirname, "../components/features/demos/annotation-demo.tsx"), "utf8");
    expect(source).toMatch(/MEMORY_KEY_PREFIX/);
    expect(source).not.toMatch(/page-tone|localStorage|sessionStorage|\.flush\(/);
  });
});

describe("annotation store: memory documents (the demo's)", () => {
  const stroke = (id: string): StrokeAnnotation => ({ id, kind: "pen", page: 0, color: "red", width: 2, points: [0, 0, 10, 10] });

  it("keeps them out of every storage, unsaved, and forgets them on request; other documents are stored as before", () => {
    annotationStore.reset();
    const key = `${MEMORY_KEY_PREFIX}test/run/qp`;
    annotationStore.add(key, stroke("a"));
    expect(annotationStore.get(key)).toMatchObject({ status: "draft", canUndo: true });
    annotationStore.flush();
    expect(annotationKeys(window.sessionStorage)).toEqual([]);
    expect(annotationKeys(window.localStorage)).toEqual([]);
    annotationStore.undo(key);
    expect(annotationStore.get(key)).toMatchObject({ status: "empty", canRedo: true });
    forgetMemoryAnnotations(`${MEMORY_KEY_PREFIX}test/run/`);
    expect(annotationStore.get(key)).toMatchObject({ items: [], canUndo: false, canRedo: false, status: "empty" });

    // A reader document still goes to the tab's storage, and only memory documents can be forgotten.
    annotationStore.add("reader/doc", stroke("b"));
    annotationStore.flush();
    expect(annotationKeys(window.sessionStorage)).toEqual(["pc_annotations_v1:reader/doc"]);
    forgetMemoryAnnotations("reader/");
    expect(annotationStore.get("reader/doc").items).toHaveLength(1);
    annotationStore.reset();
  });
});
