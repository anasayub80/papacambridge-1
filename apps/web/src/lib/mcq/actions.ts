import type { McqKey, McqQuestion } from "@/data/mcq/model";
import { isLocked, MAX_NOTE, pauseTimer, resumeTimer, type McqAttempt } from "./attempt";
import { markAttempt } from "./marking";

/*
 * Pure changes to an in-progress attempt (Phase 1B.3). Each returns the same object when nothing
 * changes, so the store can skip writes; none of them touches a locked attempt (submitted, or an
 * exam past its cutoff). The store refuses changes to submitted attempts as well.
 */

const touch = (attempt: McqAttempt, change: Partial<McqAttempt>, now: number): McqAttempt => ({ ...attempt, ...change, updatedAt: now });
const toggle = (list: readonly string[], id: string) => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id]);
const without = (list: readonly string[], id: string) => (list.includes(id) ? list.filter((item) => item !== id) : list);

/** Practice: a checked answer is settled until "Try again"; a revealed or first-time-right one for good. */
export function isSettled(attempt: McqAttempt, questionId: string): boolean {
  if (attempt.mode !== "practice") return false;
  const check = attempt.checked[questionId];
  return Boolean(attempt.revealed.includes(questionId) || (check && attempt.answers[questionId] === check.last));
}

export function canAnswer(attempt: McqAttempt, questionId: string, now: number): boolean {
  return !isLocked(attempt, now) && !isSettled(attempt, questionId);
}

export function selectAnswer(attempt: McqAttempt, questionId: string, option: string, now: number): McqAttempt {
  if (!canAnswer(attempt, questionId, now) || attempt.answers[questionId] === option) return attempt;
  return touch(attempt, { answers: { ...attempt.answers, [questionId]: option }, skipped: without(attempt.skipped, questionId) }, now);
}

export function clearAnswer(attempt: McqAttempt, questionId: string, now: number): McqAttempt {
  if (!canAnswer(attempt, questionId, now) || !attempt.answers[questionId]) return attempt;
  const answers = { ...attempt.answers };
  delete answers[questionId];
  return touch(attempt, { answers }, now);
}

/** Practice "Try again" after a wrong check: frees the question for another answer (the first check still decides the mark). */
export function tryAgain(attempt: McqAttempt, questionId: string, now: number): McqAttempt {
  const check = attempt.checked[questionId];
  if (isLocked(attempt, now) || attempt.mode !== "practice" || !check || check.firstCorrect || attempt.revealed.includes(questionId)) return attempt;
  const answers = { ...attempt.answers };
  delete answers[questionId];
  return touch(attempt, { answers }, now);
}

export function toggleFlag(attempt: McqAttempt, questionId: string, now: number): McqAttempt {
  return isLocked(attempt, now) ? attempt : touch(attempt, { flags: toggle(attempt.flags, questionId) }, now);
}

/** Crossing out an option is a reading aid; it never changes the answer. */
export function toggleStrike(attempt: McqAttempt, questionId: string, option: string, now: number): McqAttempt {
  if (isLocked(attempt, now)) return attempt;
  const current = attempt.struck[questionId] ?? [];
  const next = toggle(current, option);
  const struck = { ...attempt.struck };
  if (next.length) struck[questionId] = next;
  else delete struck[questionId];
  return touch(attempt, { struck }, now);
}

export function setNote(attempt: McqAttempt, questionId: string, text: string, now: number): McqAttempt {
  if (isLocked(attempt, now)) return attempt;
  const value = text.slice(0, MAX_NOTE);
  if ((attempt.notes[questionId] ?? "") === value) return attempt;
  const notes = { ...attempt.notes };
  if (value) notes[questionId] = value;
  else delete notes[questionId];
  return touch(attempt, { notes }, now);
}

export function markInk(attempt: McqAttempt, questionId: string, has: boolean, now: number): McqAttempt {
  if (has === attempt.ink.includes(questionId)) return attempt;
  return touch(attempt, { ink: has ? [...attempt.ink, questionId] : without(attempt.ink, questionId) }, now);
}

/** Leaving an unanswered question marks it skipped (shown in the navigator), answering clears it. */
export function moveTo(attempt: McqAttempt, index: number, now: number): McqAttempt {
  const target = Math.min(Math.max(0, index), attempt.questionIds.length - 1);
  if (target === attempt.current) return attempt;
  const leaving = attempt.questionIds[attempt.current];
  const skip = leaving && !attempt.answers[leaving] && !attempt.revealed.includes(leaving) && attempt.status === "in-progress" && !attempt.skipped.includes(leaving);
  return touch(attempt, { current: target, skipped: skip ? [...attempt.skipped, leaving] : attempt.skipped }, now);
}

/** Practice check: records the first and latest checked answers. */
export function checkAnswer(attempt: McqAttempt, questionId: string, key: Pick<McqKey, "correct">, now: number): McqAttempt {
  const selected = attempt.answers[questionId];
  if (attempt.mode !== "practice" || !selected || isLocked(attempt, now) || isSettled(attempt, questionId)) return attempt;
  const right = selected === key.correct;
  const before = attempt.checked[questionId];
  const record = before
    ? { ...before, last: selected, lastCorrect: right, tries: before.tries + 1 }
    : { first: selected, firstCorrect: right, last: selected, lastCorrect: right, tries: 1 };
  return touch(attempt, { checked: { ...attempt.checked, [questionId]: record } }, now);
}

/** Practice Flash Reveal: the answer was shown, so the question earns no mark (recorded separately). */
export function revealAnswer(attempt: McqAttempt, questionId: string, now: number): McqAttempt {
  if (attempt.mode !== "practice" || isLocked(attempt, now) || attempt.revealed.includes(questionId) || attempt.checked[questionId]?.firstCorrect) return attempt;
  return touch(attempt, { revealed: [...attempt.revealed, questionId], skipped: without(attempt.skipped, questionId) }, now);
}

export function pause(attempt: McqAttempt, now: number, away = false): McqAttempt {
  if (attempt.status !== "in-progress") return attempt;
  const timer = pauseTimer(attempt.timer, now, away);
  return timer === attempt.timer ? attempt : touch(attempt, { timer }, now);
}

export function resume(attempt: McqAttempt, now: number): McqAttempt {
  if (attempt.status !== "in-progress") return attempt;
  const timer = resumeTimer(attempt.timer, now);
  return timer === attempt.timer ? attempt : touch(attempt, { timer }, now);
}

export function noteWarning(attempt: McqAttempt, seconds: number, now: number): McqAttempt {
  return attempt.timer.warned.includes(seconds) ? attempt : touch(attempt, { timer: { ...attempt.timer, warned: [...attempt.timer.warned, seconds] } }, now);
}

/**
 * Submits the attempt with its result. The timer stops at the moment of submission (an exam that
 * ran out stops at its limit). Calling it on a submitted attempt changes nothing.
 */
export function submitAttempt(
  attempt: McqAttempt,
  questions: readonly Pick<McqQuestion, "id" | "marks" | "topic">[],
  keys: ReadonlyMap<string, Pick<McqKey, "correct">>,
  reason: "manual" | "time",
  now: number,
): McqAttempt {
  if (attempt.status === "submitted") return attempt;
  const stopAt = reason === "time" && attempt.timer.limitMs !== null && attempt.timer.runningSince !== null
    ? Math.min(now, attempt.timer.runningSince + attempt.timer.limitMs - attempt.timer.accumulatedMs)
    : now;
  const stopped = { ...attempt, timer: { ...attempt.timer, accumulatedMs: Math.max(0, attempt.timer.accumulatedMs + (attempt.timer.runningSince !== null ? stopAt - attempt.timer.runningSince : 0)), runningSince: null } };
  const result = markAttempt(stopped, questions, keys, stopAt);
  return { ...stopped, status: "submitted", submittedAt: now, submitReason: reason, result, updatedAt: now };
}
