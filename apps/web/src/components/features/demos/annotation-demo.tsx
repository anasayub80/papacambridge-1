"use client";

import "@/app/boards/[board]/[qualification]/[subject]/past-papers/[item]/workspace.css";
import "@/app/features/demos/annotation.css";
import { AnnotationLayer, type ToolSettings } from "@/components/workspace/annotations/annotation-layer";
import { AnnotationToolbar } from "@/components/workspace/annotations/annotation-toolbar";
import {
  annotationStore,
  forgetMemoryAnnotations,
  MEMORY_KEY_PREFIX,
  newAnnotationId,
  useAnnotations,
  type NoteAnnotation,
} from "@/components/workspace/annotations/store";
import type { PageSize } from "@/components/workspace/use-pdf-document";
import { annotationDemoTotal, type AnnotationDemoSetup, type AnnotationDemoSheetId } from "@/data/features/annotation-demo";
import { useRadioGroup } from "@papacambridge/ui";
import { RotateCcw } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";

/*
 * The annotation pages' demonstration (owner brief, 19 Dec 2026, Phase 5: "highlighting, drawing and
 * supported annotation tools"). It is the reader's annotation tooling itself, not a copy: its
 * `AnnotationToolbar` (pointer, pen, highlighter, eraser and text note; five colours; three widths;
 * Add note; undo, redo and clear) and its `AnnotationLayer` (pointer and touch drawing, notes typed,
 * moved with the arrow keys and removed with Delete), over a synthetic question paper and mark scheme
 * drawn as HTML in page points, as the reader draws over a PDF page. Like the reader's split view, the
 * toolbar acts on one document at a time: the one chosen above the pages or last touched.
 * Differences, all on purpose: marks live in memory only (`memory/` keys: never session or local
 * storage), there is no find, zoom or page navigation, and pages follow the site theme (the reader's
 * default). Undo and redo also answer Ctrl or Cmd+Z, Shift+Z and Y while focus is in the demo, never
 * page-wide.
 */

/** The sample pages' size, in page points (the units marks are stored in). */
const PAGE: PageSize = { width: 480, height: 600 };
/** Where Add note puts a note: this far inside the visible part of the page, in CSS px. */
const SPOT_INSET = 16;
/** Room kept for a new note before the page's right and bottom edges, in page points (the reader's). */
const NOTE_ROOM = { x: 72, y: 40 };

/** Touch screens start on the pointer, so the page scrolls until a tool is chosen; mice and pens start on the pen. */
function initialSettings(): ToolSettings {
  const coarse = typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
  return { tool: coarse ? null : "pen", color: "red", width: 1 };
}

export default function AnnotationDemo({ setup }: { setup: AnnotationDemoSetup }) {
  // One run of the demo: a fresh set of in-memory documents each time it starts or starts again.
  const [session] = useState(() => newAnnotationId());
  const [round, setRound] = useState(0);
  const [settings, setSettings] = useState<ToolSettings>(initialSettings);
  const [active, setActive] = useState<AnnotationDemoSheetId>(setup.sheets[0]!.id);
  const [editNote, setEditNote] = useState<string | null>(null);
  const pageRefs = useRef<Partial<Record<AnnotationDemoSheetId, HTMLDivElement | null>>>({});

  const prefix = `${MEMORY_KEY_PREFIX}feature-demo/annotation/${session}/${round}/`;
  const keyOf = (id: AnnotationDemoSheetId) => `${prefix}${id}`;
  const activeKey = keyOf(active);
  const activeSheet = setup.sheets.find((sheet) => sheet.id === active) ?? setup.sheets[0]!;
  const activeState = useAnnotations(activeKey);

  // A finished run's marks are dropped from memory when the demo starts again or leaves the page.
  useEffect(() => () => forgetMemoryAnnotations(prefix), [prefix]);

  const docRadio = useRadioGroup({ values: setup.sheets.map((sheet) => sheet.id), value: active, onChange: setActive });

  const reset = () => {
    setRound((n) => n + 1);
    setSettings(initialSettings());
    setActive(setup.sheets[0]!.id);
    setEditNote(null);
  };

  // Add note (the keyboard's way to a note): near the top left of what is in view of the page, never on another note.
  const addNote = () => {
    const page = pageRefs.current[active];
    let x = 24;
    let y = 24;
    if (page) {
      const rect = page.getBoundingClientRect();
      const scale = rect.width / PAGE.width;
      if (scale > 0) {
        const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header")) || 0;
        x = SPOT_INSET / scale;
        y = (Math.max(rect.top, header) - rect.top + SPOT_INSET) / scale;
      }
    }
    const others = annotationStore.get(activeKey).items.filter((item): item is NoteAnnotation => item.kind === "note");
    x = Math.min(x, PAGE.width - NOTE_ROOM.x);
    y = Math.min(y, PAGE.height - NOTE_ROOM.y);
    for (let tries = 0; tries < 20 && others.some((other) => Math.abs(other.x - x) < 8 && Math.abs(other.y - y) < 8); tries++) {
      x = Math.min(x + 12, PAGE.width - NOTE_ROOM.x);
      y = Math.min(y + 12, PAGE.height - NOTE_ROOM.y);
    }
    const round2 = (value: number) => Math.round(value * 100) / 100;
    const note: NoteAnnotation = { id: newAnnotationId(), kind: "note", page: 0, color: settings.color, x: round2(x), y: round2(y), text: "" };
    annotationStore.add(activeKey, note);
    setEditNote(note.id);
  };

  // The reader's undo and redo keys, answered only while focus is inside the demo and not in a field.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
    if ((event.target as HTMLElement).closest("input, textarea, select, [contenteditable='true']")) return;
    const key = event.key.toLowerCase();
    if (key === "z" && !event.shiftKey) {
      event.preventDefault();
      annotationStore.undo(activeKey);
    } else if ((key === "z" && event.shiftKey) || key === "y") {
      event.preventDefault();
      annotationStore.redo(activeKey);
    }
  };

  const total = annotationDemoTotal(setup);

  return (
    <div className="fl-ann" onKeyDown={onKeyDown}>
      <div className="fl-ann__bar">
        <p className="fl-ann__title">
          <span>{setup.title}</span>
          <small>{setup.detail}</small>
        </p>
        <span className="tag tag--amber">Synthetic sample</span>
        <button type="button" className="btn btn--sm btn--neutral fl-ann__reset" onClick={reset}>
          <RotateCcw width={16} height={16} strokeWidth={2} aria-hidden="true" />
          Start again
        </button>
      </div>

      <AnnotationToolbar
        settings={settings}
        onSettingsChange={setSettings}
        docKey={activeKey}
        docLabel={activeSheet.label}
        state={activeState}
        onAddNote={addNote}
      />

      {/* Which document the tools act on; on narrow screens, also the one shown. */}
      <div role="radiogroup" aria-label="Document" className="fl-ann__docs">
        {setup.sheets.map((sheet) => (
          <button key={sheet.id} type="button" className="fl-ann__doc" {...docRadio(sheet.id)} onClick={() => setActive(sheet.id)}>
            {sheet.label}
          </button>
        ))}
      </div>

      <div className="fl-ann__panes">
        {setup.sheets.map((sheet) => (
          <Sheet
            key={`${round}-${sheet.id}`}
            label={sheet.label}
            docKey={keyOf(sheet.id)}
            active={sheet.id === active}
            settings={settings}
            editNote={editNote}
            onEditNote={setEditNote}
            onActivate={() => setActive(sheet.id)}
            pageRef={(node) => {
              pageRefs.current[sheet.id] = node;
            }}
          >
            {sheet.id === "qp" ? <QuestionPage setup={setup} /> : <SchemePage setup={setup} total={total} />}
          </Sheet>
        ))}
      </div>
    </div>
  );
}

/** One document: its page, drawn at the pane's width, with the reader's annotation layer over it. */
function Sheet({
  label,
  docKey,
  active,
  settings,
  editNote,
  onEditNote,
  onActivate,
  pageRef,
  children,
}: {
  label: string;
  docKey: string;
  active: boolean;
  settings: ToolSettings;
  editNote: string | null;
  onEditNote: (id: string | null) => void;
  onActivate: () => void;
  pageRef: (node: HTMLDivElement | null) => void;
  children: ReactNode;
}) {
  const { items } = useAnnotations(docKey);
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  // Notes size themselves by the page's scale, as on a PDF page (`--scale-factor`).
  useLayoutEffect(() => {
    const page = ref.current;
    if (!page) return;
    const measure = () => {
      const width = page.getBoundingClientRect().width;
      if (width > 0) setScale(width / PAGE.width);
    };
    measure();
    if (typeof ResizeObserver !== "function") return;
    const observer = new ResizeObserver(measure);
    observer.observe(page);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="fl-ann__pane" data-active={active ? "" : undefined} onPointerDownCapture={onActivate} onFocusCapture={onActivate}>
      {/* `pdf-view`: where the reader's notes return focus when one closes empty or is deleted. */}
      <div className="pdf-view fl-ann__desk" tabIndex={-1} aria-label={`${label}, sample page`}>
        <div
          ref={(node) => {
            ref.current = node;
            pageRef(node);
          }}
          className="pdf-page fl-ann__page"
          role="group"
          aria-label={`${label}, page 1`}
          style={{ "--scale-factor": scale } as CSSProperties}
        >
          <div className="fl-ann__sheet">{children}</div>
          <AnnotationLayer docKey={docKey} page={0} size={PAGE} items={items} settings={settings} editNoteId={editNote} onEditNote={onEditNote} />
        </div>
      </div>
    </div>
  );
}

function QuestionPage({ setup }: { setup: AnnotationDemoSetup }) {
  const { question } = setup;
  return (
    <>
      <p className="fl-ann__strip">{setup.strip}</p>
      <div className="fl-ann__row fl-ann__row--q">
        <span className="fl-ann__num">{question.number}</span>
        <span>{question.stem}</span>
      </div>
      <figure className="fl-ann__fig">
        <CircuitFigure label={question.figureAlt} />
        <figcaption>{question.figure}</figcaption>
      </figure>
      {question.parts.map((part) => (
        <div key={part.label} className="fl-ann__part">
          <div className="fl-ann__row">
            <span className="fl-ann__num fl-ann__num--part">{part.label}</span>
            <span>{part.text}</span>
            <span className="fl-ann__marks">[{part.marks}]</span>
          </div>
          <div className="fl-ann__lines">
            {part.lines.map((line, index) => (
              <span key={`${part.label}-${index}`} className="fl-ann__line">
                {line ? <span className="fl-ann__line-label">{line}</span> : null}
              </span>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}

function SchemePage({ setup, total }: { setup: AnnotationDemoSetup; total: number }) {
  return (
    <>
      <p className="fl-ann__strip">{setup.strip}</p>
      <p className="fl-ann__heading">{setup.scheme.title}</p>
      <table className="fl-ann__table">
        <thead>
          <tr>
            <th scope="col">Question</th>
            <th scope="col">Answer</th>
            <th scope="col" className="fl-ann__marks">
              Marks
            </th>
          </tr>
        </thead>
        <tbody>
          {setup.scheme.rows.map((row) => (
            <tr key={row.question}>
              <th scope="row">{row.question}</th>
              <td>
                {row.answer.map((point) => (
                  <span key={point} className="fl-ann__point">
                    {point}
                  </span>
                ))}
                <span className="fl-ann__guide">{row.guidance}</span>
              </td>
              <td className="fl-ann__marks">{row.marks}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" colSpan={2}>
              Total
            </th>
            <td className="fl-ann__marks">{total}</td>
          </tr>
        </tfoot>
      </table>
    </>
  );
}

/** Figure 1: a cell (A), an open switch (B) and a lamp (C) in one loop, drawn in page points. */
function CircuitFigure({ label }: { label: string }) {
  return (
    <svg viewBox="0 0 408 150" role="img" aria-label={label} className="fl-ann__circuit">
      <g fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
        {/* Wires */}
        <path d="M120 82V44H180M230 44H290V73M290 103V132H120V94" />
        {/* A: the cell (long thin plate, short thick plate) */}
        <path d="M104 82H136" />
        <path d="M112 94H128" strokeWidth={4} />
        {/* B: the open switch */}
        <path d="M180 44L225 24" />
        {/* C: the lamp */}
        <circle cx={290} cy={88} r={15} />
        <path d="M279.4 77.4L300.6 98.6M279.4 98.6L300.6 77.4" />
        {/* Label lines */}
        <path d="M74 88H100M205 20V30M336 88H308" strokeWidth={1.25} />
      </g>
      <g fill="currentColor">
        <circle cx={180} cy={44} r={3.5} />
        <circle cx={230} cy={44} r={3.5} />
      </g>
      <g fill="currentColor" fontSize={18.5} textAnchor="middle">
        <text x={62} y={94}>
          A
        </text>
        <text x={205} y={15}>
          B
        </text>
        <text x={348} y={94}>
          C
        </text>
      </g>
    </svg>
  );
}
