"use client";

import { readCourseProgress, subscribeCourseProgress } from "@/components/course-player/progress-store";
import { useOwnerExamAttempts } from "@/lib/assessment/store";
import { useOwnerTests } from "@/lib/assessment/test-store";
import { deckRecords, noteRecords, practiceRecords, useOwnedRecords } from "@/lib/learning/records";
import { learnerFixturesStore, parseFixtures } from "@/lib/learner-state";
import { useOwnerAttempts } from "@/lib/mcq/attempt-store";
import { usePaperAttempts } from "@/lib/papers/store";
import { useStudyOwner } from "@/lib/owner";
import { useHydrated, useTabStore } from "@/lib/tab-store";
import { useVideoRecords } from "@/lib/video/progress";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { ProgressCatalog } from "./catalog";
import { collectEvidence, type Evidence } from "./evidence";
import type { SampleScenario } from "./sample-scenarios";

/*
 * Progress for the current owner (Phase 1B.9): the content catalog (a static same-origin file,
 * fetched once per page view) plus every record store this tab already keeps, combined by
 * `collectEvidence`. Nothing new is stored. In development builds only, the reviewer panel can show
 * generated sample progress instead of the records; it is labelled and never saved.
 */

export const CATALOG_PATH = "/learn/progress-catalog";

let catalogCache: ProgressCatalog | null = null;
let catalogRequest: Promise<ProgressCatalog> | null = null;

function loadCatalog(): Promise<ProgressCatalog> {
  if (catalogCache) return Promise.resolve(catalogCache);
  catalogRequest ??= fetch(CATALOG_PATH)
    .then((response) => (response.ok ? (response.json() as Promise<ProgressCatalog>) : Promise.reject(new Error(String(response.status)))))
    .then((catalog) => (catalogCache = catalog))
    .catch((error: unknown) => {
      catalogRequest = null;
      throw error;
    });
  return catalogRequest;
}

export type CatalogState = { readonly status: "loading" } | { readonly status: "error"; readonly retry: () => void } | { readonly status: "ready"; readonly catalog: ProgressCatalog };

export function useProgressCatalog(): CatalogState {
  const [state, setState] = useState<{ catalog: ProgressCatalog | null; failed: boolean }>(() => ({ catalog: catalogCache, failed: false }));
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (catalogCache) return;
    let live = true;
    loadCatalog().then(
      (catalog) => live && setState({ catalog, failed: false }),
      () => live && setState({ catalog: null, failed: true }),
    );
    return () => {
      live = false;
    };
  }, [attempt]);
  const catalog = state.catalog ?? catalogCache;
  if (catalog) return { status: "ready", catalog };
  if (state.failed)
    return {
      status: "error",
      retry: () => {
        setState({ catalog: null, failed: false });
        setAttempt((n) => n + 1);
      },
    };
  return { status: "loading" };
}

/* ---------- Lesson progress (one key per course) ---------- */

function lessonSnapshot(slugs: readonly string[], owner: string): string {
  return slugs.map((slug) => readCourseProgress(slug, owner).updatedAt ?? 0).join(",");
}

function useLessonVersion(slugs: readonly string[], owner: string): string {
  return useSyncExternalStore(
    subscribeCourseProgress,
    () => lessonSnapshot(slugs, owner),
    () => "",
  );
}

/* ---------- Sample progress (development builds only) ---------- */

type SampleModule = typeof import("./sample-scenarios");
let sampleModule: SampleModule | null = null;

function useSampleScenario(): { scenario: SampleScenario | null; module: SampleModule | null } {
  const fixtures = useTabStore(learnerFixturesStore, parseFixtures);
  const scenario = process.env.NODE_ENV !== "production" && (fixtures.progress === "sample" || fixtures.progress === "early") ? fixtures.progress : null;
  const [loaded, setLoaded] = useState<SampleModule | null>(sampleModule);
  useEffect(() => {
    if (process.env.NODE_ENV === "production" || !scenario || sampleModule) return;
    let live = true;
    import("./sample-scenarios").then((module) => {
      sampleModule = module;
      if (live) setLoaded(module);
    });
    return () => {
      live = false;
    };
  }, [scenario]);
  return { scenario, module: scenario ? (loaded ?? sampleModule) : null };
}

/* ---------- Everything together ---------- */

export type ProgressData =
  | { readonly status: "loading" }
  | { readonly status: "error"; readonly retry: () => void }
  | {
      readonly status: "ready";
      readonly owner: string;
      readonly signedIn: boolean;
      readonly catalog: ProgressCatalog;
      readonly evidence: Evidence;
      /** Generated sample progress is shown instead of the records (development builds only). */
      readonly sample: SampleScenario | null;
      /** When this view was opened (ms); every "in the last N days" uses it. */
      readonly now: number;
    };

const EMPTY: Evidence = { answers: [], activity: [], sittings: [] };

/**
 * The owner's progress evidence. `subjects` are the student's chosen subjects (sample progress is
 * generated for them); records for other subjects still count.
 */
export function useProgress(subjects: readonly string[]): ProgressData {
  const hydrated = useHydrated();
  const { owner, signedIn } = useStudyOwner();
  const catalogState = useProgressCatalog();
  const catalog = catalogState.status === "ready" ? catalogState.catalog : null;
  const mcq = useOwnerAttempts(owner);
  const topical = useOwnedRecords(practiceRecords, owner);
  const notes = useOwnedRecords(noteRecords, owner);
  const decks = useOwnedRecords(deckRecords, owner);
  const exams = useOwnerExamAttempts(owner);
  const tests = useOwnerTests(owner);
  const videos = useVideoRecords(owner);
  const papers = usePaperAttempts(owner);
  const [now] = useState(() => Date.now());
  const courseSlugs = useMemo(
    () => (catalog ? Object.values(catalog.subjects).flatMap((subject) => subject.courses?.map((course) => course.slug) ?? []) : []),
    [catalog],
  );
  const lessonVersion = useLessonVersion(courseSlugs, owner);
  const { scenario, module } = useSampleScenario();
  const subjectsKey = subjects.join("|");

  const evidence = useMemo(() => {
    if (!catalog) return EMPTY;
    if (scenario) return module ? module.sampleEvidence(scenario, owner, subjectsKey ? subjectsKey.split("|") : [], catalog, now) : EMPTY;
    void lessonVersion;
    return collectEvidence(
      {
        owner,
        mcq,
        topical,
        exams,
        tests,
        papers,
        notes,
        decks,
        videos,
        lessons: (slug) => readCourseProgress(slug, owner),
        lessonSubjects: Object.keys(catalog.subjects).filter((key) => catalog.subjects[key]?.courses?.length),
      },
      catalog,
      now,
    );
  }, [catalog, scenario, module, owner, subjectsKey, now, mcq, topical, exams, tests, papers, notes, decks, videos, lessonVersion]);

  if (catalogState.status === "error") return catalogState;
  if (!hydrated || !catalog || (scenario && !module)) return { status: "loading" };
  return { status: "ready", owner, signedIn, catalog, evidence, sample: scenario, now };
}
