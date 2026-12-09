import { AppProviders } from "@/components/providers";
import { AnnotationLayer, type ToolSettings } from "@/components/workspace/annotations/annotation-layer";
import { AnnotationToolbar } from "@/components/workspace/annotations/annotation-toolbar";
import { highlightStrokes, mergeLineBoxes } from "@/components/workspace/annotations/highlight";
import {
  annotationStore,
  useAnnotations,
  type NoteAnnotation,
  type StrokeAnnotation,
} from "@/components/workspace/annotations/store";
import { PaperWorkspace } from "@/components/workspace/paper-workspace";
import { selectedOption } from "@/test/select-helpers";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn(), replace: vi.fn() }),
  useParams: () => ({ board: "caie", qualification: "igcse", subject: "mathematics-0580" }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/boards/caie/igcse/mathematics-0580/past-papers/2025-mj-42",
}));

// Every document opens at once with one 600 × 800 point page. PDF.js cannot draw in jsdom, so
// drawing and the text layer never finish; the viewer, its pages and their annotations still show.
const pdf = vi.hoisted(() => {
  const page = {
    getViewport: ({ scale }: { scale: number }) => ({ width: 600 * scale, height: 800 * scale }),
    render: () => ({ promise: new Promise(() => {}), cancel: () => {} }),
    cleanup: () => {},
  };
  return { doc: { numPages: 1, getPage: async () => page } };
});
vi.mock("@/components/workspace/pdf-engine", () => ({
  loadPdfJs: vi.fn(() => new Promise(() => {})),
  openPdf: vi.fn(() => ({ promise: Promise.resolve(pdf.doc), destroy: vi.fn() })),
}));

const KEY = "caie/igcse/mathematics-0580/2025-mj-42/qp";
const PAGE = { width: 600, height: 800 };
const note = (over: Partial<NoteAnnotation> = {}): NoteAnnotation => ({
  id: "n1",
  kind: "note",
  page: 0,
  color: "red",
  x: 100,
  y: 100,
  text: "Check units",
  ...over,
});
const stroke = (id: string): StrokeAnnotation => ({ id, kind: "pen", page: 0, color: "red", width: 2, points: [0, 0, 10, 10] });

// jsdom has no layout. Stand in for the few sizes the reader reads, by class name.
type Sizes = Partial<Record<"clientWidth" | "clientHeight" | "offsetWidth" | "scrollWidth" | "scrollLeft", Record<string, number>>>;
const stubbed: string[] = [];
function stubLayout(sizes: Sizes) {
  for (const [prop, byClass] of Object.entries(sizes)) {
    stubbed.push(prop);
    Object.defineProperty(HTMLElement.prototype, prop, {
      configurable: true,
      get(this: HTMLElement) {
        for (const [name, value] of Object.entries(byClass)) if (this.classList.contains(name)) return value;
        return 0;
      },
      set() {},
    });
  }
}

beforeEach(() => {
  annotationStore.reset();
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/boards/caie/igcse/mathematics-0580/past-papers/2025-mj-42");
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  for (const prop of stubbed.splice(0)) delete (HTMLElement.prototype as unknown as Record<string, unknown>)[prop];
  vi.unstubAllGlobals();
});

describe("annotation history for keyboard actions", () => {
  it("undoes one run of arrow-key moves as one step", () => {
    const start = note();
    annotationStore.add(KEY, start);
    annotationStore.add(KEY, stroke("s"));
    annotationStore.update(KEY, start, { ...start, x: 104 }, "run-1");
    annotationStore.update(KEY, { ...start, x: 104 }, { ...start, x: 108 }, "run-1");
    annotationStore.update(KEY, { ...start, x: 108 }, { ...start, x: 108, y: 104 }, "run-2");
    const find = () => annotationStore.get(KEY).items.find((item) => item.id === "n1") as NoteAnnotation;
    annotationStore.undo(KEY);
    expect(find()).toMatchObject({ x: 108, y: 100 });
    annotationStore.undo(KEY);
    expect(find()).toMatchObject({ x: 100, y: 100 });
    annotationStore.redo(KEY);
    expect(find()).toMatchObject({ x: 108, y: 100 });
  });

  it("adds a highlight across lines as one step", () => {
    annotationStore.addAll(KEY, [stroke("a"), stroke("b")]);
    expect(annotationStore.get(KEY).items).toHaveLength(2);
    annotationStore.undo(KEY);
    expect(annotationStore.get(KEY).items).toEqual([]);
    annotationStore.addAll(KEY, []);
    expect(annotationStore.get(KEY).canUndo).toBe(false);
  });
});

describe("highlights from text on the page", () => {
  it("joins the slices of one line and keeps lines apart", () => {
    const lines = mergeLineBoxes([
      { x: 100, y: 200, width: 40, height: 12 },
      { x: 141, y: 201, width: 30, height: 11 },
      { x: 60, y: 216, width: 50, height: 12 },
      { x: 10, y: 10, width: 0, height: 12 },
    ]);
    expect(lines).toEqual([
      { x: 100, y: 200, width: 71, height: 12 },
      { x: 60, y: 216, width: 50, height: 12 },
    ]);
  });

  it("covers each line with one straight stroke as tall as the text", () => {
    const [line, dot] = highlightStrokes(2, [{ x: 100, y: 200, width: 60, height: 12 }, { x: 300, y: 400, width: 6, height: 12 }], "yellow");
    expect(line).toMatchObject({ kind: "highlighter", page: 2, color: "yellow", width: 12, points: [106, 206, 154, 206] });
    // Shorter than it is tall: one round dot centred on the text.
    expect(dot!.points).toEqual([303, 406, 303, 406]);
  });
});

const SETTINGS: ToolSettings = { tool: "pen", color: "red", width: 1 };

function Layer({ editing = null }: { editing?: string | null }) {
  const [edit, setEdit] = useState<string | null>(editing);
  const state = useAnnotations(KEY);
  return (
    <div className="pdf-view" tabIndex={0} role="region" aria-label="Question paper pages">
      <AnnotationLayer docKey={KEY} page={0} size={PAGE} items={state.items} settings={SETTINGS} editNoteId={edit} onEditNote={setEdit} />
    </div>
  );
}

describe("notes from the keyboard", () => {
  it("moves a note with the arrow keys without scrolling the page, in one undo step", () => {
    annotationStore.add(KEY, note());
    annotationStore.add(KEY, stroke("s"));
    render(<Layer />);
    const button = screen.getByRole("button", { name: "Note on page 1: Check units" });
    expect(button).toHaveAccessibleDescription(/Arrow keys move it/);
    button.focus();
    const keys = ["ArrowRight", "ArrowRight", "ArrowDown"].map((key) => fireEvent.keyDown(button, { key }));
    expect(keys).toEqual([false, false, false]); // default (scrolling) prevented
    fireEvent.keyDown(button, { key: "ArrowRight", shiftKey: true });
    const moved = () => annotationStore.get(KEY).items.find((item) => item.id === "n1") as NoteAnnotation;
    expect(moved()).toMatchObject({ x: 132, y: 104 });
    expect(button).toHaveFocus();

    fireEvent.blur(button);
    button.focus();
    fireEvent.keyDown(button, { key: "ArrowUp" });
    annotationStore.undo(KEY);
    expect(moved()).toMatchObject({ x: 132, y: 104 });
    annotationStore.undo(KEY);
    expect(moved()).toMatchObject({ x: 100, y: 100 });
  });

  it("keeps a note on the page", () => {
    annotationStore.add(KEY, note({ x: 2, y: 790 }));
    render(<Layer />);
    const button = screen.getByRole("button", { name: /Note on page 1/ });
    fireEvent.keyDown(button, { key: "ArrowLeft" });
    fireEvent.keyDown(button, { key: "ArrowDown", shiftKey: true });
    expect(annotationStore.get(KEY).items[0]).toMatchObject({ x: 0, y: PAGE.height - 12 });
  });

  it("deletes a note with Delete and keeps focus in the pages", () => {
    annotationStore.add(KEY, note());
    render(<Layer />);
    const button = screen.getByRole("button", { name: /Note on page 1/ });
    button.focus();
    fireEvent.keyDown(button, { key: "Delete" });
    expect(annotationStore.get(KEY).items).toEqual([]);
    expect(screen.getByRole("region", { name: "Question paper pages" })).toHaveFocus();
    annotationStore.undo(KEY);
    expect(annotationStore.get(KEY).items).toHaveLength(1);
  });

  it("returns focus to the note when Escape closes its editor", async () => {
    annotationStore.add(KEY, note());
    render(<Layer editing="n1" />);
    const field = screen.getByRole("textbox", { name: "Note on page 1" });
    await waitFor(() => expect(field).toHaveFocus());
    fireEvent.change(field, { target: { value: "Check the units" } });
    fireEvent.keyDown(field, { key: "Escape" });
    await waitFor(() => expect(screen.getByRole("button", { name: "Note on page 1: Check the units" })).toHaveFocus());
  });

  it("drops an empty new note on Escape and keeps focus in the pages", async () => {
    annotationStore.add(KEY, note({ text: "" }));
    render(<Layer editing="n1" />);
    const field = screen.getByRole("textbox", { name: "Note on page 1" });
    await waitFor(() => expect(field).toHaveFocus());
    fireEvent.keyDown(field, { key: "Escape" });
    expect(annotationStore.get(KEY).items).toEqual([]);
    expect(screen.getByRole("region", { name: "Question paper pages" })).toHaveFocus();
  });
});

function Toolbar({ tool = "pen", onAddNote = () => {} }: { tool?: ToolSettings["tool"]; onAddNote?: () => void }) {
  const [settings, setSettings] = useState<ToolSettings>({ ...SETTINGS, tool });
  return (
    <AnnotationToolbar
      settings={settings}
      onSettingsChange={setSettings}
      docKey={KEY}
      docLabel="Question paper"
      state={annotationStore.get(KEY)}
      onAddNote={onAddNote}
    />
  );
}

describe("annotation toolbar", () => {
  it("offers Add note in place of the stroke widths while the note tool is chosen", () => {
    const onAddNote = vi.fn();
    render(<Toolbar onAddNote={onAddNote} />);
    const toolbar = screen.getByRole("toolbar", { name: "Annotation tools" });
    expect(within(toolbar).getByRole("radiogroup", { name: "Stroke width" })).toBeInTheDocument();
    expect(within(toolbar).queryByRole("button", { name: "Add note" })).toBeNull();
    fireEvent.click(within(toolbar).getByRole("radio", { name: "Text note" }));
    expect(within(toolbar).queryByRole("radiogroup", { name: "Stroke width" })).toBeNull();
    fireEvent.click(within(toolbar).getByRole("button", { name: "Add note" }));
    expect(onAddNote).toHaveBeenCalledTimes(1);
  });

  it("shows previous and next only while the tools overflow, disabled at each end", async () => {
    let scrollLeft = 0;
    stubLayout({ scrollWidth: { "ws-annot": 900 }, clientWidth: { "ws-annot": 300 } });
    Object.defineProperty(HTMLElement.prototype, "scrollLeft", { configurable: true, get: () => scrollLeft, set() {} });
    stubbed.push("scrollLeft");
    const scrollBy = vi.fn();
    Object.defineProperty(HTMLElement.prototype, "scrollBy", { configurable: true, value: scrollBy });
    stubbed.push("scrollBy");

    render(<Toolbar />);
    expect(screen.getByRole("button", { name: "Show earlier tools" })).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(screen.getByRole("button", { name: "Show more tools" }));
    expect(scrollBy).toHaveBeenCalledWith({ left: 210, behavior: "smooth" });

    scrollLeft = 600;
    fireEvent.scroll(screen.getByRole("toolbar", { name: "Annotation tools" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Show more tools" })).toHaveAttribute("aria-disabled", "true"));
    expect(screen.getByRole("button", { name: "Show earlier tools" })).toHaveAttribute("aria-disabled", "false");
  });

  it("shows no scroll buttons when the tools fit", () => {
    render(<Toolbar />);
    expect(screen.queryByRole("button", { name: "Show more tools" })).toBeNull();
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

describe("pane document names", () => {
  it("switch to the short name only when the full one does not fit beside the controls", () => {
    // The picker's box is 40px wider than its clipped text; "Question paper" needs 107px. As in
    // Chrome, the inner text span reports its full width even while clipped.
    stubLayout({
      offsetWidth: { "ws-fit__measure": 107, "ws-fit__long": 107, "ws-picker": 109, "ws-fit": 69 },
      clientWidth: { "ws-bar__lead": 109 },
    });
    const { container, unmount } = renderWorkspace({ initialView: "split" });
    const labels = () => [...container.querySelectorAll<HTMLElement>(".ws-picker .ws-fit")];
    expect(labels()).toHaveLength(2);
    expect(labels().every((label) => label.hasAttribute("data-compact"))).toBe(true);
    expect(labels()[0]).toHaveTextContent("QP");
    // The select still names the document in full: its value text and its chosen option.
    const picker = screen.getByRole("combobox", { name: "Document in left pane" });
    const full = labels()[0]!.querySelector(".ws-fit__long")!;
    expect(full).toHaveTextContent("Question paper");
    expect(full.closest("[aria-hidden]")).toBeNull();
    expect(selectedOption(picker)).toBe("Question paper");
    unmount();

    stubLayout({ clientWidth: { "ws-bar__lead": 160 } });
    const wide = renderWorkspace({ initialView: "split" });
    expect([...wide.container.querySelectorAll(".ws-picker .ws-fit")].some((label) => label.hasAttribute("data-compact"))).toBe(false);
  });
});

describe("workspace requests", () => {
  const viewer = { clientWidth: { "pdf-view": 616 }, clientHeight: { "pdf-view": 800 } };

  it("adds a note in view from the toolbar and opens it for typing", async () => {
    stubLayout(viewer);
    renderWorkspace();
    await screen.findByRole("group", { name: "Page 1 of 1" });
    fireEvent.click(screen.getByRole("button", { name: "Annotate" }));
    const toolbar = screen.getByRole("toolbar", { name: "Annotation tools" });
    fireEvent.click(within(toolbar).getByRole("radio", { name: "Text note" }));
    fireEvent.click(within(toolbar).getByRole("button", { name: "Add note" }));

    const field = await screen.findByRole("textbox", { name: "Note on page 1" });
    await waitFor(() => expect(field).toHaveFocus());
    // 16px inside the visible top left of the page, at 100% (fit width: 616px less 8px each side).
    expect(annotationStore.get(KEY).items).toEqual([expect.objectContaining({ kind: "note", page: 0, x: 16, y: 16, text: "" })]);
    fireEvent.change(field, { target: { value: "Check units" } });
    fireEvent.keyDown(field, { key: "Escape" });
    await waitFor(() => expect(screen.getByRole("button", { name: "Note on page 1: Check units" })).toHaveFocus());
  });

  it("opens find only in the pane it was asked in, not in a pane activated later", async () => {
    stubLayout(viewer);
    renderWorkspace({ initialView: "split" });
    const left = screen.getByRole("region", { name: "Left pane: Question paper" });
    const right = screen.getByRole("region", { name: "Right pane: Mark scheme" });
    await within(left).findByRole("button", { name: "Find in question paper" });
    await within(right).findByRole("button", { name: "Find in mark scheme" });

    act(() => {
      fireEvent.keyDown(window, { key: "f", ctrlKey: true });
    });
    expect(within(left).getByRole("search")).toBeInTheDocument();

    // Activating the other pane used to replay the request there.
    fireEvent.pointerDown(right);
    expect(within(right).queryByRole("search")).toBeNull();

    act(() => {
      fireEvent.keyDown(window, { key: "f", ctrlKey: true });
    });
    expect(within(right).getByRole("search")).toBeInTheDocument();
  });
});
