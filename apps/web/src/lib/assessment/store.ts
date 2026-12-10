import { useMemo } from "react";
import type { AssessmentDefinition } from "@/data/assessment/model";
import { createTabStore, useTabStore } from "@/lib/tab-store";
import {
  createExamAttempt,
  isExamAttempt,
  submit,
  type ExamAttempt,
  type StartOptions,
} from "./attempt";

/*
 * Assessment records kept in this browser tab only (Phase 1B.8), with the shared tab-store and
 * per-owner record utilities: a refresh, Back or a later visit in the same tab resumes them;
 * closing the tab clears them; nothing is sent anywhere. If the browser blocks storage, records stay
 * in memory for this page and the workspace says so instead of pretending to save.
 *
 * - Attempts (`pc_exam_attempts_v1`): one per sitting. In progress, only answering changes them;
 *   once submitted, the answers, flags, rough work and timing are frozen and only marking can be
 *   added (`mark`). A resit is a new attempt; nothing ever overwrites a submitted one.
 * - Test definitions (`pc_custom_tests_v1`) live in `test-store.ts`, so pages that only list
 *   attempts (Home, My Library) don't load the test builder.
 *
 * Every record names its owner ("guest" or the demo account's owner id): one synthetic account
 * never sees another's attempts or tests.
 */

export const EXAM_ATTEMPTS_KEY = "pc_exam_attempts_v1";
const MAX_ATTEMPTS = 80;

/* ---------- Attempts ---------- */

export function parseExamAttempts(raw: string): ExamAttempt[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as { v?: unknown; items?: unknown };
    return parsed?.v === 1 && Array.isArray(parsed.items) ? parsed.items.filter(isExamAttempt).slice(0, MAX_ATTEMPTS) : [];
  } catch {
    return [];
  }
}

/** Keeps the newest attempts; an unfinished attempt is never dropped to make room. */
function prune(items: readonly ExamAttempt[]): ExamAttempt[] {
  if (items.length <= MAX_ATTEMPTS) return [...items];
  const open = items.filter((a) => a.status === "in-progress");
  const done = items.filter((a) => a.status === "submitted").slice(0, Math.max(0, MAX_ATTEMPTS - open.length));
  const keep = new Set([...open, ...done]);
  return items.filter((a) => keep.has(a));
}

const attemptsTab = createTabStore<ExamAttempt[]>(EXAM_ATTEMPTS_KEY, parseExamAttempts, (items) =>
  items.length ? JSON.stringify({ v: 1, items }) : null,
);

/** Fields that never change after submission. */
function frozen(before: ExamAttempt, after: ExamAttempt): ExamAttempt {
  return {
    ...after,
    id: before.id,
    owner: before.owner,
    subjectKey: before.subjectKey,
    assessment: before.assessment,
    questions: before.questions,
    totalMarks: before.totalMarks,
    minutes: before.minutes,
    createdAt: before.createdAt,
    status: "submitted",
    submittedAt: before.submittedAt,
    submitReason: before.submitReason,
    timer: before.timer,
    answers: before.answers,
    inked: before.inked,
    flags: before.flags,
    rough: before.rough,
    retryOf: before.retryOf,
    from: before.from,
  };
}

function replace(id: string, change: (before: ExamAttempt) => ExamAttempt): ExamAttempt | null {
  let result: ExamAttempt | null = null;
  attemptsTab.update((items) => {
    const index = items.findIndex((a) => a.id === id);
    if (index < 0) return items;
    const before = items[index]!;
    const after = change(before);
    result = after;
    if (after === before) return items;
    const next = [...items];
    next.splice(index, 1);
    return prune([after, ...next]);
  });
  return result;
}

export const examStore = {
  tab: attemptsTab,
  all: (): ExamAttempt[] => attemptsTab.read(),
  find: (id: string): ExamAttempt | null => attemptsTab.read().find((a) => a.id === id) ?? null,
  /** Starts a new attempt (the timer starts now) and stores it at once, so a refresh straight after finds it. */
  start(definition: AssessmentDefinition, options: StartOptions): ExamAttempt {
    const attempt = createExamAttempt(definition, options, Date.now());
    attemptsTab.update((items) => prune([attempt, ...items]));
    return attempt;
  },
  /** Answering: changes an in-progress attempt only. A submitted attempt is returned unchanged. */
  update(id: string, change: (attempt: ExamAttempt) => ExamAttempt): ExamAttempt | null {
    return replace(id, (before) => {
      if (before.status !== "in-progress") return before;
      const after = change(before);
      if (after === before) return before;
      return { ...after, id: before.id, owner: before.owner, createdAt: before.createdAt, questions: before.questions, assessment: before.assessment };
    });
  },
  /** Submits once; a second call (a double click, a timeout racing a click) changes nothing. */
  submit(id: string, reason: "manual" | "time"): ExamAttempt | null {
    return replace(id, (before) => submit(before, reason, Date.now()));
  },
  /** Marking and review after submission: answers, flags, rough work and timing stay as submitted. */
  mark(id: string, change: (attempt: ExamAttempt) => ExamAttempt): ExamAttempt | null {
    return replace(id, (before) => {
      if (before.status !== "submitted") return before;
      const after = change(before);
      return after === before ? before : frozen(before, after);
    });
  },
  /** Removes an unfinished attempt the student chose to discard. Submitted attempts stay. */
  discard(id: string) {
    attemptsTab.update((items) => (items.some((a) => a.id === id && a.status === "in-progress") ? items.filter((a) => a.id !== id) : items));
  },
  /** True when the browser refused storage (records live in memory for this page only). */
  blocked: () => attemptsTab.isBlocked(),
};

/** All of this tab's attempts (the server render and hydration see none). */
export function useExamAttempts(): readonly ExamAttempt[] {
  return useTabStore(attemptsTab, parseExamAttempts);
}

/** One owner's attempts, newest first. */
export function useOwnerExamAttempts(owner: string): readonly ExamAttempt[] {
  const all = useExamAttempts();
  return useMemo(() => all.filter((a) => a.owner === owner).sort((a, b) => b.updatedAt - a.updatedAt), [all, owner]);
}

export function useExamAttempt(id: string | null): ExamAttempt | null {
  const all = useExamAttempts();
  return useMemo(() => (id ? (all.find((a) => a.id === id) ?? null) : null), [all, id]);
}

/** Plain-language save status, as in the MCQ solver. */
export function examSaveText(blocked: boolean): string {
  return blocked ? "Not saved: this browser blocked storage. Your answers stay while this page is open." : "Saved in this tab, not to an account";
}
