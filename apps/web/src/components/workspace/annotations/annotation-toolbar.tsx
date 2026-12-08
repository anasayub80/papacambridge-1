"use client";

import { ModalDialog, useRadioGroup } from "@papacambridge/ui";
import {
  ChevronLeft,
  ChevronRight,
  Eraser,
  Highlighter,
  MousePointer2,
  PenLine,
  Plus,
  Redo2,
  StickyNote,
  Trash2,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FocusEvent } from "react";
import type { ToolSettings } from "./annotation-layer";
import {
  ANNOTATION_COLORS,
  annotationStore,
  type AnnotationColor,
  type AnnotationDocState,
  type AnnotationTool,
  type SaveStatus,
} from "./store";

type ToolChoice = AnnotationTool | "select";

const TOOLS: ReadonlyArray<{ value: ToolChoice; label: string; Icon: LucideIcon }> = [
  { value: "select", label: "Scroll and select text", Icon: MousePointer2 },
  { value: "pen", label: "Pen", Icon: PenLine },
  { value: "highlighter", label: "Highlighter", Icon: Highlighter },
  { value: "eraser", label: "Eraser", Icon: Eraser },
  { value: "note", label: "Text note", Icon: StickyNote },
];
const TOOL_VALUES = TOOLS.map((tool) => tool.value);

const COLOR_LABELS: Record<AnnotationColor, string> = {
  red: "Red",
  blue: "Blue",
  green: "Green",
  black: "Black",
  yellow: "Yellow",
};

const WIDTHS = [
  { value: "0", label: "Thin" },
  { value: "1", label: "Medium" },
  { value: "2", label: "Thick" },
] as const;
const WIDTH_VALUES = WIDTHS.map((width) => width.value);

const STATUS_TEXT: Record<SaveStatus, string> = {
  empty: "No annotations yet",
  draft: "Unsaved changes",
  saved: "Saved in this tab",
  error: "Not saved: this browser blocked storage",
};

export interface AnnotationToolbarProps {
  settings: ToolSettings;
  onSettingsChange: (settings: ToolSettings) => void;
  /** The document the undo, redo and clear controls act on (the active pane's). */
  docKey: string | null;
  docLabel: string;
  state: AnnotationDocState;
  /** Adds a note in view on the active document and opens it for typing (the keyboard's way in). */
  onAddNote: () => void;
}

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * On narrow screens the tools scroll sideways. Previous and next buttons show only while they
 * overflow (disabled at each end), so it is visible that there is more; Tab still reaches every
 * tool, and a focused tool is brought fully into view.
 */
function useToolOverflow() {
  const ref = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: true, end: true, scrollable: false });

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const now = { start: el.scrollLeft <= 2, end: el.scrollLeft >= max - 2, scrollable: max > 1 };
    setEdge((was) => (was.start === now.start && was.end === now.end && was.scrollable === now.scrollable ? was : now));
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    el.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(schedule) : null;
    observer?.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      observer?.disconnect();
    };
  }, [update]);

  // The tools change width with the chosen tool (Add note takes the width options' place).
  useLayoutEffect(update);

  const step = (direction: 1 | -1) => {
    const el = ref.current;
    if (!el || (direction === -1 ? edge.start : edge.end)) return;
    el.scrollBy({ left: direction * Math.max(88, el.clientWidth * 0.7), behavior: reducedMotion() ? "auto" : "smooth" });
  };

  const reveal = (event: FocusEvent<HTMLDivElement>) => {
    if (edge.scrollable) (event.target as HTMLElement).scrollIntoView({ block: "nearest", inline: "nearest" });
  };

  return { ref, edge, step, reveal };
}

export function AnnotationToolbar({ settings, onSettingsChange, docKey, docLabel, state, onAddNote }: AnnotationToolbarProps) {
  const [confirming, setConfirming] = useState(false);
  const { ref: toolsRef, edge, step, reveal } = useToolOverflow();
  const tool: ToolChoice = settings.tool ?? "select";
  const toolRadio = useRadioGroup({
    values: TOOL_VALUES,
    value: tool,
    onChange: (next) => onSettingsChange({ ...settings, tool: next === "select" ? null : next }),
  });
  const colorRadio = useRadioGroup({
    values: ANNOTATION_COLORS,
    value: settings.color,
    onChange: (color) => onSettingsChange({ ...settings, color }),
  });
  const widthRadio = useRadioGroup({
    values: WIDTH_VALUES,
    value: String(settings.width) as (typeof WIDTH_VALUES)[number],
    onChange: (width) => onSettingsChange({ ...settings, width: Number(width) as ToolSettings["width"] }),
  });
  const strokeTool = settings.tool === "pen" || settings.tool === "highlighter";

  return (
    <div className="ws-annot-row" data-scrollable={edge.scrollable ? "" : undefined}>
      {edge.scrollable ? (
        <button
          type="button"
          className="ws-annot__more"
          tabIndex={-1}
          aria-label="Show earlier tools"
          aria-disabled={edge.start}
          onClick={() => step(-1)}
        >
          <ChevronLeft width={20} height={20} strokeWidth={2} aria-hidden="true" />
        </button>
      ) : null}
      <div ref={toolsRef} className="ws-annot" role="toolbar" aria-label="Annotation tools" onFocus={reveal}>
        <div role="radiogroup" aria-label="Tool" className="ws-annot__group">
          {TOOLS.map(({ value, label, Icon }) => (
            <button
              key={value}
              type="button"
              className="ws-tool"
              {...toolRadio(value)}
              aria-label={label}
              title={label}
              onClick={() => onSettingsChange({ ...settings, tool: value === "select" ? null : value })}
            >
              <Icon width={18} height={18} strokeWidth={2} aria-hidden="true" />
            </button>
          ))}
        </div>

        <span className="ws-annot__sep" aria-hidden="true" />

        <div role="radiogroup" aria-label="Colour" className="ws-annot__group">
          {ANNOTATION_COLORS.map((color) => (
            <button
              key={color}
              type="button"
              className="ws-swatch"
              {...colorRadio(color)}
              aria-label={COLOR_LABELS[color]}
              title={COLOR_LABELS[color]}
              onClick={() => onSettingsChange({ ...settings, color })}
            >
              <span style={{ background: `var(--annot-${color})` }} />
            </button>
          ))}
        </div>

        {settings.tool === "note" ? (
          // The note tool has no widths: its slot holds the keyboard way to add a note instead.
          <div className="ws-annot__group ws-annot__slot">
            <button type="button" className="ws-hbtn ws-annot__add" disabled={!docKey} onClick={onAddNote}>
              <Plus width={18} height={18} strokeWidth={2} aria-hidden="true" />
              <span>Add note</span>
            </button>
          </div>
        ) : (
          <div role="radiogroup" aria-label="Stroke width" className="ws-annot__group ws-annot__slot" data-muted={strokeTool ? undefined : ""}>
            {WIDTHS.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                className="ws-tool"
                {...widthRadio(value)}
                aria-label={`${label} stroke`}
                title={`${label} stroke`}
                onClick={() => onSettingsChange({ ...settings, width: Number(value) as ToolSettings["width"] })}
              >
                <span className="ws-width" data-w={value} aria-hidden="true" />
              </button>
            ))}
          </div>
        )}

        <span className="ws-annot__sep" aria-hidden="true" />

        <div className="ws-annot__group">
          <button
            type="button"
            className="ws-tool"
            aria-label={`Undo on ${docLabel.toLowerCase()}`}
            title="Undo"
            disabled={!docKey || !state.canUndo}
            onClick={() => docKey && annotationStore.undo(docKey)}
          >
            <Undo2 width={18} height={18} strokeWidth={2} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="ws-tool"
            aria-label={`Redo on ${docLabel.toLowerCase()}`}
            title="Redo"
            disabled={!docKey || !state.canRedo}
            onClick={() => docKey && annotationStore.redo(docKey)}
          >
            <Redo2 width={18} height={18} strokeWidth={2} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="ws-tool"
            aria-label={`Clear annotations on ${docLabel.toLowerCase()}`}
            title="Clear annotations"
            disabled={!docKey || state.items.length === 0}
            onClick={() => setConfirming(true)}
          >
            <Trash2 width={18} height={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <p className="ws-annot__status" data-status={state.status} role="status">
          {STATUS_TEXT[state.status]}
        </p>

        <ModalDialog
          open={confirming}
          onOpenChange={setConfirming}
          title="Clear annotations?"
          description={`Removes every mark and note on the ${docLabel.toLowerCase()} in this tab. Undo brings them back until you reload the page.`}
        >
          <div className="ws-confirm">
            <button type="button" className="btn btn--neutral btn--md" onClick={() => setConfirming(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn--danger btn--md"
              onClick={() => {
                if (docKey) annotationStore.clear(docKey);
                setConfirming(false);
              }}
            >
              Clear annotations
            </button>
          </div>
        </ModalDialog>
      </div>
      {edge.scrollable ? (
        <button
          type="button"
          className="ws-annot__more"
          tabIndex={-1}
          aria-label="Show more tools"
          aria-disabled={edge.end}
          onClick={() => step(1)}
        >
          <ChevronRight width={20} height={20} strokeWidth={2} aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
