"use client";

import { useSyncExternalStore } from "react";

/**
 * MCQ workspace display preferences (Phase 1B.3), kept in this browser (localStorage
 * `pc_mcq_prefs`) because they are about the device, not about an attempt: the view, panels,
 * question zoom, auto-advance and whether the practice timer shows. No answers or progress here.
 */

export type McqLayout = "continuous" | "focus";
export type McqPanel = "sheet" | "document" | "help";

export interface McqPrefs {
  readonly layout: McqLayout;
  readonly navOpen: boolean;
  /** Desktop right panel; null when collapsed. */
  readonly panel: McqPanel | null;
  readonly panelWidth: number;
  /** Question zoom, relative to the fitted width. */
  readonly zoom: number;
  readonly autoAdvance: boolean;
  readonly showTimer: boolean;
}

export const MCQ_PREFS_KEY = "pc_mcq_prefs";
export const PANEL_MIN = 280;
export const PANEL_MAX = 560;
export const ZOOM_STEPS = [0.8, 0.9, 1, 1.15, 1.3, 1.5, 1.75, 2] as const;

export const DEFAULT_PREFS: McqPrefs = {
  layout: "continuous",
  navOpen: true,
  panel: "sheet",
  panelWidth: 340,
  zoom: 1,
  autoAdvance: true,
  showTimer: true,
};

const listeners = new Set<() => void>();
let cache: { raw: string | null; value: McqPrefs } | null = null;
/** The choice made on this page, in case the browser blocks storage. */
let memory: McqPrefs | null = null;

export function parsePrefs(raw: string | null): McqPrefs {
  if (!raw) return DEFAULT_PREFS;
  try {
    const v = JSON.parse(raw) as Record<string, unknown>;
    const zoom = typeof v.zoom === "number" && (ZOOM_STEPS as readonly number[]).includes(v.zoom) ? v.zoom : DEFAULT_PREFS.zoom;
    const width = typeof v.panelWidth === "number" && Number.isFinite(v.panelWidth) ? Math.round(v.panelWidth) : DEFAULT_PREFS.panelWidth;
    return {
      layout: v.layout === "focus" ? "focus" : "continuous",
      navOpen: typeof v.navOpen === "boolean" ? v.navOpen : DEFAULT_PREFS.navOpen,
      panel: v.panel === "sheet" || v.panel === "document" || v.panel === "help" ? v.panel : v.panel === null ? null : DEFAULT_PREFS.panel,
      panelWidth: Math.min(PANEL_MAX, Math.max(PANEL_MIN, width)),
      zoom,
      autoAdvance: typeof v.autoAdvance === "boolean" ? v.autoAdvance : DEFAULT_PREFS.autoAdvance,
      showTimer: typeof v.showTimer === "boolean" ? v.showTimer : DEFAULT_PREFS.showTimer,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function read(): McqPrefs {
  if (memory) return memory;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(MCQ_PREFS_KEY);
  } catch {
    raw = null;
  }
  if (!cache || cache.raw !== raw) cache = { raw, value: parsePrefs(raw) };
  return cache.value;
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  const onStorage = (event: StorageEvent) => {
    if (event.key === MCQ_PREFS_KEY || event.key === null) callback();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

export function setMcqPrefs(change: Partial<McqPrefs>) {
  const next = parsePrefs(JSON.stringify({ ...read(), ...change }));
  try {
    window.localStorage.setItem(MCQ_PREFS_KEY, JSON.stringify(next));
    memory = null;
  } catch {
    memory = next; // storage blocked: the choice lasts for this page
  }
  listeners.forEach((listener) => listener());
}

export function useMcqPrefs(): McqPrefs {
  return useSyncExternalStore(subscribe, read, () => DEFAULT_PREFS);
}

/** Tests only. */
export function resetMcqPrefs() {
  cache = null;
  memory = null;
}
