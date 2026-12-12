"use client";

import { useSyncExternalStore } from "react";

/**
 * Topic learning preferences (Phase 1B.4), kept in this browser (localStorage `pc_study_prefs`)
 * because they are about how the student likes to study, not about progress:
 * - autoRead: mark a note section as read once its end is reached after its start was seen.
 *   On by default as a reversible prototype default (PRODUCT open decision); any section can be
 *   marked unread again.
 * - practiceLayout: the practice workspace's view (one question at a time, or all in a column).
 * - hideTopics: the topic workspace's topic list is collapsed on wide screens (1B.11F).
 */

export interface StudyPrefs {
  readonly autoRead: boolean;
  readonly practiceLayout: "focus" | "continuous";
  readonly hideTopics: boolean;
}

export const STUDY_PREFS_KEY = "pc_study_prefs";
export const DEFAULT_STUDY_PREFS: StudyPrefs = { autoRead: true, practiceLayout: "focus", hideTopics: false };

const listeners = new Set<() => void>();
let cache: { raw: string | null; value: StudyPrefs } | null = null;
let memory: StudyPrefs | null = null;

export function parseStudyPrefs(raw: string | null): StudyPrefs {
  if (!raw) return DEFAULT_STUDY_PREFS;
  try {
    const v = JSON.parse(raw) as Record<string, unknown>;
    return {
      autoRead: typeof v.autoRead === "boolean" ? v.autoRead : DEFAULT_STUDY_PREFS.autoRead,
      practiceLayout: v.practiceLayout === "continuous" ? "continuous" : "focus",
      hideTopics: v.hideTopics === true,
    };
  } catch {
    return DEFAULT_STUDY_PREFS;
  }
}

function read(): StudyPrefs {
  if (memory) return memory;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(STUDY_PREFS_KEY);
  } catch {
    raw = null;
  }
  if (!cache || cache.raw !== raw) cache = { raw, value: parseStudyPrefs(raw) };
  return cache.value;
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STUDY_PREFS_KEY || event.key === null) callback();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

export function setStudyPrefs(change: Partial<StudyPrefs>) {
  const next = parseStudyPrefs(JSON.stringify({ ...read(), ...change }));
  try {
    window.localStorage.setItem(STUDY_PREFS_KEY, JSON.stringify(next));
    memory = null;
  } catch {
    memory = next;
  }
  listeners.forEach((listener) => listener());
}

export function useStudyPrefs(): StudyPrefs {
  return useSyncExternalStore(subscribe, read, () => DEFAULT_STUDY_PREFS);
}

/** Tests only. */
export function resetStudyPrefs() {
  cache = null;
  memory = null;
}
