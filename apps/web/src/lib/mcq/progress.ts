import type { AttemptResult, McqAttempt, Outcome } from "./attempt";

/*
 * Progress derived from an owner's attempts (Phase 1B.3). Never stored separately, so it can't
 * disagree with the attempts themselves.
 */

/* ---------- Paper status ---------- */

export type PaperState = "not-attempted" | "in-progress" | "completed";

export interface PaperProgress {
  readonly state: PaperState;
  /** The newest unfinished full-paper attempt, if any (what "Resume" opens). */
  readonly resume: McqAttempt | null;
  readonly latest: { attempt: McqAttempt; result: AttemptResult } | null;
  readonly best: { attempt: McqAttempt; result: AttemptResult } | null;
  /** Submitted full-paper attempts. */
  readonly completed: number;
}

const NOT_ATTEMPTED: PaperProgress = { state: "not-attempted", resume: null, latest: null, best: null, completed: 0 };

/** Status of one paper. Only full-paper attempts count; retries of a subset are listed in history. */
export function paperProgress(attempts: readonly McqAttempt[], paperId: string): PaperProgress {
  const own = attempts.filter((a) => a.source.kind === "paper" && a.paperId === paperId);
  if (!own.length) return NOT_ATTEMPTED;
  const resume = own.filter((a) => a.status === "in-progress").sort((a, b) => b.updatedAt - a.updatedAt)[0] ?? null;
  const done = own
    .filter((a): a is McqAttempt & { result: AttemptResult } => a.status === "submitted" && a.result !== null)
    .sort((a, b) => (b.submittedAt ?? 0) - (a.submittedAt ?? 0));
  const latest = done[0] ? { attempt: done[0], result: done[0].result } : null;
  const bestAttempt = [...done].sort((a, b) => b.result.marks - a.result.marks || (a.submittedAt ?? 0) - (b.submittedAt ?? 0))[0];
  return {
    state: resume ? "in-progress" : done.length ? "completed" : "not-attempted",
    resume,
    latest,
    best: bestAttempt ? { attempt: bestAttempt, result: bestAttempt.result } : null,
    completed: done.length,
  };
}

export function paperStateLabel(progress: PaperProgress): string {
  switch (progress.state) {
    case "in-progress":
      return "In progress";
    case "completed":
      return "Completed";
    default:
      return "Not attempted";
  }
}

export function scoreText(result: Pick<AttemptResult, "marks" | "maxMarks">): string {
  return `${result.marks}/${result.maxMarks}`;
}

/* ---------- Mistakes ---------- */

/**
 * Improvement rule (prototype, documented in PRODUCT): a question becomes an active mistake when a
 * submitted attempt marks it incorrect or revealed. It stops being active once it is answered
 * correctly (first check, no reveal) in two later submitted attempts in a row; a wrong or
 * revealed answer in between starts the count again. Unanswered questions neither add nor clear a
 * mistake. Attempt history itself is never changed.
 */
export const MISTAKE_CLEAR_STREAK = 2;

export interface MistakeRecord {
  readonly questionId: string;
  readonly paperId: string;
  readonly subjectKey: string;
  readonly topicId: string;
  readonly lastOutcome: Extract<Outcome, "incorrect" | "revealed">;
  readonly lastSelected: string | null;
  readonly lastWrongAt: number;
  readonly wrongCount: number;
  /** Correct answers in a row since the last wrong one. */
  readonly streak: number;
  /** Attempts in which this question was answered wrongly or revealed, newest first. */
  readonly attemptIds: readonly string[];
}

export interface MistakeSummary {
  readonly active: readonly MistakeRecord[];
  readonly improved: readonly MistakeRecord[];
}

export function deriveMistakes(attempts: readonly McqAttempt[]): MistakeSummary {
  const submitted = attempts
    .filter((a): a is McqAttempt & { result: AttemptResult } => a.status === "submitted" && a.result !== null)
    .sort((a, b) => (a.submittedAt ?? 0) - (b.submittedAt ?? 0));
  const records = new Map<string, MistakeRecord>();
  for (const attempt of submitted) {
    for (const questionId of attempt.questionIds) {
      const outcome = attempt.result.perQuestion[questionId];
      if (!outcome) continue;
      const existing = records.get(questionId);
      if (outcome.outcome === "incorrect" || outcome.outcome === "revealed") {
        records.set(questionId, {
          questionId,
          paperId: questionId.split("#")[0] ?? "",
          subjectKey: attempt.subjectKey,
          topicId: outcome.topicId,
          lastOutcome: outcome.outcome,
          lastSelected: outcome.selected,
          lastWrongAt: attempt.submittedAt ?? attempt.updatedAt,
          wrongCount: (existing?.wrongCount ?? 0) + 1,
          streak: 0,
          attemptIds: [attempt.id, ...(existing?.attemptIds ?? [])],
        });
      } else if (outcome.outcome === "correct" && existing) {
        records.set(questionId, { ...existing, streak: existing.streak + 1 });
      }
    }
  }
  const all = [...records.values()].sort((a, b) => b.lastWrongAt - a.lastWrongAt);
  return {
    active: all.filter((m) => m.streak < MISTAKE_CLEAR_STREAK),
    improved: all.filter((m) => m.streak >= MISTAKE_CLEAR_STREAK),
  };
}

export interface MistakeFilter {
  readonly subjectKey?: string | null;
  readonly paperId?: string | null;
  readonly topicId?: string | null;
  readonly attemptId?: string | null;
}

export function filterMistakes(list: readonly MistakeRecord[], filter: MistakeFilter): MistakeRecord[] {
  return list.filter(
    (m) =>
      (!filter.subjectKey || m.subjectKey === filter.subjectKey) &&
      (!filter.paperId || m.paperId === filter.paperId) &&
      (!filter.topicId || m.topicId === filter.topicId) &&
      (!filter.attemptId || m.attemptIds.includes(filter.attemptId)),
  );
}

/* ---------- Recent activity ---------- */

export function recentAttempts(attempts: readonly McqAttempt[], limit = 5): McqAttempt[] {
  return [...attempts].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, limit);
}
