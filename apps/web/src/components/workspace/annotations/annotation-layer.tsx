"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import type { PageSize } from "../use-pdf-document";
import {
  annotationStore,
  hitStrokes,
  newAnnotationId,
  strokePath,
  WIDTH_PRESETS,
  type Annotation,
  type AnnotationColor,
  type AnnotationTool,
  type NoteAnnotation,
  type StrokeAnnotation,
} from "./store";

export interface ToolSettings {
  /** Null: annotations are shown but the page scrolls and selects text as normal. */
  tool: AnnotationTool | null;
  color: AnnotationColor;
  width: 0 | 1 | 2;
}

export interface AnnotationLayerProps {
  docKey: string;
  page: number;
  size: PageSize;
  items: readonly Annotation[];
  settings: ToolSettings;
  /** A note to open for editing (created from the toolbar). */
  editNoteId: string | null;
  onEditNote: (id: string | null) => void;
}

const ERASER_RADIUS = 6;
/** Arrow keys move a note this far, in page points; with Shift, further. */
const NUDGE = 4;
const NUDGE_FAR = 24;
/** A note moved from the keyboard keeps at least this much of itself on the page, in page points. */
const KEEP_ON_PAGE = 12;
const ARROWS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

export function AnnotationLayer({ docKey, page, size, items, settings, editNoteId, onEditNote }: AnnotationLayerProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [live, setLive] = useState<StrokeAnnotation | null>(null);
  const liveRef = useRef<StrokeAnnotation | null>(null);
  const gestureRef = useRef<{ pointer: number; gesture: string } | null>(null);
  const pageItems = items.filter((item) => item.page === page);
  const strokes = pageItems.filter((item): item is StrokeAnnotation => item.kind !== "note");
  const notes = pageItems.filter((item): item is NoteAnnotation => item.kind === "note");
  const drawing = settings.tool === "pen" || settings.tool === "highlighter" || settings.tool === "eraser" || settings.tool === "note";
  const editable = settings.tool !== null;
  const hintId = useId();

  const toPage = (event: { clientX: number; clientY: number }) => {
    const rect = svgRef.current!.getBoundingClientRect();
    // Page points, kept on the page when a stroke runs past its edge.
    const clamp = (value: number, max: number) => Math.round(Math.min(max, Math.max(0, value)) * 100) / 100;
    return {
      x: clamp(((event.clientX - rect.left) / rect.width) * size.width, size.width),
      y: clamp(((event.clientY - rect.top) / rect.height) * size.height, size.height),
    };
  };

  const erase = (x: number, y: number, gesture: string) => {
    const hits = hitStrokes(items, page, x, y, ERASER_RADIUS);
    annotationStore.remove(docKey, hits, gesture);
  };

  const onPointerDown = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (!settings.tool || event.button > 0 || gestureRef.current) return;
    const { x, y } = toPage(event);
    if (settings.tool === "note") {
      const note: NoteAnnotation = { id: newAnnotationId(), kind: "note", page, color: settings.color, x, y, text: "" };
      annotationStore.add(docKey, note);
      onEditNote(note.id);
      event.preventDefault();
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    const gesture = newAnnotationId();
    gestureRef.current = { pointer: event.pointerId, gesture };
    if (settings.tool === "eraser") {
      erase(x, y, gesture);
      return;
    }
    const kind = settings.tool;
    const stroke: StrokeAnnotation = {
      id: gesture,
      kind,
      page,
      color: settings.color,
      width: WIDTH_PRESETS[kind][settings.width],
      points: [x, y],
    };
    liveRef.current = stroke;
    setLive(stroke);
  };

  const onPointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    const active = gestureRef.current;
    if (!active || active.pointer !== event.pointerId) return;
    const samples = event.nativeEvent.getCoalescedEvents?.() ?? [event.nativeEvent];
    if (settings.tool === "eraser") {
      for (const sample of samples) {
        const { x, y } = toPage(sample);
        erase(x, y, active.gesture);
      }
      return;
    }
    const current = liveRef.current;
    if (!current) return;
    const points = [...current.points];
    for (const sample of samples) {
      const { x, y } = toPage(sample);
      const lx = points[points.length - 2]!;
      const ly = points[points.length - 1]!;
      if (Math.hypot(x - lx, y - ly) >= 0.75) points.push(x, y);
    }
    const next = { ...current, points };
    liveRef.current = next;
    setLive(next);
  };

  const finish = (event: ReactPointerEvent<SVGSVGElement>) => {
    const active = gestureRef.current;
    if (!active || active.pointer !== event.pointerId) return;
    gestureRef.current = null;
    const stroke = liveRef.current;
    liveRef.current = null;
    setLive(null);
    if (stroke && event.type !== "pointercancel") annotationStore.add(docKey, stroke);
  };

  return (
    <div className="annot" data-tool={settings.tool ?? undefined}>
      <svg
        ref={svgRef}
        className="annot__ink"
        viewBox={`0 0 ${size.width} ${size.height}`}
        preserveAspectRatio="none"
        aria-hidden="true"
        data-drawing={drawing ? "" : undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={finish}
        onPointerCancel={finish}
      >
        {strokes.map((stroke) => (
          <path
            key={stroke.id}
            d={strokePath(stroke.points)}
            className={`annot__stroke annot__stroke--${stroke.kind}`}
            style={{ stroke: `var(--annot-${stroke.color})` }}
            strokeWidth={stroke.width}
          />
        ))}
        {live ? (
          <path
            d={strokePath(live.points)}
            className={`annot__stroke annot__stroke--${live.kind}`}
            style={{ stroke: `var(--annot-${live.color})` }}
            strokeWidth={live.width}
          />
        ) : null}
      </svg>
      {notes.map((note) => (
        <Note
          key={note.id}
          docKey={docKey}
          note={note}
          size={size}
          editable={editable}
          erasing={settings.tool === "eraser"}
          editing={editNoteId === note.id}
          onEdit={onEditNote}
          hintId={hintId}
        />
      ))}
      {editable && notes.length ? (
        <span id={hintId} hidden>
          Enter edits the note. Arrow keys move it, with Shift to move further. Delete removes it.
        </span>
      ) : null}
    </div>
  );
}

function Note({
  docKey,
  note,
  size,
  editable,
  erasing,
  editing,
  onEdit,
  hintId,
}: {
  docKey: string;
  note: NoteAnnotation;
  size: PageSize;
  editable: boolean;
  erasing: boolean;
  editing: boolean;
  onEdit: (id: string | null) => void;
  hintId: string;
}) {
  const fieldId = useId();
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  /** Escape or Ctrl/Cmd+Enter closed the editor: focus goes back to the note, not the page. */
  const returnFocus = useRef(false);
  /** One run of arrow-key presses, undone as one step. */
  const moveGesture = useRef<string | null>(null);
  const [draft, setDraft] = useState(note.text);
  const [wasEditing, setWasEditing] = useState(editing);
  // Start each edit from the saved text.
  if (editing !== wasEditing) {
    setWasEditing(editing);
    if (editing) setDraft(note.text);
  }

  useEffect(() => {
    if (editing) {
      areaRef.current?.focus({ preventScroll: false });
    } else if (returnFocus.current) {
      returnFocus.current = false;
      buttonRef.current?.focus({ preventScroll: true });
    }
  }, [editing]);

  const close = () => {
    const text = draft.trim();
    if (!text) {
      // The note goes away; keep keyboard focus in the pages rather than dropping it on <body>.
      const pages = returnFocus.current ? areaRef.current?.closest<HTMLElement>(".pdf-view") : null;
      returnFocus.current = false;
      annotationStore.discardNew(docKey, note.id);
      pages?.focus({ preventScroll: true });
    } else if (text !== note.text) {
      annotationStore.update(docKey, note, { ...note, text });
    }
    onEdit(null);
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (!editable) return;
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      const pages = event.currentTarget.closest<HTMLElement>(".pdf-view");
      annotationStore.remove(docKey, [note]);
      pages?.focus({ preventScroll: true });
      return;
    }
    const direction = ARROWS[event.key];
    if (!direction || event.altKey || event.metaKey || event.ctrlKey) return;
    // Move the note, not the page under it.
    event.preventDefault();
    event.stopPropagation();
    const distance = event.shiftKey ? NUDGE_FAR : NUDGE;
    const clamp = (value: number, max: number) => Math.min(Math.max(0, max - KEEP_ON_PAGE), Math.max(0, value));
    const x = clamp(note.x + direction[0] * distance, size.width);
    const y = clamp(note.y + direction[1] * distance, size.height);
    if (x === note.x && y === note.y) return;
    moveGesture.current ??= newAnnotationId();
    annotationStore.update(docKey, note, { ...note, x, y }, moveGesture.current);
  };

  const style = {
    left: `${(note.x / size.width) * 100}%`,
    top: `${(note.y / size.height) * 100}%`,
    borderColor: `var(--annot-${note.color})`,
  };

  if (editing) {
    return (
      <div className="annot-note annot-note--editing" style={style}>
        <label htmlFor={fieldId} className="sr-only">
          Note on page {note.page + 1}
        </label>
        <textarea
          id={fieldId}
          ref={areaRef}
          value={draft}
          maxLength={2000}
          rows={3}
          placeholder="Type a note"
          onChange={(event) => setDraft(event.target.value)}
          onBlur={close}
          onKeyDown={(event) => {
            if (event.key === "Escape" || ((event.metaKey || event.ctrlKey) && event.key === "Enter")) {
              event.preventDefault();
              returnFocus.current = true;
              event.currentTarget.blur();
            }
          }}
        />
      </div>
    );
  }

  return (
    <button
      ref={buttonRef}
      type="button"
      className="annot-note"
      style={style}
      tabIndex={editable ? 0 : -1}
      data-interactive={editable ? "" : undefined}
      aria-label={erasing ? `Delete note: ${note.text}` : `Note on page ${note.page + 1}: ${note.text}`}
      aria-describedby={editable ? hintId : undefined}
      onKeyDown={onKeyDown}
      onBlur={() => {
        moveGesture.current = null;
      }}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={() => {
        if (!editable) return;
        if (erasing) annotationStore.remove(docKey, [note]);
        else onEdit(note.id);
      }}
    >
      {note.text}
    </button>
  );
}
