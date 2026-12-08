"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Prototype progress for the lesson player: completed lessons, the last lesson, resume positions
 * and the learner's notes, per course, in this browser tab only (sessionStorage, `pc_course_proto_v1:`).
 * It survives refresh and Back, and is gone when the tab closes. Production progress belongs to
 * the learner's account on the server (Phase 6), with revision checks; nothing here is sent anywhere.
 */
export const PROGRESS_PREFIX = "pc_course_proto_v1:";
const EVENT = "pc:course-progress";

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
    };
  } catch {
    return EMPTY_PROGRESS;
  }
}

function read(key: string): CourseProgress {
  let raw: string | null = null;
  try {
    raw = window.sessionStorage.getItem(key);
  } catch {
    raw = null;
  }
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value;
  const value = parse(raw);
  cache.set(key, { raw, value });
  return value;
}

function write(key: string, value: CourseProgress) {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage unavailable: keep the value in memory for this page view.
    cache.set(key, { raw: null, value });
  }
  window.dispatchEvent(new Event(EVENT));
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
  const key = PROGRESS_PREFIX + courseSlug;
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
