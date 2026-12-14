"use client";

import dynamic from "next/dynamic";
import { useTheme } from "@/context/theme-provider";
import type { BoardSlug } from "@/data/boards";
import {
  findPastPaperItem,
  getPastPapersFor,
  paperDetail,
  paperHeading,
  seriesDocScopeLabel,
  seriesDocWiderScope,
  seriesLabel,
  type DocKind,
  type PastPaperCollection,
  type PastPaperItem,
} from "@/data/past-papers";
import { isSupportedPaper } from "@/data/mcq/registry";
import { hasInteractivePaper } from "@/data/papers/interactive/catalog";
import type { VideoResource } from "@/data/video/model";
import { rememberedListing } from "@/lib/paper-return";
import { routes } from "@/lib/routes";
import { replaceSearchParams } from "@/lib/url-state";
import type { ThemePreference } from "@papacambridge/theme";
import { useRadioGroup } from "@papacambridge/ui";
// Subpath import: the menu code ships only with the reader, not in the shared UI chunk.
import {
  Menu,
  MenuCheckboxItem,
  MenuItem,
  MenuLabel,
  MenuLinkItem,
  MenuRadioGroup,
  MenuSeparator,
} from "@papacambridge/ui/menu";
import { Select } from "@papacambridge/ui/select";
import {
  ArrowLeft,
  CirclePlay,
  Columns2,
  Download,
  FileText,
  ListChecks,
  Maximize,
  MessagesSquare,
  Minimize,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  PencilLine,
  PenLine,
  Rows2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type MouseEvent,
} from "react";
import type { ToolSettings } from "./annotations/annotation-layer";
import { AnnotationToolbar } from "./annotations/annotation-toolbar";
import { annotationStore, useAnnotations } from "./annotations/store";
import { ASSISTANT_WIDTH, AssistantPanel, assistantMode, loadAssistantBody, type AssistantMode } from "./assistant/assistant-panel";
import type { AssistSession } from "./assistant/assistant-session";
import { studyContext } from "@/lib/assistant/context";
import { suggestedActions } from "@/lib/assistant/suggest";
import type { MappedQuestion } from "@/lib/assistant/samples/respond";
import { setPageTone, usePageTone, type PageTone } from "./page-tone";
import { PaperIndex } from "./paper-index";
import { clampSplit, SplitDivider } from "./split-divider";
import { pickFromWatch, SOLUTION_WIDE, SOLUTION_WIDTH, type SolutionPick } from "./solution/pick";

// The solution panel and its study panel load when the panel first opens (or the button is
// hovered or focused), so a paper without videos, or one whose videos aren't opened, carries neither.
const loadSolutionPanel = () => import("./solution/solution-panel");
const SolutionPanel = dynamic(() => loadSolutionPanel().then((module) => module.SolutionPanel), { ssr: false });
import { ViewerPane, type PaneRequest, type WorkspaceDoc } from "./viewer-pane";

export type WorkspaceView = "single" | "split";

export interface PaperWorkspaceProps {
  board: BoardSlug;
  qualificationSlug: string;
  qualificationName: string;
  subjectSlug: string;
  itemSlug: string;
  initialDoc: DocKind | null;
  initialView: WorkspaceView;
  initialSide: DocKind | null;
  /** The paper's solution videos (1B.6), resolved on the server; none: no Solution button. */
  videos?: readonly VideoResource[];
  /** `?watch=` from a link: opens the solution panel there ("1", "q3"). */
  initialWatch?: string | null;
  /** Names and learner links of the videos' topics. */
  videoTopics?: Readonly<Record<string, { readonly name: string; readonly href: string }>>;
  /** The paper's questions mapped to topics, for the study assistant (prepared MCQ papers only, 1B.7). */
  mappedQuestions?: readonly MappedQuestion[];
}

const THEME_OPTIONS: ReadonlyArray<{ value: ThemePreference; label: string }> = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

const PAGE_TONE_OPTIONS: ReadonlyArray<{ value: PageTone; label: string }> = [
  { value: "theme", label: "Match theme" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

function subscribeMedia(query: string) {
  return (callback: () => void) => {
    const list = window.matchMedia(query);
    list.addEventListener("change", callback);
    return () => list.removeEventListener("change", callback);
  };
}

function useMediaQuery(query: string): boolean {
  const subscribe = useMemo(() => subscribeMedia(query), [query]);
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

const noopSubscribe = () => () => {};
const NO_VIDEOS: readonly VideoResource[] = [];
const NO_TOPICS: Readonly<Record<string, { readonly name: string; readonly href: string }>> = {};
const NO_MAPPED: readonly MappedQuestion[] = [];

/** Wide screens: the reader's last open/closed choice for the index, kept across papers in this
 *  visit (memory only; a reload starts open). Narrow screens always start with it closed. */
let indexPreference: boolean | null = null;

const subscribeFullscreen = (callback: () => void) => {
  document.addEventListener("fullscreenchange", callback);
  return () => document.removeEventListener("fullscreenchange", callback);
};

/** The documents of a paper (QP, MS, insert, per-paper report) or the one series document. */
export function workspaceDocs(
  collection: PastPaperCollection,
  item: PastPaperItem,
  keyBase: string,
): WorkspaceDoc[] {
  const docs = item.type === "paper" ? item.paper.docs : [item.doc];
  return docs.map((doc) => ({
    kind: doc.kind,
    label: collection.rules.docs[doc.kind].label,
    short: collection.rules.docs[doc.kind].short,
    available: doc.available,
    file: doc.file,
    key: `${keyBase}/${doc.kind}`,
  }));
}

/**
 * Picks documents for each pane from the URL, never assuming a pairing exists. A requested
 * document that is missing still opens (it explains itself); the second pane only ever gets an
 * available one.
 */
export function initialPanes(docs: readonly WorkspaceDoc[], doc: DocKind | null, side: DocKind | null) {
  const has = (kind: DocKind | null): kind is DocKind => kind !== null && docs.some((d) => d.kind === kind);
  const ready = (kind: DocKind | null): kind is DocKind => kind !== null && docs.some((d) => d.kind === kind && d.available);
  const primary = has(doc) ? doc : (docs.find((d) => d.available) ?? docs[0]!).kind;
  const preferred = ready(side) && side !== primary ? side : primary !== "ms" && ready("ms") ? "ms" : null;
  const secondary = preferred ?? docs.find((d) => d.kind !== primary && d.available)?.kind ?? primary;
  return { primary, secondary };
}

/** Split view needs two documents that exist: never for a lone document or a missing pair. */
export function canSplitDocs(docs: readonly WorkspaceDoc[]): boolean {
  return docs.filter((doc) => doc.available).length > 1;
}

export function PaperWorkspace(props: PaperWorkspaceProps) {
  const { board, qualificationSlug, subjectSlug, itemSlug } = props;
  const collection = useMemo(
    () => getPastPapersFor(board, qualificationSlug, subjectSlug),
    [board, qualificationSlug, subjectSlug],
  );
  const item = useMemo(() => (collection ? findPastPaperItem(collection, itemSlug) : null), [collection, itemSlug]);
  if (!collection || !item) return null;
  return <Workspace {...props} collection={collection} item={item} />;
}

function Workspace({
  board,
  qualificationSlug,
  qualificationName,
  subjectSlug,
  itemSlug,
  initialDoc,
  initialView,
  initialSide,
  videos = NO_VIDEOS,
  initialWatch = null,
  videoTopics = NO_TOPICS,
  mappedQuestions = NO_MAPPED,
  collection,
  item,
}: PaperWorkspaceProps & { collection: PastPaperCollection; item: PastPaperItem }) {
  const router = useRouter();
  const { preference, setPreference, resolved } = useTheme();
  const pageTone = usePageTone();
  const darkPages = pageTone === "dark" || (pageTone === "theme" && resolved === "dark");
  const rootRef = useRef<HTMLDivElement>(null);
  const panesId = useId();
  const subject = collection.subject;
  const rules = collection.rules;
  const docs = useMemo(
    () => workspaceDocs(collection, item, `${board}/${qualificationSlug}/${subjectSlug}/${itemSlug}`),
    [collection, item, board, qualificationSlug, subjectSlug, itemSlug],
  );
  const canSplit = canSplitDocs(docs);
  const initial = useMemo(() => initialPanes(docs, initialDoc, initialSide), [docs, initialDoc, initialSide]);

  const [primary, setPrimary] = useState<DocKind>(initial.primary);
  const [secondary, setSecondary] = useState<DocKind>(initial.secondary);
  const [view, setView] = useState<WorkspaceView>(canSplit ? initialView : "single");
  const [activePane, setActivePane] = useState<0 | 1>(0);
  const [ratio, setRatio] = useState(0.5);
  const [annotate, setAnnotate] = useState(false);
  const [settings, setSettings] = useState<ToolSettings>({ tool: "pen", color: "red", width: 1 });
  const [dimmed, setDimmed] = useState(false);
  const [request, setRequest] = useState<PaneRequest | null>(null);
  const [qaError, setQaError] = useState<[boolean, boolean]>([false, false]);
  const phone = useMediaQuery("(max-width: 720px)");
  // Index: beside the document on wide screens, over it (with a scrim) on narrow ones.
  const indexId = useId();
  const indexToggleRef = useRef<HTMLButtonElement>(null);
  const wide = useMediaQuery("(min-width: 1061px)");
  const [wideIndex, setWideIndex] = useState(() => indexPreference ?? true);
  const [overlayIndex, setOverlayIndex] = useState(false);
  const overlay = !wide && overlayIndex;
  const indexOpen = wide ? wideIndex : overlayIndex;
  const fullscreen = useSyncExternalStore(subscribeFullscreen, () => Boolean(document.fullscreenElement), () => false);
  // Study assistant (prototype): closed until the student opens it, never restored from the URL.
  const assistantId = useId();
  const assistantTriggerRef = useRef<HTMLButtonElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistQuestion, setAssistQuestion] = useState<string | null>(null);
  const [dockFits, setDockFits] = useState(true);
  // Solution videos (1B.6): the assistant's place, one panel at a time; closed unless a link asks.
  const solutionId = useId();
  const solutionTriggerRef = useRef<HTMLButtonElement>(null);
  const [watch, setWatch] = useState<string | null>(videos.length ? initialWatch : null);
  const [solutionOpen, setSolutionOpen] = useState(() => Boolean(videos.length && initialWatch));
  const [solutionPick, setSolutionPick] = useState<SolutionPick | null>(() => pickFromWatch(videos, initialWatch));
  const [solutionWide, setSolutionWide] = useState(false);
  const [solutionFocus, setSolutionFocus] = useState(false);
  const [solutionUsed, setSolutionUsed] = useState(() => Boolean(videos.length && initialWatch));
  const [solutionFits, setSolutionFits] = useState(true);
  const [solutionWideFits, setSolutionWideFits] = useState(true);
  const canFullscreen = useSyncExternalStore(
    noopSubscribe,
    () => Boolean(document.fullscreenEnabled),
    () => false,
  );

  const split = view === "split";
  const assistantLayout: AssistantMode = phone ? "sheet" : dockFits ? "dock" : "overlay";
  const solutionLayout: AssistantMode = phone ? "sheet" : (solutionWide ? solutionWideFits : solutionFits) ? "dock" : "overlay";
  const assistantSheet = (assistantOpen && assistantLayout === "sheet") || (solutionOpen && solutionLayout === "sheet");
  const auxLayout = assistantOpen ? assistantLayout : solutionOpen && videos.length ? solutionLayout : null;
  const activeIndex: 0 | 1 = split ? activePane : 0;
  const activeKind = activeIndex === 1 ? secondary : primary;
  const activeDoc = docs.find((doc) => doc.kind === activeKind) ?? docs[0]!;
  const activeAnnotations = useAnnotations(activeDoc.key);
  const effectiveSettings = useMemo<ToolSettings>(() => (annotate ? settings : { ...settings, tool: null }), [annotate, settings]);

  // Shareable URL: the document(s) and view, without a navigation.
  useEffect(() => {
    replaceSearchParams({
      doc: primary === docs[0]!.kind ? null : primary,
      view: split ? "split" : null,
      side: split && secondary !== initialPanes(docs, primary, null).secondary ? secondary : null,
      watch,
    });
  }, [primary, secondary, split, docs, watch]);

  // Back returns to the filtered listing the paper was opened from, when there is one.
  const listingPath = routes.pastPapers(board, qualificationSlug, subjectSlug);
  const learnerPath = routes.learnSubjectPapers(board, qualificationSlug, subjectSlug);
  const topicalPath = routes.topical(board, qualificationSlug, subjectSlug);
  // Read after hydration (the server never knows it), so server and client markup agree.
  const remembered = useSyncExternalStore(
    noopSubscribe,
    () => rememberedListing([listingPath, learnerPath], topicalPath),
    () => null,
  );
  const back = {
    href: remembered ?? listingPath,
    remembered: remembered !== null,
    topical: remembered?.startsWith(topicalPath) ?? false,
  };
  const onBack = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!back.remembered || event.metaKey || event.ctrlKey || event.shiftKey || window.history.length < 2) return;
    event.preventDefault();
    router.back();
  };

  // Write pending annotations when the tab is hidden or the page is left.
  useEffect(() => {
    const flush = () => annotationStore.flush();
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flush);
    return () => {
      flush();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flush);
    };
  }, []);

  // Asks the active pane's visible document to open find or add a note in view.
  const sendRequest = useCallback(
    (kind: PaneRequest["kind"]) => setRequest((prev) => ({ kind, pane: activeIndex, n: (prev?.n ?? 0) + 1 })),
    [activeIndex],
  );

  // Workspace shortcuts: find, and undo/redo while annotating (never while typing).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const mod = event.metaKey || event.ctrlKey;
      if (!mod || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === "f") {
        // The phone assistant covers the paper: leave Ctrl/Cmd+F to the browser there.
        if (assistantSheet) return;
        event.preventDefault();
        sendRequest("find");
        return;
      }
      const target = event.target as HTMLElement | null;
      const typing = target?.closest("input, textarea, select, [role='combobox'], [role='listbox'], [contenteditable='true']");
      if (!annotate || typing) return;
      if (key === "z" && !event.shiftKey) {
        event.preventDefault();
        annotationStore.undo(activeDoc.key);
      } else if ((key === "z" && event.shiftKey) || key === "y") {
        event.preventDefault();
        annotationStore.redo(activeDoc.key);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [annotate, activeDoc.key, sendRequest, assistantSheet]);

  // Dock the assistant only while the document keeps a readable width beside it (the index
  // column counts when it is open beside the document); otherwise it lies over the document.
  useLayoutEffect(() => {
    const element = bodyRef.current;
    if (!element || typeof ResizeObserver !== "function") return;
    const check = () => {
      const index = wide ? (element.querySelector<HTMLElement>(":scope > .ws-index")?.offsetWidth ?? 0) : 0;
      const fits = (width: number) => assistantMode({ phone: false, bodyWidth: element.clientWidth, indexWidth: index, split, width }) === "dock";
      setDockFits(fits(ASSISTANT_WIDTH));
      setSolutionFits(fits(SOLUTION_WIDTH));
      setSolutionWideFits(fits(SOLUTION_WIDE));
    };
    check();
    const observer = new ResizeObserver(check);
    observer.observe(element);
    return () => observer.disconnect();
  }, [wide, wideIndex, split]);

  const closeAssistant = useCallback(() => {
    setAssistantOpen(false);
    // Beside or over the document, focus goes back to the button; the phone sheet (a dialog)
    // returns it itself.
    if (!phone) assistantTriggerRef.current?.focus();
  }, [phone]);

  const closeSolution = useCallback(() => {
    setSolutionOpen(false);
    setSolutionFocus(false);
    // Closed: a refresh no longer reopens it.
    setWatch(null);
    if (!phone) solutionTriggerRef.current?.focus();
  }, [phone]);
  const toggleSolution = () => {
    if (solutionOpen) {
      closeSolution();
      return;
    }
    setAssistantOpen(false);
    setSolutionPick((was) => was ?? pickFromWatch(videos, null));
    setSolutionFocus(true);
    setSolutionUsed(true);
    setSolutionOpen(true);
  };

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    else void rootRef.current?.requestFullscreen().catch(() => {});
  }, []);

  const selectPrimary = (kind: DocKind) => {
    setPrimary(kind);
    if (split && kind === secondary) setSecondary(primary);
  };
  const selectSecondary = (kind: DocKind) => {
    setSecondary(kind);
    if (kind === primary) setPrimary(secondary);
  };
  const isReady = (kind: DocKind) => docs.some((doc) => doc.kind === kind && doc.available);
  const toggleSplit = () => {
    if (!canSplit) return;
    if (!split && (secondary === primary || !isReady(secondary))) setSecondary(initialPanes(docs, primary, null).secondary);
    setView(split ? "single" : "split");
    setActivePane(0);
  };

  const toggleIndex = () => {
    if (wide) {
      indexPreference = !wideIndex;
      setWideIndex(!wideIndex);
    } else {
      setOverlayIndex(!overlayIndex);
    }
  };
  const closeOverlay = () => {
    setOverlayIndex(false);
    indexToggleRef.current?.focus();
  };
  // An index entry of the open paper switches the active pane in place.
  const showDoc = (kind: DocKind) => {
    if (split && activePane === 1) selectSecondary(kind);
    else selectPrimary(kind);
    if (overlay) closeOverlay();
  };

  // Header text
  const code = subject.code ? ` ${subject.code}` : "";
  let title: string;
  let detail: string[];
  if (item.type === "paper") {
    title = `${subject.name}${code} · ${paperHeading(collection, item.paper)}`;
    detail = [item.paper.identifier, seriesLabel(item.group), paperDetail(item.paper)].filter((part): part is string => Boolean(part));
  } else {
    title = `${subject.name}${code} · ${rules.docs[item.doc.kind].label}`;
    detail = [seriesLabel(item.group), seriesDocScopeLabel(collection, item.doc, qualificationName)];
  }
  const shortTitle = item.type === "paper" ? (item.paper.identifier ?? paperHeading(collection, item.paper)) : rules.docs[item.doc.kind].label;
  const shortDetail = `${subject.name}${code} · ${seriesLabel(item.group)}`;

  const relatedSeries = item.type === "paper" ? item.group.docs.filter((doc) => doc.available) : [];
  // A prepared multiple-choice paper can also be solved online (free, Phase 1B.3).
  const solveHref =
    item.type === "paper" &&
    /multiple choice/i.test(item.paper.title ?? "") &&
    isSupportedPaper(`${board}/${qualificationSlug}/${subjectSlug}`, { paper: item.paper.paper, year: item.paper.year, variant: item.paper.variant ?? null })
      ? routes.mcqPaper(board, qualificationSlug, subjectSlug, item.paper.slug)
      : null;
  // A retyped written paper can be answered online, part by part (option B prototype).
  const answerHref =
    item.type === "paper" && hasInteractivePaper(`${board}/${qualificationSlug}/${subjectSlug}`, item.paper.slug)
      ? routes.paperAnswer(board, qualificationSlug, subjectSlug, item.paper.slug)
      : null;

  const paperName = item.type === "paper" ? paperHeading(collection, item.paper) : rules.docs[item.doc.kind].label;
  const assistantContext = studyContext({
    kind: "paper",
    mode: "reading",
    title: `${subject.name}${code} · ${paperName}`,
    detail: `${seriesLabel(item.group)} · reading the ${activeDoc.label.toLowerCase()}`,
    limitation: mappedQuestions.length
      ? "The assistant doesn't read the PDF. It can say which topic each question covers and where to practise it."
      : "The assistant doesn't read the PDF, and this paper's questions aren't mapped to topics. It can give general study advice.",
    ref: {
      subjectKey: `${board}/${qualificationSlug}/${subjectSlug}`,
      resource: { type: "paper", id: itemSlug, version: null },
      document: activeDoc.kind,
    },
  });
  const assistantSession: AssistSession = {
    context: assistantContext,
    material: { kind: "paper", subject: `${subject.name}${code}`, paper: paperName, mapped: mappedQuestions, solveHref },
    offered: [...suggestedActions(assistantContext), ...(mappedQuestions.length ? (["paper-question"] as const) : []), ...(videos.length ? (["paper-watch"] as const) : [])],
    backLabel: "Back to paper",
    subject: "this paper",
    ...(mappedQuestions.length
      ? {
          picker: {
            param: "question" as const,
            label: "Question",
            options: mappedQuestions.map((entry) => ({ value: String(entry.number), label: `Question ${entry.number}` })),
            value: assistQuestion,
            onChange: setAssistQuestion,
          },
        }
      : {}),
    ...(videos.length
      ? {
          controls: {
            "open-solution": {
              label: "Watch the solution",
              run: () => {
                setAssistantOpen(false);
                setSolutionPick(pickFromWatch(videos, assistQuestion ? `q${assistQuestion}` : null));
                setSolutionFocus(true);
                setSolutionUsed(true);
                setSolutionOpen(true);
              },
            },
          },
        }
      : {}),
  };

  // Offer only documents that exist (plus a missing one opened from a link, so the switch shows it).
  const switchDocs = docs.filter((doc) => doc.available || doc.kind === primary);
  const docSwitch = (placement: "header" | "dock") =>
    !split && switchDocs.length > 1 ? (
      <DocSwitch docs={switchDocs} value={primary} onChange={selectPrimary} placement={placement} />
    ) : null;

  const assistantButton = (placement: "header" | "dock") => (
    <button
      ref={placement === "header" ? assistantTriggerRef : undefined}
      type="button"
      className={`ws-hbtn ws-hbtn--${placement} ws-asst-btn`}
      aria-expanded={assistantOpen}
      aria-controls={assistantOpen ? assistantId : undefined}
      onPointerEnter={() => void loadAssistantBody()}
      onFocus={() => void loadAssistantBody()}
      onClick={() => {
        // One panel at a time: the assistant takes the solution panel's place.
        if (!assistantOpen && solutionOpen) {
          setSolutionOpen(false);
          setWatch(null);
        }
        setAssistantOpen((open) => !open);
      }}
    >
      <MessagesSquare width={18} height={18} strokeWidth={2} aria-hidden="true" />
      <span>
        <span className="sr-only">Study</span> Assistant
      </span>
    </button>
  );

  const solutionButton = (placement: "header" | "dock") =>
    videos.length ? (
      <button
        ref={placement === "header" ? solutionTriggerRef : undefined}
        type="button"
        className={`ws-hbtn ws-hbtn--${placement} ws-sol-btn`}
        aria-expanded={solutionOpen}
        aria-controls={solutionOpen ? solutionId : undefined}
        onPointerEnter={() => void loadSolutionPanel()}
        onFocus={() => void loadSolutionPanel()}
        onClick={toggleSolution}
      >
        <CirclePlay width={18} height={18} strokeWidth={2} aria-hidden="true" />
        <span>Video solution</span>
      </button>
    ) : null;

  const splitButton = (placement: "header" | "dock") =>
    canSplit ? (
      <button
        type="button"
        className={`ws-hbtn ws-hbtn--${placement}`}
        aria-pressed={split}
        onClick={toggleSplit}
      >
        {phone ? <Rows2 width={18} height={18} strokeWidth={2} aria-hidden="true" /> : <Columns2 width={18} height={18} strokeWidth={2} aria-hidden="true" />}
        <span>Split view</span>
      </button>
    ) : null;

  const pane = (index: 0 | 1) => {
    const kind = index === 0 ? primary : secondary;
    const onSelect = index === 0 ? selectPrimary : selectSecondary;
    const doc = docs.find((candidate) => candidate.kind === kind)!;
    const position = phone ? (index === 0 ? "top" : "bottom") : index === 0 ? "left" : "right";
    const leading = split ? (
      <PanePicker
        docs={docs.filter((candidate) => candidate.available || candidate.kind === kind)}
        value={kind}
        onChange={onSelect}
        label={`Document in ${position} pane`}
      />
    ) : (
      <FitLabel className="ws-bar__title" label={doc.label} short={doc.short} />
    );
    return (
      <ViewerPane
        key={index}
        docs={docs}
        current={kind}
        leading={leading}
        active={!split || activePane === index}
        onActivate={() => setActivePane(index)}
        settings={effectiveSettings}
        dimmed={dimmed}
        request={request?.pane === index ? request : null}
        onFallback={onSelect}
        simulateError={qaError[index]}
        name={split ? `${position[0]!.toUpperCase()}${position.slice(1)} pane: ${doc.label}` : doc.label}
      />
    );
  };

  return (
    <div
      ref={rootRef}
      className="ws"
      data-view={view}
      data-index={wideIndex ? "open" : "closed"}
      data-overlay={overlay ? "" : undefined}
      data-annotate={annotate ? "" : undefined}
      data-fullscreen={fullscreen ? "" : undefined}
      data-pages={darkPages ? "dark" : "light"}
      data-assistant={auxLayout && !phone ? auxLayout : undefined}
      style={solutionOpen && !assistantOpen && videos.length ? ({ ["--asst-w" as string]: `${solutionWide ? SOLUTION_WIDE : SOLUTION_WIDTH}px` } as CSSProperties) : undefined}
      onKeyDown={(event) => {
        if (overlay && event.key === "Escape" && !event.defaultPrevented) {
          event.preventDefault();
          closeOverlay();
        }
      }}
    >
      <header className="ws-head">
        <Link
          href={back.href}
          className="ws-back"
          onClick={onBack}
          aria-label={`Back to ${subject.name} ${back.topical ? "topical papers" : "past papers"}`}
        >
          <ArrowLeft width={20} height={20} strokeWidth={2} aria-hidden="true" />
          <span className="ws-back__text">{back.topical ? "Topical papers" : "Past papers"}</span>
        </Link>
        <button
          ref={indexToggleRef}
          type="button"
          className="ws-ibtn ws-ibtn--line ws-index-toggle"
          aria-expanded={indexOpen}
          aria-controls={indexId}
          aria-label="Documents in this series"
          title={indexOpen ? "Hide documents in this series" : "Show documents in this series"}
          onClick={toggleIndex}
        >
          {indexOpen ? (
            <PanelLeftClose width={18} height={18} strokeWidth={2} aria-hidden="true" />
          ) : (
            <PanelLeftOpen width={18} height={18} strokeWidth={2} aria-hidden="true" />
          )}
        </button>
        <div className="ws-head__title">
          <h1>
            <span className="ws-head__long">{title}</span>
            <span className="ws-head__short" aria-hidden="true">
              {shortTitle}
            </span>
          </h1>
          <p>
            <span className="ws-head__dlong">{detail.join(" · ")}</span>
            <span className="ws-head__dshort">{shortDetail}</span>
            <span className="sr-only">, </span>
            <span className="ws-head__tag">Synthetic sample</span>
          </p>
        </div>
        <div className="ws-head__switch">{docSwitch("header")}</div>
        <div className="ws-head__actions">
          {/* The paper's related resources, the same as its row in the files list (owner brief,
              14 Dec 2026): Solve (a prepared multiple-choice paper), Answer (a retyped written paper)
              and the video solution, each only when it exists for this exact paper. */}
          {solveHref ? (
            <Link href={solveHref} className="ws-hbtn ws-hbtn--answer" title="Solve this paper online and get marked">
              <ListChecks width={18} height={18} strokeWidth={2} aria-hidden="true" />
              <span className="ws-head__long">Solve online</span>
            </Link>
          ) : null}
          {answerHref ? (
            <Link href={answerHref} className="ws-hbtn ws-hbtn--answer" title="Answer this paper online, part by part">
              <PencilLine width={18} height={18} strokeWidth={2} aria-hidden="true" />
              <span className="ws-head__long">Answer this paper</span>
            </Link>
          ) : null}
          {splitButton("header")}
          <button type="button" className="ws-hbtn" aria-pressed={annotate} onClick={() => setAnnotate((on) => !on)}>
            <PenLine width={18} height={18} strokeWidth={2} aria-hidden="true" />
            <span>Annotate</span>
          </button>
          {solutionButton("header")}
          {assistantButton("header")}
          {canFullscreen ? (
            <button
              type="button"
              className="ws-ibtn ws-ibtn--line ws-only-wide"
              aria-label={fullscreen ? "Exit full screen" : "Full screen"}
              title={fullscreen ? "Exit full screen" : "Full screen"}
              onClick={toggleFullscreen}
            >
              {fullscreen ? (
                <Minimize width={18} height={18} strokeWidth={2} aria-hidden="true" />
              ) : (
                <Maximize width={18} height={18} strokeWidth={2} aria-hidden="true" />
              )}
            </button>
          ) : null}
          <Menu
            trigger={
              <button type="button" className="ws-ibtn ws-ibtn--line" aria-label="More options">
                <MoreHorizontal width={18} height={18} strokeWidth={2} aria-hidden="true" />
              </button>
            }
          >
            {solveHref ? (
              <MenuLinkItem href={solveHref}>
                <ListChecks width={18} height={18} strokeWidth={2} aria-hidden="true" />
                <span>Solve this paper online</span>
              </MenuLinkItem>
            ) : null}
            {answerHref ? (
              <MenuLinkItem href={answerHref}>
                <PencilLine width={18} height={18} strokeWidth={2} aria-hidden="true" />
                <span>Answer this paper online</span>
              </MenuLinkItem>
            ) : null}
            {activeDoc.available ? (
              <MenuLinkItem href={activeDoc.file} download={`papacambridge-synthetic-sample-${activeDoc.kind}.pdf`}>
                <Download width={18} height={18} strokeWidth={2} aria-hidden="true" />
                <span>Download sample PDF ({activeDoc.short})</span>
              </MenuLinkItem>
            ) : null}
            {relatedSeries.length ? (
              <>
                <MenuSeparator />
                <MenuLabel>For the whole series</MenuLabel>
                {relatedSeries.map((doc) => {
                  // "For the whole series" already says what it covers; only a wider scope needs a line.
                  const wider = seriesDocWiderScope(doc, qualificationName);
                  return (
                    <MenuItem
                      key={doc.slug}
                      onClick={() => router.push(routes.paper(board, qualificationSlug, subjectSlug, doc.slug))}
                    >
                      <FileText width={18} height={18} strokeWidth={2} aria-hidden="true" />
                      <span>
                        {rules.docs[doc.kind].label}
                        {wider ? <span className="ws-menu-sub">{wider}</span> : null}
                      </span>
                    </MenuItem>
                  );
                })}
              </>
            ) : null}
            {item.type === "series" ? (
              <>
                <MenuSeparator />
                <MenuItem
                  onClick={() =>
                    router.push(
                      routes.pastPapers(board, qualificationSlug, subjectSlug, {
                        year: String(item.group.year),
                        session: item.group.session.id,
                      }),
                    )
                  }
                >
                  <FileText width={18} height={18} strokeWidth={2} aria-hidden="true" />
                  <span>Papers in {seriesLabel(item.group)}</span>
                </MenuItem>
              </>
            ) : null}
            <MenuSeparator />
            <MenuCheckboxItem checked={dimmed} onCheckedChange={setDimmed}>
              Dim pages
              <span className="ws-menu-sub">Lowers page brightness</span>
            </MenuCheckboxItem>
            {canFullscreen ? (
              <MenuItem onClick={toggleFullscreen}>
                {fullscreen ? (
                  <Minimize width={18} height={18} strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Maximize width={18} height={18} strokeWidth={2} aria-hidden="true" />
                )}
                <span>{fullscreen ? "Exit full screen" : "Full screen"}</span>
              </MenuItem>
            ) : null}
            <MenuSeparator />
            <MenuRadioGroup label="Pages" value={pageTone} onValueChange={setPageTone} options={PAGE_TONE_OPTIONS} />
            <MenuSeparator />
            <MenuRadioGroup label="Theme" value={preference} onValueChange={(next) => setPreference(next)} options={THEME_OPTIONS} />
            {process.env.PC_FIXTURES === "1" ? (
              <>
                <MenuSeparator />
                <MenuLabel>Prototype QA (dev only)</MenuLabel>
                <MenuCheckboxItem
                  checked={qaError[split ? activePane : 0]}
                  onCheckedChange={(checked) =>
                    setQaError((prev) => {
                      const next: [boolean, boolean] = [...prev];
                      next[split ? activePane : 0] = checked;
                      return next;
                    })
                  }
                >
                  Simulate a load error in the {split ? "active" : ""} pane
                </MenuCheckboxItem>
              </>
            ) : null}
          </Menu>
        </div>
      </header>

      <div className="ws-body" ref={bodyRef}>
        <PaperIndex
          id={indexId}
          board={board}
          qualificationSlug={qualificationSlug}
          qualificationName={qualificationName}
          subjectSlug={subjectSlug}
          collection={collection}
          item={item}
          itemSlug={itemSlug}
          panes={{ primary, secondary: split ? secondary : null, active: split ? activePane : 0 }}
          overlay={overlay}
          onShowDoc={showDoc}
        />
        {overlay ? <div className="ws-scrim" aria-hidden="true" onClick={closeOverlay} /> : null}

        <div className="ws-main" inert={overlay}>
          {annotate ? (
            <AnnotationToolbar
              settings={settings}
              onSettingsChange={setSettings}
              docKey={activeDoc.available ? activeDoc.key : null}
              docLabel={activeDoc.label}
              state={activeAnnotations}
              onAddNote={() => sendRequest("note")}
            />
          ) : null}

          <div
            id={panesId}
            className="ws-panes"
            data-orientation={phone ? "stacked" : "side"}
            style={split ? { gridTemplateColumns: phone ? undefined : `${ratio}fr 12px ${1 - ratio}fr`, gridTemplateRows: phone ? `${ratio}fr 12px ${1 - ratio}fr` : undefined } : undefined}
          >
            {pane(0)}
            {split ? (
              <>
                <SplitDivider ratio={ratio} onChange={(next) => setRatio(clampSplit(next))} orientation={phone ? "horizontal" : "vertical"} controls={panesId} />
                {pane(1)}
              </>
            ) : null}
          </div>

          {/* Phones: inside the main column, so the open index and its scrim cover it too. */}
          <div className="ws-dock">
            {docSwitch("dock")}
            {splitButton("dock")}
            {solutionButton("dock")}
            {assistantButton("dock")}
          </div>
        </div>

        {/* After the document, so opening it never unmounts a pane (page, zoom and notes stay). */}
        <AssistantPanel
          id={assistantId}
          open={assistantOpen}
          mode={assistantLayout}
          session={assistantSession}
          onClose={closeAssistant}
          covered={overlay}
        />
        {videos.length && solutionPick && solutionUsed ? (
          <SolutionPanel
            id={solutionId}
            open={solutionOpen}
            mode={solutionLayout}
            expanded={solutionWide}
            onToggleExpand={() => setSolutionWide((was) => !was)}
            onClose={closeSolution}
            covered={overlay}
            videos={videos}
            pick={solutionPick}
            onPick={setSolutionPick}
            paperLabel={item.type === "paper" ? `${paperHeading(collection, item.paper)} · ${seriesLabel(item.group)}` : seriesLabel(item.group)}
            topics={videoTopics}
            from={routes.paper(board, qualificationSlug, subjectSlug, itemSlug, { watch: "1" })}
            solveHref={solveHref}
            focusOnOpen={solutionFocus}
          />
        ) : null}
      </div>
    </div>
  );
}

function DocSwitch({
  docs,
  value,
  onChange,
  placement,
}: {
  docs: readonly WorkspaceDoc[];
  value: DocKind;
  onChange: (kind: DocKind) => void;
  placement: "header" | "dock";
}) {
  const values = docs.map((doc) => doc.kind);
  const radio = useRadioGroup({ values, value, onChange });
  return (
    <div role="radiogroup" aria-label="Document" className={`ws-switch ws-switch--${placement}`}>
      {docs.map((doc) => (
        <button
          key={doc.kind}
          type="button"
          className="ws-switch__opt"
          {...radio(doc.kind)}
          data-off={doc.available ? undefined : ""}
          onClick={() => onChange(doc.kind)}
        >
          {/* Phones show the short label; the long one stays in the accessible name. */}
          <span className="ws-switch__short">{doc.short} </span>
          <span className="ws-switch__long">{doc.label}</span>
          {doc.available ? null : <span className="sr-only"> (not available)</span>}
        </button>
      ))}
    </div>
  );
}

function PanePicker({
  docs,
  value,
  onChange,
  label,
}: {
  docs: readonly WorkspaceDoc[];
  value: DocKind;
  onChange: (kind: DocKind) => void;
  label: string;
}) {
  const current = docs.find((doc) => doc.kind === value)!;
  const options = docs.map((doc) => ({ value: doc.kind, label: doc.available ? doc.label : `${doc.label} (not available)` }));
  return (
    // The trigger is the bar lead's first child, so FitLabel measures its padding and arrow.
    <Select className="ws-picker" aria-label={label} value={value} options={options} onValueChange={onChange}>
      {/* The full name stays the control's value for screen readers; QP/MS/MI only shows when it doesn't fit. */}
      <FitLabel className="ws-picker__text" label={current.label} short={current.short} />
    </Select>
  );
}

/**
 * A document name for the narrow pane bar: the full name ("Marking instructions") while it fits
 * beside the page and zoom controls, else the short one ("MI"). Measured, not a fixed width,
 * because names differ in length between boards. The full name stays the accessible name.
 */
function FitLabel({ label, short, className }: { label: string; short: string; className: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [compact, setCompact] = useState(false);

  useLayoutEffect(() => {
    const element = ref.current;
    // The space the bar leaves for its leading control, and the control's own box (a picker's
    // padding and arrow) around its text.
    const lead = element?.closest<HTMLElement>(".ws-bar__lead");
    const box = lead?.firstElementChild as HTMLElement | null | undefined;
    const measure = element?.querySelector<HTMLElement>(".ws-fit__measure");
    if (!element || !lead || !box || !measure || typeof ResizeObserver !== "function") return;
    const check = () => {
      // This label's own box is clipped to what fits; the measure copy keeps the full width.
      const chrome = box.offsetWidth - element.offsetWidth;
      setCompact(measure.offsetWidth + chrome > lead.clientWidth + 0.5);
    };
    check();
    const observer = new ResizeObserver(check);
    observer.observe(lead);
    return () => observer.disconnect();
  }, [label]);

  return (
    <span ref={ref} className={`ws-fit ${className}`} data-compact={compact ? "" : undefined}>
      <span className="ws-fit__long">{label}</span>
      <span className="ws-fit__short" aria-hidden="true">
        {short}
      </span>
      <span className="ws-fit__measure" aria-hidden="true">
        {label}
      </span>
    </span>
  );
}
