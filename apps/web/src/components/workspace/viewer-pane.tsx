"use client";

import type { DocKind } from "@/data/past-papers";
import { EmptyState, ErrorState } from "@papacambridge/ui";
import { Select } from "@papacambridge/ui/select";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, FileX2, Highlighter, Minus, Plus, Search, X } from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { AnnotationLayer, type ToolSettings } from "./annotations/annotation-layer";
import { highlightStrokes } from "./annotations/highlight";
import { annotationStore, newAnnotationId, useAnnotations, type NoteAnnotation } from "./annotations/store";
import { extractPageText, findMatches, spanHighlights, type FindMatch, type PageText } from "./find";
import type { PDFDocumentProxy } from "./pdf-engine";
import { nextZoomStep, PdfViewer, ZOOM_STEPS, type ViewerHandle, type ZoomSetting } from "./pdf-viewer";
import { usePdfDocument, type PageSize } from "./use-pdf-document";

export interface WorkspaceDoc {
  kind: DocKind;
  /** "Question paper". */
  label: string;
  /** "QP". */
  short: string;
  available: boolean;
  file: string;
  /** Annotation key: one per real document, even when several share a sample file. */
  key: string;
}

/** Documents kept loaded per pane, so switching back is instant (oldest unused is freed). */
const KEEP_LOADED = 3;

/**
 * A one-off request from the workspace to one pane's visible document: open find (Ctrl/Cmd+F),
 * add a note in view (the toolbar's Add note) or go to a page (the MCQ workspace's "Show in the
 * paper", 1B.3; `page` is 0-based and clamped to the document). `pane` is fixed when the request is
 * made, so activating the other pane later never replays it there.
 */
export interface PaneRequest {
  readonly kind: "find" | "note" | "page";
  readonly pane: 0 | 1;
  /** Increases with every request. */
  readonly n: number;
  readonly page?: number;
}

/** Room a note added from the toolbar keeps to the page's right and bottom edges, in page points. */
const NOTE_ROOM = { x: 72, y: 40 };

export interface ViewerPaneProps {
  docs: readonly WorkspaceDoc[];
  current: DocKind;
  /** Pane-level controls before the page controls, e.g. the split-view document picker. */
  leading: ReactNode;
  active: boolean;
  onActivate: () => void;
  settings: ToolSettings;
  dimmed: boolean;
  /** The latest request for this pane, if any (see PaneRequest). */
  request: PaneRequest | null;
  onFallback: (kind: DocKind) => void;
  /** QA only: make this pane's documents fail to load. */
  simulateError: boolean;
  name: string;
}

export function ViewerPane({
  docs,
  current,
  leading,
  active,
  onActivate,
  settings,
  dimmed,
  request,
  onFallback,
  simulateError,
  name,
}: ViewerPaneProps) {
  const [visited, setVisited] = useState<DocKind[]>([current]);
  const shown = visited.includes(current) ? visited : [...visited, current].slice(-KEEP_LOADED);
  if (shown !== visited) setVisited(shown);

  return (
    <section
      className="ws-pane"
      data-active={active ? "" : undefined}
      aria-label={name}
      onPointerDownCapture={onActivate}
      onFocusCapture={onActivate}
    >
      {shown.map((kind) => {
        const doc = docs.find((candidate) => candidate.kind === kind);
        if (!doc) return null;
        const visible = kind === current;
        return (
          <DocumentView
            key={kind}
            doc={doc}
            docs={docs}
            visible={visible}
            leading={leading}
            settings={settings}
            dimmed={dimmed}
            request={request}
            onFallback={onFallback}
            simulateError={simulateError}
          />
        );
      })}
    </section>
  );
}

function DocumentView({
  doc,
  docs,
  visible,
  leading,
  settings,
  dimmed,
  request,
  onFallback,
  simulateError,
}: {
  doc: WorkspaceDoc;
  docs: readonly WorkspaceDoc[];
  visible: boolean;
  leading: ReactNode;
  settings: ToolSettings;
  dimmed: boolean;
  request: PaneRequest | null;
  onFallback: (kind: DocKind) => void;
  simulateError: boolean;
}) {
  const source = doc.available ? (simulateError ? "/samples/papers/missing-qa.pdf" : doc.file) : null;
  const state = usePdfDocument(source);
  const ready = state.status === "ready";
  const viewerRef = useRef<ViewerHandle>(null);
  const [zoom, setZoom] = useState<ZoomSetting>({ mode: "fit-width" });
  const [scale, setScale] = useState(1);
  const [page, setPage] = useState(0);
  const [findOpen, setFindOpen] = useState(false);
  const pageCount = ready ? state.pages.length : 0;

  const [noteRequest, setNoteRequest] = useState(0);
  const [pageRequest, setPageRequest] = useState<number | null>(request?.kind === "page" ? (request.page ?? null) : null);
  // A request made before this document was opened is not for it (a page request is: it says where to open).
  const [seenRequest, setSeenRequest] = useState(request?.n ?? 0);
  if (request && request.n !== seenRequest) {
    setSeenRequest(request.n);
    if (visible && request.kind === "find") setFindOpen(true);
    if (visible && request.kind === "note") setNoteRequest((n) => n + 1);
    if (visible && request.kind === "page" && request.page !== undefined) setPageRequest(request.page);
  }
  useEffect(() => {
    if (pageRequest === null || !ready || !pageCount) return;
    const frame = requestAnimationFrame(() => {
      viewerRef.current?.goToPage(Math.min(Math.max(0, pageRequest), pageCount - 1));
      setPageRequest(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [pageRequest, ready, pageCount]);

  const zoomStep = (direction: 1 | -1) => setZoom({ mode: "custom", scale: nextZoomStep(scale, direction) });

  let body: ReactNode;
  if (!doc.available) {
    const fallback = docs.find((candidate) => candidate.kind === "qp" && candidate.available && candidate.kind !== doc.kind);
    body = (
      <div className="ws-state">
        <EmptyState
          icon={<FileX2 className="h-7 w-7" strokeWidth={1.75} />}
          title={`No ${doc.label.toLowerCase()} for this paper`}
          description={`The sample set has no ${doc.label.toLowerCase()} for this paper, so there is nothing to open here.`}
          action={
            fallback ? (
              <button type="button" className="btn btn--outline btn--md" onClick={() => onFallback(fallback.kind)}>
                Open the {fallback.label.toLowerCase()}
              </button>
            ) : null
          }
        />
      </div>
    );
  } else if (state.status === "error") {
    body = (
      <div className="ws-state">
        <ErrorState
          title={`The ${doc.label.toLowerCase()} didn't load`}
          description="Check your connection and try again. The rest of the workspace still works."
          onRetry={state.retry}
        />
      </div>
    );
  } else if (state.status === "loading") {
    const { progress } = state;
    const percent = progress?.total ? Math.min(100, Math.round((progress.loaded / progress.total) * 100)) : null;
    body = (
      <div className="ws-loading" role="status" aria-live="polite">
        <div className="ws-loading__page" aria-hidden="true" />
        <p>
          Loading {doc.label.toLowerCase()}
          {percent !== null ? ` · ${percent}%` : "…"}
        </p>
      </div>
    );
  } else {
    body = (
      <ReadyDocument
        viewerRef={viewerRef}
        doc={doc}
        pdf={state.doc}
        pages={state.pages}
        visible={visible}
        zoom={zoom}
        onZoomChange={setZoom}
        onScaleChange={setScale}
        onPageChange={setPage}
        settings={settings}
        dimmed={dimmed}
        findOpen={findOpen}
        onCloseFind={() => {
          setFindOpen(false);
          viewerRef.current?.focus();
        }}
        page={page}
        noteRequest={noteRequest}
      />
    );
  }

  return (
    <div className="ws-doc" data-visible={visible ? "" : undefined} inert={!visible}>
      <div className="ws-bar" role="toolbar" aria-label={`${doc.label} controls`}>
        <div className="ws-bar__lead">{leading}</div>
        {ready ? (
          <div className="ws-bar__tools">
            <button
              type="button"
              className="ws-ibtn"
              aria-label={`Find in ${doc.label.toLowerCase()}`}
              aria-pressed={findOpen}
              onClick={() => setFindOpen((open) => !open)}
            >
              <Search width={18} height={18} strokeWidth={2} aria-hidden="true" />
            </button>
            <PageControl page={page} count={pageCount} onGo={(index) => viewerRef.current?.goToPage(index)} label={doc.label} />
            <div className="ws-zoom" role="group" aria-label="Zoom">
              <button type="button" className="ws-ibtn" aria-label="Zoom out" onClick={() => zoomStep(-1)} disabled={scale <= 0.26}>
                <Minus width={18} height={18} strokeWidth={2} aria-hidden="true" />
              </button>
              <ZoomSelect zoom={zoom} scale={scale} onChange={setZoom} />
              <button type="button" className="ws-ibtn" aria-label="Zoom in" onClick={() => zoomStep(1)} disabled={scale >= 3.99}>
                <Plus width={18} height={18} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : null}
      </div>
      {body}
    </div>
  );
}

function ReadyDocument({
  viewerRef,
  doc,
  pdf,
  pages,
  visible,
  zoom,
  onZoomChange,
  onScaleChange,
  onPageChange,
  settings,
  dimmed,
  findOpen,
  onCloseFind,
  page,
  noteRequest,
}: {
  viewerRef: RefObject<ViewerHandle | null>;
  doc: WorkspaceDoc;
  pdf: PDFDocumentProxy;
  pages: readonly PageSize[];
  visible: boolean;
  zoom: ZoomSetting;
  onZoomChange: (zoom: ZoomSetting) => void;
  onScaleChange: (scale: number) => void;
  onPageChange: (page: number) => void;
  settings: ToolSettings;
  dimmed: boolean;
  findOpen: boolean;
  onCloseFind: () => void;
  page: number;
  /** Increases when the toolbar's Add note asks for a note in view on this document. */
  noteRequest: number;
}) {
  const annotations = useAnnotations(doc.key);
  const [editNote, setEditNote] = useState<string | null>(null);
  const find = useFind(pdf, pages.length, findOpen, page);
  const { current: currentMatch, matches } = find;
  const handledNote = useRef(noteRequest);

  useEffect(() => {
    const match = currentMatch === null ? null : matches[currentMatch];
    if (match) viewerRef.current?.revealPage(match.page);
  }, [currentMatch, matches, viewerRef]);

  // Add note: near the top left of what is in view, never exactly on another note.
  useEffect(() => {
    if (noteRequest === handledNote.current) return;
    handledNote.current = noteRequest;
    const spot = viewerRef.current?.visibleSpot();
    const size = spot ? pages[spot.page] : undefined;
    if (!spot || !size) return;
    const others = annotationStore
      .get(doc.key)
      .items.filter((item): item is NoteAnnotation => item.kind === "note" && item.page === spot.page);
    let x = Math.min(spot.x, Math.max(0, size.width - NOTE_ROOM.x));
    let y = Math.min(spot.y, Math.max(0, size.height - NOTE_ROOM.y));
    for (let tries = 0; tries < 20 && others.some((other) => Math.abs(other.x - x) < 8 && Math.abs(other.y - y) < 8); tries++) {
      x = Math.min(x + 12, Math.max(0, size.width - NOTE_ROOM.x));
      y = Math.min(y + 12, Math.max(0, size.height - NOTE_ROOM.y));
    }
    const round = (value: number) => Math.round(value * 100) / 100;
    const note: NoteAnnotation = {
      id: newAnnotationId(),
      kind: "note",
      page: spot.page,
      color: settings.color,
      x: round(x),
      y: round(y),
      text: "",
    };
    annotationStore.add(doc.key, note);
    setEditNote(note.id);
  }, [noteRequest, viewerRef, pages, doc.key, settings.color]);

  // Highlight match: the keyboard's way to highlight text (drawing needs a pointer).
  const highlightMatch = () => {
    const boxes = viewerRef.current?.matchBoxes();
    if (!boxes?.size) return;
    annotationStore.addAll(
      doc.key,
      [...boxes].flatMap(([index, list]) => highlightStrokes(index, list, settings.color)),
    );
  };

  const renderOverlay = useCallback(
    (index: number, size: PageSize) => (
      <AnnotationLayer
        docKey={doc.key}
        page={index}
        size={size}
        items={annotations.items}
        settings={settings}
        editNoteId={editNote}
        onEditNote={setEditNote}
      />
    ),
    [doc.key, annotations.items, settings, editNote],
  );

  return (
    <>
      {findOpen ? (
        <FindBar
          find={find}
          label={doc.label}
          onClose={onCloseFind}
          onHighlight={settings.tool ? highlightMatch : undefined}
        />
      ) : null}
      <PdfViewer
        ref={viewerRef}
        doc={pdf}
        pages={pages}
        zoom={zoom}
        onZoomChange={onZoomChange}
        onScaleChange={onScaleChange}
        onPageChange={onPageChange}
        visible={visible}
        highlights={find.highlights}
        renderOverlay={renderOverlay}
        label={`${doc.label} pages`}
        dimmed={dimmed}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
// Find
// ---------------------------------------------------------------------------

interface FindState {
  query: string;
  setQuery: (query: string) => void;
  matches: readonly FindMatch[];
  current: number | null;
  searching: boolean;
  step: (direction: 1 | -1) => void;
  highlights: ReadonlyMap<number, ReturnType<typeof spanHighlights>>;
}

const NO_HIGHLIGHTS = new Map<number, ReturnType<typeof spanHighlights>>();
const NO_MATCHES: readonly FindMatch[] = [];

function useFind(pdf: PDFDocumentProxy, pageCount: number, open: boolean, page: number): FindState {
  const [query, setQuery] = useState("");
  const [texts, setTexts] = useState<PageText[] | null>(null);
  const [debounced, setDebounced] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(query), 180);
    return () => window.clearTimeout(timer);
  }, [query]);

  // Extract text only once find is first used.
  useEffect(() => {
    if (!open || texts) return;
    let cancelled = false;
    Promise.all(Array.from({ length: pageCount }, (_, index) => extractPageText(pdf, index)))
      .then((result) => {
        if (!cancelled) setTexts(result);
      })
      .catch(() => {
        if (!cancelled) setTexts([]);
      });
    return () => {
      cancelled = true;
    };
  }, [open, texts, pdf, pageCount]);

  const matches = useMemo(() => (open && texts ? findMatches(texts, debounced) : NO_MATCHES), [open, texts, debounced]);

  // A new result set starts at the first match on or after the page being read.
  const [cursor, setCursor] = useState<{ matches: readonly FindMatch[]; index: number | null }>({
    matches: NO_MATCHES,
    index: null,
  });
  let current = cursor.index;
  if (cursor.matches !== matches) {
    const from = matches.findIndex((match) => match.page >= page);
    current = matches.length ? (from === -1 ? 0 : from) : null;
    setCursor({ matches, index: current });
  }

  const highlights = useMemo(() => {
    if (!texts || !matches.length) return NO_HIGHLIGHTS;
    const map = new Map<number, ReturnType<typeof spanHighlights>>();
    let first = 0;
    for (let pageIndex = 0; pageIndex < texts.length; pageIndex++) {
      const onPage = matches.filter((match) => match.page === pageIndex);
      if (onPage.length) map.set(pageIndex, spanHighlights(texts[pageIndex]!, onPage, current, first));
      first += onPage.length;
    }
    return map;
  }, [texts, matches, current]);

  const step = useCallback(
    (direction: 1 | -1) => {
      if (!matches.length) return;
      setCursor((prev) => ({
        matches: prev.matches,
        index: ((prev.index ?? -direction) + direction + prev.matches.length) % prev.matches.length,
      }));
    },
    [matches.length],
  );

  return { query, setQuery, matches, current, searching: open && !texts && query.length > 0, step, highlights };
}

function FindBar({
  find,
  label,
  onClose,
  onHighlight,
}: {
  find: FindState;
  label: string;
  onClose: () => void;
  /** While annotating: highlight the current match with the chosen colour. */
  onHighlight?: () => void;
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => inputRef.current?.focus(), []);
  const total = find.matches.length;
  const status = !find.query.trim()
    ? ""
    : find.searching
      ? "Searching…"
      : total === 0
        ? "No matches"
        : `${(find.current ?? 0) + 1} of ${total}${total >= 500 ? "+" : ""}`;

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      find.step(event.shiftKey ? -1 : 1);
    } else if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    }
  };

  return (
    <div className="ws-find" role="search">
      <label htmlFor={inputId} className="sr-only">
        Find in {label.toLowerCase()}
      </label>
      <Search className="ws-find__icon" width={16} height={16} strokeWidth={2} aria-hidden="true" />
      <input
        id={inputId}
        ref={inputRef}
        type="search"
        value={find.query}
        onChange={(event) => find.setQuery(event.target.value)}
        onKeyDown={onKeyDown}
        placeholder={`Find in ${label.toLowerCase()}`}
        autoComplete="off"
        enterKeyHint="search"
      />
      <span className="ws-find__count" aria-live="polite">
        {status}
      </span>
      <button type="button" className="ws-ibtn" aria-label="Previous match" onClick={() => find.step(-1)} disabled={!total}>
        <ChevronUp width={18} height={18} strokeWidth={2} aria-hidden="true" />
      </button>
      <button type="button" className="ws-ibtn" aria-label="Next match" onClick={() => find.step(1)} disabled={!total}>
        <ChevronDown width={18} height={18} strokeWidth={2} aria-hidden="true" />
      </button>
      {onHighlight ? (
        <button
          type="button"
          className="ws-ibtn"
          aria-label="Highlight this match"
          title="Highlight this match"
          onClick={onHighlight}
          disabled={!total || find.current === null}
        >
          <Highlighter width={18} height={18} strokeWidth={2} aria-hidden="true" />
        </button>
      ) : null}
      <button type="button" className="ws-ibtn" aria-label="Close find" onClick={onClose}>
        <X width={18} height={18} strokeWidth={2} aria-hidden="true" />
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page and zoom controls
// ---------------------------------------------------------------------------

function PageControl({ page, count, onGo, label }: { page: number; count: number; onGo: (index: number) => void; label: string }) {
  const inputId = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const go = (index: number) => onGo(Math.max(0, Math.min(count - 1, index)));
  return (
    <div className="ws-pages" role="group" aria-label={`${label} page`}>
      <button type="button" className="ws-ibtn" aria-label="Previous page" onClick={() => go(page - 1)} disabled={page <= 0}>
        <ChevronLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
      </button>
      <label htmlFor={inputId} className="sr-only">
        Page number, {count} pages
      </label>
      <input
        id={inputId}
        className="ws-pages__input"
        inputMode="numeric"
        pattern="[0-9]*"
        value={draft ?? String(page + 1)}
        onFocus={(event) => event.currentTarget.select()}
        onChange={(event) => setDraft(event.target.value.replace(/\D/g, "").slice(0, 4))}
        onBlur={() => setDraft(null)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            const value = Number.parseInt(draft ?? "", 10);
            if (Number.isFinite(value)) go(value - 1);
            setDraft(null);
            event.currentTarget.blur();
          } else if (event.key === "Escape") {
            setDraft(null);
            event.currentTarget.blur();
          }
        }}
      />
      <span className="ws-pages__total" aria-hidden="true">
        / {count}
      </span>
      <button type="button" className="ws-ibtn" aria-label="Next page" onClick={() => go(page + 1)} disabled={page >= count - 1}>
        <ChevronRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
      </button>
    </div>
  );
}

function ZoomSelect({ zoom, scale, onChange }: { zoom: ZoomSetting; scale: number; onChange: (zoom: ZoomSetting) => void }) {
  const percent = `${Math.round(scale * 100)}%`;
  const preset = zoom.mode === "custom" && ZOOM_STEPS.some((step) => Math.abs(step - zoom.scale) < 0.001);
  const value = zoom.mode === "custom" ? (preset ? String(zoom.scale) : "custom") : zoom.mode;
  const options = [
    { value: "fit-width", label: "Fit width" },
    { value: "fit-page", label: "Fit page" },
    ...(value === "custom" ? [{ value: "custom", label: percent }] : []),
    ...ZOOM_STEPS.map((step) => ({ value: String(step), label: `${Math.round(step * 100)}%` })),
  ];
  return (
    <Select
      className="ws-zsel"
      aria-label={`Zoom level, ${percent}`}
      value={value}
      options={options}
      align="end"
      onValueChange={(next) => {
        if (next === "fit-width" || next === "fit-page") onChange({ mode: next });
        else if (next !== "custom") onChange({ mode: "custom", scale: Number(next) });
      }}
    >
      <span aria-hidden="true">{percent}</span>
      {/* The chosen setting ("Fit width") is the value screen readers hear, as with the native select. */}
      <span className="sr-only">{options.find((option) => option.value === value)?.label}</span>
    </Select>
  );
}
