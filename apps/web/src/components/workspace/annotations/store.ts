/**
 * Annotations for one document, kept apart from the PDF (which is never modified).
 *
 * Coordinates are PDF points on the unscaled page (origin top left), so marks stay aligned at
 * any zoom or pane size. Each document has its own undo and redo history. Persistence is
 * temporary and local: `sessionStorage`, one key per document, cleared when the tab closes. The
 * one exception is drawing on an interactive past paper (keys starting `paper/`), kept in
 * `localStorage` so the attempt resumes after the browser closes, like its answers. Documents
 * whose key starts `memory/` (the feature pages' demonstrations) are never stored at all.
 * Nothing is sent to a server in this prototype.
 */
import { useSyncExternalStore } from "react";

export type AnnotationTool = "pen" | "highlighter" | "eraser" | "note";
export const ANNOTATION_COLORS = ["red", "blue", "green", "black", "yellow"] as const;
export type AnnotationColor = (typeof ANNOTATION_COLORS)[number];

export interface StrokeAnnotation {
  readonly id: string;
  readonly kind: "pen" | "highlighter";
  readonly page: number;
  readonly color: AnnotationColor;
  /** Stroke width in PDF points. */
  readonly width: number;
  /** Flat [x0, y0, x1, y1, …] in PDF points. */
  readonly points: readonly number[];
}

export interface NoteAnnotation {
  readonly id: string;
  readonly kind: "note";
  readonly page: number;
  readonly color: AnnotationColor;
  readonly x: number;
  readonly y: number;
  readonly text: string;
}

export type Annotation = StrokeAnnotation | NoteAnnotation;

type Op =
  | { type: "add"; items: Annotation[] }
  | { type: "remove"; items: Annotation[]; gesture?: string }
  | { type: "update"; before: Annotation; after: Annotation; gesture?: string };

export type SaveStatus = "empty" | "draft" | "saved" | "error";

export interface AnnotationDocState {
  readonly items: readonly Annotation[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly status: SaveStatus;
}

interface Entry {
  items: Annotation[];
  undo: Op[];
  redo: Op[];
  status: SaveStatus;
  snapshot: AnnotationDocState;
  timer: ReturnType<typeof setTimeout> | null;
}

export const STORAGE_PREFIX = "pc_annotations_v1:";
const SAVE_DELAY_MS = 400;
const MAX_HISTORY = 200;
const MAX_ITEMS = 2000;
const MAX_POINTS = 20000;
const MAX_NOTE_LENGTH = 2000;

const entries = new Map<string, Entry>();
const listeners = new Map<string, Set<() => void>>();
const EMPTY_STATE: AnnotationDocState = { items: [], canUndo: false, canRedo: false, status: "empty" };

let idCounter = 0;
export function newAnnotationId(): string {
  idCounter += 1;
  return `a${Date.now().toString(36)}${idCounter.toString(36)}`;
}

const isFiniteNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const isColor = (value: unknown): value is AnnotationColor =>
  typeof value === "string" && (ANNOTATION_COLORS as readonly string[]).includes(value);

/** Never trust stored data: keep only well-formed annotations, within size limits. */
export function sanitiseAnnotations(raw: unknown): Annotation[] {
  if (!Array.isArray(raw)) return [];
  const result: Annotation[] = [];
  for (const value of raw.slice(0, MAX_ITEMS)) {
    if (!value || typeof value !== "object") continue;
    const item = value as Record<string, unknown>;
    if (typeof item.id !== "string" || !isFiniteNumber(item.page) || item.page < 0 || !isColor(item.color)) continue;
    if ((item.kind === "pen" || item.kind === "highlighter") && Array.isArray(item.points) && isFiniteNumber(item.width)) {
      const points = item.points.slice(0, MAX_POINTS);
      if (points.length < 2 || points.length % 2 !== 0 || !points.every(isFiniteNumber)) continue;
      result.push({ id: item.id, kind: item.kind, page: item.page, color: item.color, width: Math.min(Math.max(item.width, 0.5), 40), points });
    } else if (item.kind === "note" && isFiniteNumber(item.x) && isFiniteNumber(item.y) && typeof item.text === "string") {
      result.push({ id: item.id, kind: "note", page: item.page, color: item.color, x: item.x, y: item.y, text: item.text.slice(0, MAX_NOTE_LENGTH) });
    }
  }
  return result;
}

/** Documents whose drawings stay on this device (interactive past paper attempts). */
export const DEVICE_KEY_PREFIX = "paper/";

/** Documents kept in memory only, never written to any storage (a feature page's demonstration). */
export const MEMORY_KEY_PREFIX = "memory/";

const inMemory = (key: string) => key.startsWith(MEMORY_KEY_PREFIX);

function storage(key: string): Storage | null {
  try {
    if (typeof window === "undefined" || inMemory(key)) return null;
    return key.startsWith(DEVICE_KEY_PREFIX) ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

/** Removes the stored drawings of documents whose key starts with `prefix` (a discarded attempt). */
export function forgetDeviceAnnotations(prefix: string) {
  if (!prefix.startsWith(DEVICE_KEY_PREFIX)) return;
  for (const [key, entry] of [...entries]) {
    if (!key.startsWith(prefix)) continue;
    if (entry.timer) clearTimeout(entry.timer);
    entries.delete(key);
  }
  try {
    const store = window.localStorage;
    const doomed: string[] = [];
    for (let i = 0; i < store.length; i++) {
      const name = store.key(i);
      if (name?.startsWith(STORAGE_PREFIX + prefix)) doomed.push(name);
    }
    doomed.forEach((name) => store.removeItem(name));
  } catch {
    // Storage unavailable: nothing was kept.
  }
}

/** Drops the in-memory documents whose key starts with `prefix` (a demonstration that starts again or closes). */
export function forgetMemoryAnnotations(prefix: string) {
  if (!inMemory(prefix)) return;
  for (const key of [...entries.keys()]) if (key.startsWith(prefix)) entries.delete(key);
}

function snapshot(entry: Entry): AnnotationDocState {
  return { items: entry.items, canUndo: entry.undo.length > 0, canRedo: entry.redo.length > 0, status: entry.status };
}

function entryFor(key: string): Entry {
  let entry = entries.get(key);
  if (!entry) {
    let items: Annotation[] = [];
    let status: SaveStatus = "empty";
    try {
      const stored = storage(key)?.getItem(STORAGE_PREFIX + key);
      if (stored) {
        items = sanitiseAnnotations((JSON.parse(stored) as { items?: unknown }).items);
        status = items.length ? "saved" : "empty";
      }
    } catch {
      status = "empty";
    }
    entry = { items, undo: [], redo: [], status, snapshot: EMPTY_STATE, timer: null };
    entry.snapshot = snapshot(entry);
    entries.set(key, entry);
  }
  return entry;
}

function emit(key: string, entry: Entry) {
  entry.snapshot = snapshot(entry);
  listeners.get(key)?.forEach((listener) => listener());
}

function save(key: string, entry: Entry) {
  try {
    const store = storage(key);
    if (!store) throw new Error("Storage unavailable");
    if (entry.items.length === 0) store.removeItem(STORAGE_PREFIX + key);
    else store.setItem(STORAGE_PREFIX + key, JSON.stringify({ v: 1, items: entry.items }));
    entry.status = entry.items.length ? "saved" : "empty";
  } catch {
    entry.status = "error";
  }
  emit(key, entry);
}

function scheduleSave(key: string, entry: Entry) {
  if (inMemory(key)) {
    // Nothing is written: marks stay unsaved for as long as the page is open.
    entry.status = entry.items.length ? "draft" : "empty";
    return;
  }
  entry.status = "draft";
  if (entry.timer) clearTimeout(entry.timer);
  entry.timer = setTimeout(() => {
    entry.timer = null;
    save(key, entry);
  }, SAVE_DELAY_MS);
}

function apply(items: Annotation[], op: Op, direction: "do" | "undo"): Annotation[] {
  const adding = (op.type === "add") === (direction === "do");
  if (op.type === "update") {
    const target = direction === "do" ? op.after : op.before;
    return items.map((item) => (item.id === target.id ? target : item));
  }
  if (adding) {
    const ids = new Set(items.map((item) => item.id));
    return [...items, ...op.items.filter((item) => !ids.has(item.id))];
  }
  const ids = new Set(op.items.map((item) => item.id));
  return items.filter((item) => !ids.has(item.id));
}

function commit(key: string, op: Op) {
  const entry = entryFor(key);
  entry.items = apply(entry.items, op, "do");
  const last = entry.undo[entry.undo.length - 1];
  if (op.type === "update" && last?.type === "add" && last.items.length === 1 && last.items[0]!.id === op.after.id) {
    // Creating a note and typing its text is one step to undo.
    last.items[0] = op.after;
  } else if (op.type === "remove" && op.gesture && last?.type === "remove" && last.gesture === op.gesture) {
    last.items.push(...op.items);
  } else if (
    op.type === "update" &&
    op.gesture &&
    last?.type === "update" &&
    last.gesture === op.gesture &&
    last.after.id === op.after.id
  ) {
    // Moving a note with the arrow keys is one step to undo, however many presses it took.
    last.after = op.after;
  } else {
    entry.undo.push(op);
    if (entry.undo.length > MAX_HISTORY) entry.undo.shift();
  }
  entry.redo = [];
  scheduleSave(key, entry);
  emit(key, entry);
}

export const annotationStore = {
  get: (key: string): AnnotationDocState => (typeof window === "undefined" ? EMPTY_STATE : entryFor(key).snapshot),
  subscribe(key: string, listener: () => void) {
    let set = listeners.get(key);
    if (!set) listeners.set(key, (set = new Set()));
    set.add(listener);
    return () => set.delete(listener);
  },
  add: (key: string, item: Annotation) => commit(key, { type: "add", items: [item] }),
  /** Several items that undo together, e.g. a highlight across lines. */
  addAll: (key: string, items: Annotation[]) => {
    if (items.length) commit(key, { type: "add", items });
  },
  /** Items removed in one eraser gesture undo together. */
  remove: (key: string, items: Annotation[], gesture?: string) => {
    if (items.length) commit(key, { type: "remove", items, gesture });
  },
  /** Updates with the same `gesture` (one run of key presses) undo together. */
  update: (key: string, before: Annotation, after: Annotation, gesture?: string) =>
    commit(key, { type: "update", before, after, gesture }),
  /** Drops a just-created item (an empty note) together with its history entry. */
  discardNew(key: string, id: string) {
    const entry = entryFor(key);
    const last = entry.undo[entry.undo.length - 1];
    if (last?.type === "add" && last.items.length === 1 && last.items[0]!.id === id) {
      entry.undo.pop();
      entry.items = entry.items.filter((item) => item.id !== id);
      scheduleSave(key, entry);
      emit(key, entry);
      return;
    }
    const item = entry.items.find((candidate) => candidate.id === id);
    if (item) commit(key, { type: "remove", items: [item] });
  },
  clear: (key: string) => {
    const entry = entryFor(key);
    if (entry.items.length) commit(key, { type: "remove", items: [...entry.items] });
  },
  undo(key: string) {
    const entry = entryFor(key);
    const op = entry.undo.pop();
    if (!op) return;
    entry.items = apply(entry.items, op, "undo");
    entry.redo.push(op);
    scheduleSave(key, entry);
    emit(key, entry);
  },
  redo(key: string) {
    const entry = entryFor(key);
    const op = entry.redo.pop();
    if (!op) return;
    entry.items = apply(entry.items, op, "do");
    entry.undo.push(op);
    scheduleSave(key, entry);
    emit(key, entry);
  },
  /** Writes pending changes now (tab hidden or page leaving). */
  flush() {
    for (const [key, entry] of entries) {
      if (entry.timer) {
        clearTimeout(entry.timer);
        entry.timer = null;
        save(key, entry);
      }
    }
  },
  /** Tests only. */
  reset() {
    for (const entry of entries.values()) if (entry.timer) clearTimeout(entry.timer);
    entries.clear();
  },
};

export function useAnnotations(key: string): AnnotationDocState {
  return useSyncExternalStore(
    (listener) => annotationStore.subscribe(key, listener),
    () => annotationStore.get(key),
    () => EMPTY_STATE,
  );
}

// ---------------------------------------------------------------------------
// Geometry
// ---------------------------------------------------------------------------

function distanceToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const length = dx * dx + dy * dy;
  const t = length === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / length));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** Strokes on `page` within `radius` points of (x, y). */
export function hitStrokes(items: readonly Annotation[], page: number, x: number, y: number, radius: number): StrokeAnnotation[] {
  return items.filter((item): item is StrokeAnnotation => {
    if (item.kind === "note" || item.page !== page) return false;
    const reach = radius + item.width / 2;
    const p = item.points;
    if (p.length === 2) return Math.hypot(x - p[0]!, y - p[1]!) <= reach;
    for (let i = 0; i + 3 < p.length; i += 2) {
      if (distanceToSegment(x, y, p[i]!, p[i + 1]!, p[i + 2]!, p[i + 3]!) <= reach) return true;
    }
    return false;
  });
}

/** Smooth SVG path through the points (quadratic curves through midpoints). */
export function strokePath(points: readonly number[]): string {
  if (points.length < 2) return "";
  if (points.length <= 4) {
    const [x0, y0] = points as [number, number];
    const x1 = points[2] ?? x0;
    const y1 = points[3] ?? y0;
    return `M${x0} ${y0}L${x1 + (x1 === x0 && y1 === y0 ? 0.01 : 0)} ${y1}`;
  }
  let d = `M${points[0]} ${points[1]}`;
  for (let i = 2; i + 3 < points.length; i += 2) {
    const mx = (points[i]! + points[i + 2]!) / 2;
    const my = (points[i + 1]! + points[i + 3]!) / 2;
    d += `Q${points[i]} ${points[i + 1]} ${mx.toFixed(2)} ${my.toFixed(2)}`;
  }
  d += `L${points[points.length - 2]} ${points[points.length - 1]}`;
  return d;
}

export const WIDTH_PRESETS: Record<"pen" | "highlighter", readonly [number, number, number]> = {
  pen: [1, 2, 4],
  highlighter: [8, 14, 20],
};
