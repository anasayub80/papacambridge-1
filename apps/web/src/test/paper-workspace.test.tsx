import { AppProviders } from "@/components/providers";
import { isWorkspacePath } from "@/components/site-chrome";
import {
  annotationStore,
  hitStrokes,
  sanitiseAnnotations,
  STORAGE_PREFIX,
  strokePath,
  type StrokeAnnotation,
} from "@/components/workspace/annotations/store";
import { buildPageText, findMatches, spanHighlights } from "@/components/workspace/find";
import { HeadTag } from "@/components/workspace/head-tag";
import { initialPanes, PaperWorkspace, workspaceDocs } from "@/components/workspace/paper-workspace";
import { PAGE_TONE_STORAGE_KEY, resetPageTone } from "@/components/workspace/page-tone";
import { nextZoomStep, pageTops, resolveScale } from "@/components/workspace/pdf-viewer";
import { SplitDivider } from "@/components/workspace/split-divider";
import { findPastPaperItem, getPastPapers, getSubjectsWithPastPapers } from "@/data/past-papers";
import { selectedOption } from "@/test/select-helpers";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ push: vi.fn(), back: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, back: nav.back, replace: vi.fn() }),
  useParams: () => ({ board: "caie", qualification: "igcse", subject: "mathematics-0580" }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/boards/caie/igcse/mathematics-0580/past-papers/2025-mj-42",
}));

// PDF.js cannot run in jsdom: every document stays in its loading state.
vi.mock("@/components/workspace/pdf-engine", () => ({
  loadPdfJs: vi.fn(() => new Promise(() => {})),
  openPdf: vi.fn(() => ({ promise: new Promise(() => {}), destroy: vi.fn() })),
}));

const KEY = "caie/igcse/mathematics-0580/2025-mj-42/qp";
const stroke = (id: string, points: number[], page = 0): StrokeAnnotation => ({
  id,
  kind: "pen",
  page,
  color: "red",
  width: 2,
  points,
});

beforeEach(() => {
  annotationStore.reset();
  resetPageTone();
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/boards/caie/igcse/mathematics-0580/past-papers/2025-mj-42");
});
afterEach(() => vi.useRealTimers());

describe("annotation store", () => {
  it("adds, undoes and redoes per document", () => {
    annotationStore.add(KEY, stroke("a", [0, 0, 10, 10]));
    annotationStore.add(KEY, stroke("b", [5, 5, 20, 20]));
    expect(annotationStore.get(KEY).items.map((i) => i.id)).toEqual(["a", "b"]);
    annotationStore.undo(KEY);
    expect(annotationStore.get(KEY).items.map((i) => i.id)).toEqual(["a"]);
    expect(annotationStore.get(KEY).canRedo).toBe(true);
    annotationStore.redo(KEY);
    expect(annotationStore.get(KEY).items).toHaveLength(2);
    // Another document keeps its own history.
    expect(annotationStore.get(`${KEY}x`).items).toEqual([]);
  });

  it("clears in one undoable step and merges one eraser gesture", () => {
    annotationStore.add(KEY, stroke("a", [0, 0, 10, 10]));
    annotationStore.add(KEY, stroke("b", [50, 50, 60, 60]));
    annotationStore.remove(KEY, [stroke("a", [0, 0, 10, 10])], "g1");
    annotationStore.remove(KEY, [stroke("b", [50, 50, 60, 60])], "g1");
    expect(annotationStore.get(KEY).items).toEqual([]);
    annotationStore.undo(KEY);
    expect(annotationStore.get(KEY).items).toHaveLength(2);
    annotationStore.clear(KEY);
    expect(annotationStore.get(KEY).items).toEqual([]);
    annotationStore.undo(KEY);
    expect(annotationStore.get(KEY).items).toHaveLength(2);
  });

  it("treats a new note and its text as one step, and drops empty new notes", () => {
    const note = { id: "n", kind: "note" as const, page: 0, color: "blue" as const, x: 10, y: 10, text: "" };
    annotationStore.add(KEY, note);
    annotationStore.update(KEY, note, { ...note, text: "Check units" });
    annotationStore.undo(KEY);
    expect(annotationStore.get(KEY).items).toEqual([]);
    expect(annotationStore.get(KEY).canUndo).toBe(false);

    annotationStore.add(KEY, { ...note, id: "m" });
    annotationStore.discardNew(KEY, "m");
    expect(annotationStore.get(KEY).items).toEqual([]);
    expect(annotationStore.get(KEY).canUndo).toBe(false);
  });

  it("saves to sessionStorage, reports status and survives a reload", () => {
    vi.useFakeTimers();
    annotationStore.add(KEY, stroke("a", [0, 0, 10, 10]));
    expect(annotationStore.get(KEY).status).toBe("draft");
    vi.advanceTimersByTime(500);
    expect(annotationStore.get(KEY).status).toBe("saved");
    expect(JSON.parse(window.sessionStorage.getItem(STORAGE_PREFIX + KEY)!).items).toHaveLength(1);
    annotationStore.reset();
    expect(annotationStore.get(KEY).items.map((i) => i.id)).toEqual(["a"]);
  });

  it("reports an error when storage is blocked", () => {
    vi.useFakeTimers();
    const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceeded");
    });
    annotationStore.add(KEY, stroke("a", [0, 0, 10, 10]));
    vi.advanceTimersByTime(500);
    expect(annotationStore.get(KEY).status).toBe("error");
    spy.mockRestore();
  });

  it("keeps only well-formed stored annotations", () => {
    expect(
      sanitiseAnnotations([
        stroke("ok", [0, 0, 1, 1]),
        { id: "x", kind: "pen", page: 0, color: "purple", width: 2, points: [0, 0] },
        { id: "y", kind: "pen", page: 0, color: "red", width: 2, points: [0, "1"] },
        { id: "z", kind: "script", page: 0, color: "red" },
        { id: "n", kind: "note", page: 1, color: "blue", x: 1, y: 2, text: "Hi" },
      ]).map((item) => item.id),
    ).toEqual(["ok", "n"]);
    expect(sanitiseAnnotations("nope")).toEqual([]);
  });

  it("hit-tests strokes in page points for the eraser", () => {
    const items = [stroke("a", [0, 0, 100, 0]), stroke("b", [0, 50, 100, 50], 1)];
    expect(hitStrokes(items, 0, 50, 3, 2).map((s) => s.id)).toEqual(["a"]);
    expect(hitStrokes(items, 0, 50, 20, 2)).toEqual([]);
    expect(strokePath([1, 2])).toMatch(/^M1 2L/);
  });
});

describe("find", () => {
  const page = buildPageText([{ str: "Work out the " }, { str: "area", hasEOL: true }, { str: "Area of a circle" }]);

  it("matches across text items, case-insensitively", () => {
    const matches = findMatches([page], "the area");
    expect(matches).toHaveLength(1);
    expect(findMatches([page], "AREA")).toHaveLength(2);
    expect(findMatches([page], "   ")).toEqual([]);
  });

  it("maps a match back to slices of each text span", () => {
    const [match] = findMatches([page], "the area");
    const slices = spanHighlights(page, [match!], 0, 0);
    expect(slices).toEqual([
      { item: 0, start: 9, end: 13, current: true },
      { item: 1, start: 0, end: 4, current: true },
    ]);
  });
});

describe("viewer geometry", () => {
  const pages = [
    { width: 600, height: 800 },
    { width: 600, height: 800 },
  ];

  it("fits width, fits page and clamps custom zoom", () => {
    // Fit width (the default) fills the pane on wide screens too, leaving only an 8px margin.
    expect(resolveScale({ mode: "fit-width" }, pages, 616, 400)).toBeCloseTo(1);
    expect(resolveScale({ mode: "fit-width" }, pages, 1216, 400)).toBeCloseTo(2);
    expect(resolveScale({ mode: "fit-width" }, pages, 316, 400)).toBeCloseTo(0.5);
    expect(resolveScale({ mode: "fit-page" }, pages, 616, 416)).toBeCloseTo(0.5);
    expect(resolveScale({ mode: "custom", scale: 9 }, pages, 624, 400)).toBe(4);
    expect(nextZoomStep(1, 1)).toBe(1.25);
    expect(nextZoomStep(1.1, -1)).toBe(1);
  });

  it("lays pages out top to bottom", () => {
    expect(pageTops(pages, 1)).toEqual({ tops: [8, 816], height: 1624 });
  });
});

describe("workspace documents", () => {
  const subject = getSubjectsWithPastPapers().find((s) => s.boardSlug === "caie" && s.code === "0580")!;
  const collection = getPastPapers(subject)!;
  const item = findPastPaperItem(collection, "2025-mj-42")!;
  const docs = workspaceDocs(collection, item, "k");

  it("keeps a separate annotation key per document", () => {
    expect(docs.map((d) => d.key)).toEqual(["k/qp", "k/ms"]);
  });

  it("picks valid panes from the URL and never pairs a document with itself", () => {
    expect(initialPanes(docs, null, null)).toEqual({ primary: "qp", secondary: "ms" });
    expect(initialPanes(docs, "ms", null)).toEqual({ primary: "ms", secondary: "qp" });
    expect(initialPanes(docs, "gt", "ms")).toEqual({ primary: "qp", secondary: "ms" });
    expect(initialPanes(docs, "qp", "qp")).toEqual({ primary: "qp", secondary: "ms" });
  });

  it("hides the site header and footer only inside the reader", () => {
    expect(isWorkspacePath("/boards/caie/igcse/mathematics-0580/past-papers/2025-mj-42")).toBe(true);
    expect(isWorkspacePath("/boards/caie/igcse/mathematics-0580/past-papers")).toBe(false);
    expect(isWorkspacePath("/")).toBe(false);
  });
});

describe("route stylesheet", () => {
  it("declares Tailwind's layer order before its own layer (client navigation can load it first)", () => {
    const css = readFileSync(
      resolve(import.meta.dirname, "../app/boards/[board]/[qualification]/[subject]/past-papers/[item]/workspace.css"),
      "utf8",
    );
    const order = css.indexOf("@layer theme, base, components, utilities;");
    expect(order).toBeGreaterThan(-1);
    expect(order).toBeLessThan(css.indexOf("@layer components {"));
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });
});

describe("page tone", () => {
  const pages = (container: HTMLElement) => container.querySelector(".ws")!.getAttribute("data-pages");
  const openPagesChoice = async () => {
    fireEvent.click(screen.getByRole("button", { name: "More options" }));
    return within(await screen.findByRole("group", { name: "Pages" }));
  };

  it("shows dark pages in the dark theme and light pages in the light theme by default", () => {
    window.localStorage.setItem("pc_theme_preference", "dark");
    const dark = renderWorkspace();
    expect(pages(dark.container)).toBe("dark");
    dark.unmount();

    window.localStorage.setItem("pc_theme_preference", "light");
    const light = renderWorkspace();
    expect(pages(light.container)).toBe("light");
  });

  it("lets the reader keep pages light or dark whatever the theme, and go back to matching it", async () => {
    window.localStorage.setItem("pc_theme_preference", "dark");
    const { container } = renderWorkspace();
    const group = await openPagesChoice();
    expect(group.getByRole("menuitemradio", { name: "Match theme" })).toHaveAttribute("aria-checked", "true");

    fireEvent.click(group.getByRole("menuitemradio", { name: "Light" }));
    expect(pages(container)).toBe("light");
    expect(window.localStorage.getItem(PAGE_TONE_STORAGE_KEY)).toBe("light");
    // The site theme is untouched.
    expect(window.localStorage.getItem("pc_theme_preference")).toBe("dark");

    fireEvent.click(group.getByRole("menuitemradio", { name: "Match theme" }));
    expect(pages(container)).toBe("dark");
    expect(window.localStorage.getItem(PAGE_TONE_STORAGE_KEY)).toBeNull();
  });

  it("keeps a stored choice of dark pages in the light theme", () => {
    window.localStorage.setItem("pc_theme_preference", "light");
    window.localStorage.setItem(PAGE_TONE_STORAGE_KEY, "dark");
    const { container } = renderWorkspace();
    expect(pages(container)).toBe("dark");
  });

  it("ignores an unknown stored value", () => {
    window.localStorage.setItem("pc_theme_preference", "light");
    window.localStorage.setItem(PAGE_TONE_STORAGE_KEY, "sepia");
    const { container } = renderWorkspace();
    expect(pages(container)).toBe("light");
  });
});

describe("split divider", () => {
  it("resizes from the keyboard within limits", () => {
    const onChange = vi.fn();
    render(<SplitDivider ratio={0.5} onChange={onChange} orientation="vertical" controls="x" />);
    const separator = screen.getByRole("separator", { name: "Resize panes" });
    expect(separator).toHaveAttribute("aria-valuenow", "50");
    fireEvent.keyDown(separator, { key: "ArrowRight" });
    expect(onChange).toHaveBeenLastCalledWith(0.55);
    fireEvent.keyDown(separator, { key: "Home" });
    expect(onChange).toHaveBeenLastCalledWith(0.2);
    fireEvent.keyDown(separator, { key: "Enter" });
    expect(onChange).toHaveBeenLastCalledWith(0.5);
  });
});

function renderWorkspace(props: Partial<Parameters<typeof PaperWorkspace>[0]> = {}) {
  return render(
    <AppProviders>
      <PaperWorkspace
        board="caie"
        qualificationSlug="igcse"
        qualificationName="IGCSE"
        subjectSlug="mathematics-0580"
        itemSlug="2025-mj-42"
        initialDoc={null}
        initialView="single"
        initialSide={null}
        {...props}
      />
    </AppProviders>,
  );
}

describe("paper workspace", () => {
  it("shows a compact header, the document switch and a local loading state", () => {
    renderWorkspace();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Paper 4 · Variant 2");
    // The title has no tag, so no separator; the detail line's tag carries its own (QA-36).
    expect(screen.getByRole("heading", { level: 1 })).toHaveAccessibleName(/^[^,]+$/);
    const sample = screen.getByText("Synthetic sample");
    expect(sample).toHaveClass("ws-head__tag");
    expect(sample).toHaveTextContent(/^, Synthetic sample$/);
    expect(sample.parentElement!.querySelector(":scope > .sr-only")).toBeNull();
    expect(screen.getByRole("link", { name: "Back to Mathematics past papers" })).toHaveAttribute(
      "href",
      "/boards/caie/igcse/mathematics-0580/past-papers",
    );
    const switcher = screen.getAllByRole("radiogroup", { name: "Document" })[0]!;
    expect(within(switcher).getByRole("radio", { name: /Question paper/ })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("status")).toHaveTextContent("Loading question paper");
  });

  it("switches documents and keeps the choice in the URL", async () => {
    renderWorkspace();
    const switcher = screen.getAllByRole("radiogroup", { name: "Document" })[0]!;
    fireEvent.click(within(switcher).getByRole("radio", { name: /Mark scheme/ }));
    expect(within(switcher).getByRole("radio", { name: /Mark scheme/ })).toHaveAttribute("aria-checked", "true");
    await waitFor(() => expect(window.location.search).toBe("?doc=ms"));
  });

  it("opens split view with independent panes and a resizable divider", async () => {
    renderWorkspace();
    fireEvent.click(screen.getAllByRole("button", { name: "Split view" })[0]!);
    expect(screen.getByRole("region", { name: "Left pane: Question paper" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Right pane: Mark scheme" })).toBeInTheDocument();
    expect(screen.getByRole("separator", { name: "Resize panes" })).toBeInTheDocument();
    expect(selectedOption(screen.getByRole("combobox", { name: "Document in right pane" }))).toBe("Mark scheme");
    await waitFor(() => expect(window.location.search).toBe("?view=split"));
  });

  it("shows an unavailable state, not an empty viewer, when a document is missing", async () => {
    const subject = getSubjectsWithPastPapers().find((s) => s.boardSlug === "caie" && s.code === "0580")!;
    const paper = getPastPapers(subject)!.papers.find((p) => p.docs.some((d) => d.kind === "ms" && !d.available));
    expect(paper).toBeDefined();
    renderWorkspace({ itemSlug: paper!.slug, initialDoc: "ms" });
    expect(screen.getByText("No mark scheme for this paper")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open the question paper" })).toBeInTheDocument();
  });

  it("opens its menu and dialogs inside the reader while the reader is in full screen", async () => {
    annotationStore.add(KEY, stroke("fs", [0, 0, 10, 10]));
    const { container } = renderWorkspace();
    const root = container.querySelector<HTMLElement>(".ws")!;
    // jsdom has no Fullscreen API: stand in for the browser putting the reader in full screen. The
    // browser then shows only that element, so overlays portalled to <body> would be out of sight.
    const setFullscreen = (element: HTMLElement | null) => {
      Object.defineProperty(document, "fullscreenElement", { configurable: true, get: () => element });
      act(() => {
        document.dispatchEvent(new Event("fullscreenchange"));
      });
    };
    setFullscreen(root);
    try {
      expect(root).toHaveAttribute("data-fullscreen");
      fireEvent.click(screen.getByRole("button", { name: "More options" }));
      const menu = await screen.findByRole("menu");
      expect(root).toContainElement(menu);
      fireEvent.keyDown(menu, { key: "Escape" });
      await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());

      fireEvent.click(screen.getByRole("button", { name: "Annotate" }));
      const toolbar = screen.getByRole("toolbar", { name: "Annotation tools" });
      fireEvent.click(within(toolbar).getByRole("button", { name: "Clear annotations on question paper" }));
      const dialog = await screen.findByRole("dialog", { name: "Clear annotations?" });
      expect(root).toContainElement(dialog);
    } finally {
      setFullscreen(null);
    }
  });

  it("opens the annotation tools and confirms before clearing", async () => {
    annotationStore.add(KEY, stroke("a", [0, 0, 10, 10]));
    renderWorkspace();
    fireEvent.click(screen.getByRole("button", { name: "Annotate" }));
    const toolbar = screen.getByRole("toolbar", { name: "Annotation tools" });
    expect(within(toolbar).getByRole("radio", { name: "Pen" })).toHaveAttribute("aria-checked", "true");
    fireEvent.click(within(toolbar).getByRole("button", { name: "Clear annotations on question paper" }));
    const dialog = await screen.findByRole("dialog", { name: "Clear annotations?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Clear annotations" }));
    expect(annotationStore.get(KEY).items).toEqual([]);
    expect(within(toolbar).getByRole("button", { name: "Undo on question paper" })).toBeEnabled();
  });

  it("opens a series document on its own, without a document switch", () => {
    renderWorkspace({ itemSlug: "2025-mj-gt" });
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Grade thresholds");
    expect(screen.queryByRole("radiogroup", { name: "Document" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Split view" })).not.toBeInTheDocument();
  });
});

describe("heading tags (QA-20, QA-36)", () => {
  it("reads the tag as its own word, and leaves no separator when a layout hides the tag", () => {
    render(
      <h1>
        0625/22/M/J/25
        <HeadTag>Practice</HeadTag>
      </h1>,
    );
    const heading = screen.getByRole("heading", { level: 1 });
    // jsdom trims the separator's space from names; browsers keep it.
    expect(heading).toHaveAccessibleName(/^0625\/22\/M\/J\/25, ?Practice$/);
    expect(heading).toHaveTextContent("0625/22/M/J/25, Practice");
    // What the narrow-desktop and phone rules do: hide the tag. Its separator goes with it.
    heading.querySelector<HTMLElement>(".ws-head__tag")!.style.display = "none";
    expect(heading).toHaveAccessibleName("0625/22/M/J/25");
  });
});
