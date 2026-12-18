"use client";

import { GUEST, useStudyOwner } from "@/lib/owner";
import { useCallback, useSyncExternalStore } from "react";

/**
 * Prototype progress for the lesson player: completed lessons, the last lesson, resume positions
 * and the learner's notes, per course, in this browser tab only (sessionStorage, `pc_course_proto_v1:`).
 * It survives refresh and Back, and is gone when the tab closes. Production progress belongs to
 * the learner's account on the server (Phase 6), with revision checks; nothing here is sent anywhere.
 *
 * Since 1B.5 progress belongs to an owner like MCQ attempts and topic records: a guest's under
 * `pc_course_proto_v1:<course>` (as before), a signed-in demo account's under
 * `pc_course_proto_v1:<course>@<owner>`, so My Library never shows a guest's lessons as the account's.
 * Each write records when it happened (`updatedAt`) for the library's history.
 */
export const PROGRESS_PREFIX = "pc_course_proto_v1:";
const EVENT = "pc:course-progress";

export function progressKey(courseSlug: string, owner: string): string {
  return PROGRESS_PREFIX + courseSlug + (owner === GUEST ? "" : `@${owner}`);
}

export interface LessonNote {
  readonly id: string;
  /** Video position in seconds, or null for lessons without video. */
  readonly at: number | null;
  readonly text: string;
}

export interface CourseProgress {
  readonly completed: readonly string[];
  readonly last: string | null;
  readonly positions: Readonly<Record<string, number>>;
  readonly notes: Readonly<Record<string, readonly LessonNote[]>>;
  /** When this tab last changed it (ms); absent for progress saved before 1B.5. */
  readonly updatedAt?: number;
}

export const EMPTY_PROGRESS: CourseProgress = { completed: [], last: null, positions: {}, notes: {} };

const cache = new Map<string, { raw: string | null; value: CourseProgress }>();

function parse(raw: string | null): CourseProgress {
  if (!raw) return EMPTY_PROGRESS;
  try {
    const data = JSON.parse(raw) as Partial<CourseProgress>;
    return {
      completed: Array.isArray(data.completed) ? data.completed.filter((id) => typeof id === "string") : [],
      last: typeof data.last === "string" ? data.last : null,
      positions: data.positions && typeof data.positions === "object" ? data.positions : {},
      notes: data.notes && typeof data.notes === "object" ? data.notes : {},
      ...(typeof data.updatedAt === "number" && Number.isFinite(data.updatedAt) ? { updatedAt: data.updatedAt } : {}),
    };
  } catch {
    return EMPTY_PROGRESS;
  }
}

/** The same course's key from before the owner's three course categories (17 Dec 2026), or null. */
function formerKey(key: string): string | null {
  const former = key.replace(/-yearly-solved-past-papers(?=$|@)/, "-past-paper-solving");
  return former === key ? null : former;
}

function read(key: string): CourseProgress {
  let raw: string | null = null;
  try {
    raw = window.sessionStorage.getItem(key);
    // Progress saved in this tab under the course's earlier address is read until it is saved again.
    const former = raw === null ? formerKey(key) : null;
    if (former) raw = window.sessionStorage.getItem(former);
  } catch {
    raw = null;
  }
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value;
  const value = parse(raw);
  cache.set(key, { raw, value });
  return value;
}

function write(key: string, change: CourseProgress) {
  const value = { ...change, updatedAt: Date.now() };
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage unavailable: keep the value in memory for this page view.
    cache.set(key, { raw: null, value });
  }
  window.dispatchEvent(new Event(EVENT));
}

/** One course's progress for one owner, outside React (My Library reads several at once). */
export function readCourseProgress(courseSlug: string, owner: string): CourseProgress {
  return typeof window === "undefined" ? EMPTY_PROGRESS : read(progressKey(courseSlug, owner));
}

/** The session keys holding one demo account's course progress (never a guest's or another account's). */
function ownerKeys(owner: string): string[] {
  if (owner === GUEST || typeof window === "undefined") return [];
  const suffix = `@${owner}`;
  const keys: string[] = [];
  try {
    for (let index = 0; index < window.sessionStorage.length; index += 1) {
      const key = window.sessionStorage.key(index);
      if (key && key.startsWith(PROGRESS_PREFIX) && key.endsWith(suffix)) keys.push(key);
    }
  } catch {
    // Storage unavailable: only this page's memory holds progress.
  }
  for (const key of cache.keys()) if (key.endsWith(suffix) && !keys.includes(key)) keys.push(key);
  return keys;
}

/** How many courses have progress or notes for this demo account in this tab. */
export function countCourseProgress(owner: string): number {
  return ownerKeys(owner).filter((key) => {
    const value = read(key);
    return value.completed.length > 0 || value.last !== null || Object.keys(value.positions).length > 0 || Object.keys(value.notes).length > 0;
  }).length;
}

/** Removes this demo account's course progress and lesson notes (Settings › Privacy and data's reset). */
export function clearCourseProgress(owner: string): number {
  const keys = ownerKeys(owner);
  for (const key of keys) {
    try {
      window.sessionStorage.removeItem(key);
    } catch {
      // Storage unavailable: dropping the cached copy below is enough.
    }
    cache.delete(key);
  }
  if (keys.length) window.dispatchEvent(new Event(EVENT));
  return keys.length;
}

export function subscribeCourseProgress(callback: () => void) {
  return subscribe(callback);
}

function subscribe(callback: () => void) {
  window.addEventListener(EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

export function useCourseProgress(courseSlug: string) {
  const { owner } = useStudyOwner();
  const key = progressKey(courseSlug, owner);
  const progress = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => EMPTY_PROGRESS,
  );
  const update = useCallback((change: (was: CourseProgress) => CourseProgress) => write(key, change(read(key))), [key]);

  const setCompleted = useCallback(
    (lessonId: string, done: boolean) =>
      update((was) => ({
        ...was,
        completed: done
          ? was.completed.includes(lessonId)
            ? was.completed
            : [...was.completed, lessonId]
          : was.completed.filter((id) => id !== lessonId),
      })),
    [update],
  );
  const setLast = useCallback(
    (lessonId: string) => update((was) => (was.last === lessonId ? was : { ...was, last: lessonId })),
    [update],
  );
  const setPosition = useCallback(
    (lessonId: string, seconds: number) =>
      update((was) => ({ ...was, positions: { ...was.positions, [lessonId]: Math.round(seconds * 10) / 10 } })),
    [update],
  );
  const addNote = useCallback(
    (lessonId: string, at: number | null, text: string) =>
      update((was) => ({
        ...was,
        notes: {
          ...was.notes,
          [lessonId]: [...(was.notes[lessonId] ?? []), { id: `${Date.now().toString(36)}`, at, text }],
        },
      })),
    [update],
  );
  const removeNote = useCallback(
    (lessonId: string, noteId: string) =>
      update((was) => ({
        ...was,
        notes: { ...was.notes, [lessonId]: (was.notes[lessonId] ?? []).filter((note) => note.id !== noteId) },
      })),
    [update],
  );
  const reset = useCallback(() => update(() => EMPTY_PROGRESS), [update]);

  return { progress, setCompleted, setLast, setPosition, addNote, removeNote, reset };
}
