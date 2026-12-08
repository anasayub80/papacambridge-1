"use client";

import { useTheme } from "@/context/theme-provider";
import type { BoardSlug } from "@/data/boards";
import {
  findPastPaperItem,
  getPastPapersFor,
  paperDetail,
  paperHeading,
  seriesDocScopeLabel,
  seriesLabel,
  type DocKind,
  type PastPaperCollection,
  type PastPaperItem,
} from "@/data/past-papers";
import { rememberedListing } from "@/lib/paper-return";
import { SHOW_PROTOTYPE_QA_CONTROLS } from "@/lib/prototype-qa";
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
import {
  ArrowLeft,
  Columns2,
  Download,
  FileText,
  Maximize,
  Minimize,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  PenLine,
  Rows2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type MouseEvent } from "react";
import type { ToolSettings } from "./annotations/annotation-layer";
import { AnnotationToolbar } from "./annotations/annotation-toolbar";
import { annotationStore, useAnnotations } from "./annotations/store";
import { PaperIndex } from "./paper-index";
import { clampSplit, SplitDivider } from "./split-divider";
import { ViewerPane, type WorkspaceDoc } from "./viewer-pane";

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
}

const THEME_OPTIONS: ReadonlyArray<{ value: ThemePreference; label: string }> = [
  { value: "system", label: "System" },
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
  collection,
  item,
}: PaperWorkspaceProps & { collection: PastPaperCollection; item: PastPaperItem }) {
  const router = useRouter();
  const { preference, setPreference } = useTheme();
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
  const [findRequest, setFindRequest] = useState(0);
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
  const canFullscreen = useSyncExternalStore(
    noopSubscribe,
    () => Boolean(document.fullscreenEnabled),
    () => false,
  );

  const split = view === "split";
  const activeKind = split && activePane === 1 ? secondary : primary;
  const activeDoc = docs.find((doc) => doc.kind === activeKind) ?? docs[0]!;
  const activeAnnotations = useAnnotations(activeDoc.key);
  const effectiveSettings = useMemo<ToolSettings>(() => (annotate ? settings : { ...settings, tool: null }), [annotate, settings]);

  // Shareable URL: the document(s) and view, without a navigation.
  useEffect(() => {
    replaceSearchParams({
      doc: primary === docs[0]!.kind ? null : primary,
      view: split ? "split" : null,
      side: split && secondary !== initialPanes(docs, primary, null).secondary ? secondary : null,
    });
  }, [primary, secondary, split, docs]);

  // Back returns to the filtered listing the paper was opened from, when there is one.
  const listingPath = routes.pastPapers(board, qualificationSlug, subjectSlug);
  // Read after hydration (the server never knows it), so server and client markup agree.
  const remembered = useSyncExternalStore(
    noopSubscribe,
    () => rememberedListing(listingPath),
    () => null,
  );
  const back = { href: remembered ?? listingPath, remembered: remembered !== null };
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

  // Workspace shortcuts: find, and undo/redo while annotating (never while typing).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const mod = event.metaKey || event.ctrlKey;
      if (!mod || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === "f") {
        event.preventDefault();
        setFindRequest((n) => n + 1);
        return;
      }
      const target = event.target as HTMLElement | null;
      const typing = target?.closest("input, textarea, select, [contenteditable='true']");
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
  }, [annotate, activeDoc.key]);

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

  // Offer only documents that exist (plus a missing one opened from a link, so the switch shows it).
  const switchDocs = docs.filter((doc) => doc.available || doc.kind === primary);
  const docSwitch = (placement: "header" | "dock") =>
    !split && switchDocs.length > 1 ? (
      <DocSwitch docs={switchDocs} value={primary} onChange={selectPrimary} placement={placement} />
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
      <span className="ws-bar__title">{doc.label}</span>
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
        findRequest={!split || activePane === index ? findRequest : 0}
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
      onKeyDown={(event) => {
        if (overlay && event.key === "Escape" && !event.defaultPrevented) {
          event.preventDefault();
          closeOverlay();
        }
      }}
    >
      <header className="ws-head">
        <Link href={back.href} className="ws-back" onClick={onBack} aria-label={`Back to ${subject.name} past papers`}>
          <ArrowLeft width={20} height={20} strokeWidth={2} aria-hidden="true" />
          <span className="ws-back__text">Past papers</span>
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
            <span className="ws-head__tag">Synthetic sample</span>
          </p>
        </div>
        <div className="ws-head__switch">{docSwitch("header")}</div>
        <div className="ws-head__actions">
          {splitButton("header")}
          <button type="button" className="ws-hbtn" aria-pressed={annotate} onClick={() => setAnnotate((on) => !on)}>
            <PenLine width={18} height={18} strokeWidth={2} aria-hidden="true" />
            <span>Annotate</span>
          </button>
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
                {relatedSeries.map((doc) => (
                  <MenuItem
                    key={doc.slug}
                    onClick={() => router.push(routes.paper(board, qualificationSlug, subjectSlug, doc.slug))}
                  >
                    <FileText width={18} height={18} strokeWidth={2} aria-hidden="true" />
                    <span>
                      {rules.docs[doc.kind].label}
                      <span className="ws-menu-sub">{seriesDocScopeLabel(collection, doc, qualificationName)}</span>
                    </span>
                  </MenuItem>
                ))}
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
              <span className="ws-menu-sub">Lowers page brightness; colours are not inverted</span>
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
            <MenuRadioGroup label="Theme" value={preference} onValueChange={(next) => setPreference(next)} options={THEME_OPTIONS} />
            {SHOW_PROTOTYPE_QA_CONTROLS ? (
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

      <div className="ws-body">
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
          </div>
        </div>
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
  return (
    <span className="ws-picker">
      <span aria-hidden="true">{current.label}</span>
      <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value as DocKind)}>
        {docs.map((doc) => (
          <option key={doc.kind} value={doc.kind}>
            {doc.label}
            {doc.available ? "" : " (not available)"}
          </option>
        ))}
      </select>
    </span>
  );
}
