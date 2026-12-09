import { attempted, emptyAttempt, practiceRecords, type PracticeLayout, type PracticeSession, type QuestionAttempt } from "./records";

/*
 * Topical practice sessions (Phase 1B.4): creating, resuming and changing a session in this tab
 * (`pc_topic_practice_v1`). A session keeps the questions it was started with, in order, so the
 * list does not shift under the student when filters or saved items change.
 */

export interface NewSession {
  readonly owner: string;
  readonly subjectKey: string;
  readonly topicId: string;
  readonly version: string;
  readonly title: string;
  readonly label: string;
  /** Where the session reopens (the practice route; `session` is added). */
  readonly path: string;
  readonly questions: readonly { readonly id: string; readonly marks: number }[];
  readonly startAt?: string | null;
  readonly layout: PracticeLayout;
}

export function newSessionId(now: number = Date.now(), random: () => number = Math.random): string {
  return `tp${now.toString(36)}${Math.floor(random() * 36 ** 4).toString(36).padStart(4, "0")}`;
}

export function withSessionParam(path: string, id: string): string {
  const [base, query = ""] = path.split("?");
  const params = new URLSearchParams(query);
  params.set("session", id);
  params.delete("q");
  return `${base}?${params.toString()}`;
}

export function createSession(input: NewSession, now: number = Date.now(), id: string = newSessionId(now)): PracticeSession {
  const ids = input.questions.map((q) => q.id);
  const start = input.startAt ? ids.indexOf(input.startAt) : -1;
  const attempts: Record<string, QuestionAttempt> = {};
  for (const q of input.questions) attempts[q.id] = emptyAttempt(q.marks, now);
  return {
    owner: input.owner,
    id,
    version: input.version,
    subjectKey: input.subjectKey,
    topicId: input.topicId,
    title: input.title,
    href: withSessionParam(input.path, id),
    label: input.label,
    questionIds: ids,
    index: Math.max(0, start),
    layout: input.layout,
    attempts,
    status: "in-progress",
    startedAt: now,
    updatedAt: now,
  };
}

export function saveSession(session: PracticeSession) {
  practiceRecords.update(session.owner, session.id, () => session);
}

/** Changes one question's attempt (and the session's time). */
export function updateAttempt(session: PracticeSession, questionId: string, change: (attempt: QuestionAttempt) => QuestionAttempt, now: number = Date.now()): PracticeSession {
  const current = session.attempts[questionId];
  if (!current) return session;
  return { ...session, attempts: { ...session.attempts, [questionId]: { ...change(current), updatedAt: now } }, updatedAt: now };
}

/**
 * "Try again": the earlier score goes into history and the review and marks are cleared; the
 * answer stays, so the student can improve it rather than start from nothing.
 */
export function retry(attempt: QuestionAttempt, now: number = Date.now()): QuestionAttempt {
  return {
    ...attempt,
    reviewed: false,
    awarded: {},
    score: null,
    skipped: false,
    history: attempt.score !== null ? [...attempt.history, { score: attempt.score, at: now }].slice(-20) : attempt.history,
  };
}

export interface SessionProgress {
  readonly total: number;
  readonly attempted: number;
  readonly marked: number;
  readonly score: number;
  readonly max: number;
  readonly flagged: number;
}

export function sessionProgress(session: PracticeSession): SessionProgress {
  let done = 0;
  let marked = 0;
  let score = 0;
  let max = 0;
  let flagged = 0;
  for (const id of session.questionIds) {
    const attempt = session.attempts[id];
    if (!attempt) continue;
    if (attempted(attempt)) done++;
    if (attempt.flagged) flagged++;
    if (attempt.score !== null) {
      marked++;
      score += attempt.score;
      max += attempt.max;
    }
  }
  return { total: session.questionIds.length, attempted: done, marked, score, max, flagged };
}
