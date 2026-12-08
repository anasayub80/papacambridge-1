"use client";

import { useSyncExternalStore } from "react";

/**
 * How the reader shows PDF pages: matching the site theme (the default, so the dark theme shows
 * dark pages), or always light or always dark. Kept in this browser under a PapaCambridge key.
 */
export type PageTone = "theme" | "light" | "dark";

export const PAGE_TONE_STORAGE_KEY = "pc_reader_pages";
const TONES: readonly PageTone[] = ["theme", "light", "dark"];

const listeners = new Set<() => void>();
/** The choice made in this tab, in case the browser blocks storage. */
let chosen: PageTone | null = null;

const isTone = (value: unknown): value is PageTone => TONES.includes(value as PageTone);

function read(): PageTone {
  if (chosen) return chosen;
  try {
    const stored = window.localStorage.getItem(PAGE_TONE_STORAGE_KEY);
    return isTone(stored) ? stored : "theme";
  } catch {
    return "theme";
  }
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== PAGE_TONE_STORAGE_KEY && event.key !== null) return;
    chosen = null;
    callback();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

export function setPageTone(tone: PageTone) {
  chosen = tone;
  try {
    if (tone === "theme") window.localStorage.removeItem(PAGE_TONE_STORAGE_KEY);
    else window.localStorage.setItem(PAGE_TONE_STORAGE_KEY, tone);
  } catch {
    // Storage blocked: the choice lasts for this tab.
  }
  listeners.forEach((listener) => listener());
}

export function usePageTone(): PageTone {
  return useSyncExternalStore(subscribe, read, () => "theme");
}

/** Tests only. */
export function resetPageTone() {
  chosen = null;
}
