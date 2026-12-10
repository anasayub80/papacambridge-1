"use client";

import { useLearner } from "@/components/learner/learner-context";
import { readCourseProgress, subscribeCourseProgress, type CourseProgress } from "@/components/course-player/progress-store";
import type { LibraryCatalog } from "@/data/library-catalog";
import { OWNED_COURSES } from "@/data/library-fixtures";
import { deckRecords, noteRecords, practiceRecords, useOwnedRecords } from "@/lib/learning/records";
import { useOwnerExamAttempts } from "@/lib/assessment/store";
import { useOwnerAttempts } from "@/lib/mcq/attempt-store";
import { useStudyOwner } from "@/lib/owner";
import { useVideoRecords } from "@/lib/video/progress";
import { useAllSaved } from "@/lib/wishlist";
import { useVideoViewer } from "@/components/video-learning/use-video-viewer";
import { useCallback, useEffect, useMemo, useState } from "react";
import { newestFirst, type LibraryEntry } from "@/lib/library/model";
import {
  attemptEntry,
  examEntry,
  deckEntry,
  lessonCourse,
  lessonEntry,
  noteEntry,
  ownedCourses,
  ownedProducts,
  practiceEntry,
  sampleHistory,
  savedEntries,
  videoEntry,
  type CourseView,
  type LibraryContext,
  type ProductView,
} from "@/lib/library/sources";

/*
 * My Library's data (Phase 1B.5): reads the stores that own each kind of record and turns them into
 * the library model. Every source is built on its own: if one throws (corrupt data that slipped past
 * its parser, a storage error), that section says so with Try again and everything else still
 * shows. Nothing is written here; opening an item through the library changes nothing.
 */

export type SourceId = "products" | "courses" | "saved" | "history";

export interface Source<T> {
  readonly status: "ready" | "error";
  readonly items: T;
}

export interface LibraryData {
  readonly ctx: LibraryContext;
  readonly products: Source<readonly ProductView[]>;
  readonly courses: Source<readonly CourseView[]>;
  readonly saved: Source<readonly LibraryEntry[]>;
  readonly history: Source<readonly LibraryEntry[]>;
  /** False when the browser blocks storage: saves and progress then last only for this page. */
  readonly storageOk: boolean;
  readonly now: number;
  readonly retry: (source: SourceId) => void;
}

function attempt<T>(build: () => T, empty: T): Source<T> {
  try {
    return { status: "ready", items: build() };
  } catch {
    return { status: "error", items: empty };
  }
}

function storageAvailable(): boolean {
  try {
    return typeof window.sessionStorage.length === "number";
  } catch {
    return false;
  }
}

/** Course-player progress for every course, re-read when the player saves. */
function useAllCourseProgress(slugs: readonly string[], owner: string): (slug: string) => CourseProgress | null {
  const [tick, setTick] = useState(0);
  useEffect(() => subscribeCourseProgress(() => setTick((value) => value + 1)), []);
  return useMemo(() => {
    void tick;
    const map = new Map<string, CourseProgress>();
    for (const slug of slugs) map.set(slug, readCourseProgress(slug, owner));
    return (slug: string) => map.get(slug) ?? null;
  }, [slugs, owner, tick]);
}

export function useLibrary(catalog: LibraryCatalog, from: string): LibraryData {
  const { activity, accessState } = useLearner();
  const { owner } = useStudyOwner();
  const [now] = useState(() => Date.now());
  const [storageOk] = useState(storageAvailable);
  const [retries, setRetries] = useState<Readonly<Record<SourceId, number>>>({ products: 0, courses: 0, saved: 0, history: 0 });
  const retry = useCallback((source: SourceId) => setRetries((was) => ({ ...was, [source]: was[source] + 1 })), []);

  const saved = useAllSaved();
  const attempts = useOwnerAttempts(owner);
  const exams = useOwnerExamAttempts(owner);
  const notes = useOwnedRecords(noteRecords, owner);
  const sessions = useOwnedRecords(practiceRecords, owner);
  const decks = useOwnedRecords(deckRecords, owner);
  const videos = useVideoRecords(owner);
  const viewer = useVideoViewer();
  const slugs = useMemo(() => catalog.courses.map((course) => course.slug), [catalog]);
  const progressOf = useAllCourseProgress(slugs, owner);

  const ctx = useMemo<LibraryContext>(
    () => ({ owner, sample: activity === "sample", accessState, catalog, from }),
    [owner, activity, accessState, catalog, from],
  );

  const products = useMemo(() => {
    void retries.products;
    return attempt(() => ownedProducts(ctx), []);
  }, [ctx, retries.products]);

  const courses = useMemo(() => {
    void retries.courses;
    return attempt(() => ownedCourses(ctx, progressOf), []);
  }, [ctx, progressOf, retries.courses]);

  const savedSource = useMemo(() => {
    void retries.saved;
    return attempt(() => savedEntries(ctx, saved, { products: products.items, courses: courses.items }), []);
  }, [ctx, saved, products.items, courses.items, retries.saved]);

  const history = useMemo(() => {
    void retries.history;
    return attempt(() => {
      const lessons = catalog.courses.flatMap((course) => {
        const progress = progressOf(course.slug);
        if (!progress || (!progress.completed.length && !progress.last)) return [];
        return [lessonEntry(ctx, course, progress, OWNED_COURSES.find((owned) => owned.courseSlug === course.slug))];
      });
      const real = [
        ...attempts.map((item) => attemptEntry(ctx, item)),
        ...exams.map((item) => examEntry(ctx, item, now)),
        ...notes.map((record) => noteEntry(ctx, record)),
        ...sessions.map((session) => practiceEntry(ctx, session)),
        ...decks.map((record) => deckEntry(ctx, record)),
        // A video watched in the course player is listed as the course lesson, not twice.
        ...videos.filter((record) => record.surface !== "course").map((record) => videoEntry(ctx, record, viewer)),
        ...lessons,
      ];
      // This tab's progress in a course replaces the sample lesson for it (never two different places).
      const opened = new Set(lessons.map(lessonCourse));
      const sample = sampleHistory(ctx).filter((entry) => !opened.has(lessonCourse(entry)));
      return newestFirst([...real, ...sample], (entry) => entry.activityAt);
    }, []);
  }, [ctx, catalog, progressOf, attempts, exams, now, notes, sessions, decks, videos, viewer, retries.history]);

  return { ctx, products, courses, saved: savedSource, history, storageOk, now, retry };
}
