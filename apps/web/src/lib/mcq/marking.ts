import type { McqKey, McqQuestion } from "@/data/mcq/model";
import { elapsedMs, type AttemptResult, type McqAttempt, type QuestionOutcome, type TopicScore } from "./attempt";

/*
 * Deterministic marking for the prototype (Phase 1B.3), kept apart from question presentation.
 * Rules (documented, not invented exam rules):
 * - Each question carries its own mark value from the paper's configuration; no negative marking,
 *   no partial credit, no grade boundaries.
 * - Exam mode: the answer held at submission is marked.
 * - Practice mode: the first checked answer decides the mark; a later right answer after a wrong
 *   check is recorded as "right on retry" but earns no mark. An unchecked answer is marked as it
 *   stands at submission.
 * - A revealed answer (Flash Reveal) is never independently correct: it scores nothing and is
 *   counted separately from incorrect and unanswered questions.
 */

export function markAttempt(
  attempt: McqAttempt,
  questions: readonly Pick<McqQuestion, "id" | "marks" | "topic">[],
  keys: ReadonlyMap<string, Pick<McqKey, "correct">>,
  now: number,
): AttemptResult {
  const perQuestion: Record<string, QuestionOutcome> = {};
  const topics = new Map<string, { correct: number; total: number }>();
  let marks = 0;
  let maxMarks = 0;
  const counts = { correct: 0, incorrect: 0, unanswered: 0, revealed: 0, answered: 0 };
  const byId = new Map(questions.map((q) => [q.id, q]));

  for (const id of attempt.questionIds) {
    const question = byId.get(id);
    const key = keys.get(id);
    if (!question || !key) continue;
    const max = question.marks;
    maxMarks += max;
    const selected = attempt.answers[id] ?? null;
    const check = attempt.checked[id];
    const topicId = question.topic.topicId;
    let outcome: QuestionOutcome;
    if (attempt.revealed.includes(id)) {
      outcome = { outcome: "revealed", selected, correct: key.correct, marks: 0, max, topicId, retried: false };
    } else if (attempt.mode === "practice" && check) {
      outcome = check.firstCorrect
        ? { outcome: "correct", selected: check.first, correct: key.correct, marks: max, max, topicId, retried: false }
        : { outcome: "incorrect", selected: check.first, correct: key.correct, marks: 0, max, topicId, retried: check.lastCorrect };
    } else if (selected) {
      const right = selected === key.correct;
      outcome = { outcome: right ? "correct" : "incorrect", selected, correct: key.correct, marks: right ? max : 0, max, topicId, retried: false };
    } else {
      outcome = { outcome: "unanswered", selected: null, correct: key.correct, marks: 0, max, topicId, retried: false };
    }
    perQuestion[id] = outcome;
    marks += outcome.marks;
    counts[outcome.outcome] += 1;
    if (selected || check) counts.answered += 1;
    const topic = topics.get(topicId) ?? { correct: 0, total: 0 };
    topic.total += 1;
    if (outcome.outcome === "correct") topic.correct += 1;
    topics.set(topicId, topic);
  }

  const topicScores: TopicScore[] = [...topics.entries()].map(([topicId, score]) => ({ topicId, ...score }));
  return {
    marks,
    maxMarks,
    ...counts,
    timeMs: elapsedMs(attempt.timer, now),
    perQuestion,
    topics: topicScores,
    markedAt: now,
  };
}

/** Practice check: is this option the key? */
export function isCorrectOption(key: Pick<McqKey, "correct"> | undefined, option: string): boolean {
  return Boolean(key && key.correct === option);
}

/** Topic rows are only judged from enough questions (prototype threshold, documented). */
export const MIN_TOPIC_SAMPLE = 3;

export function accuracy(result: Pick<AttemptResult, "correct" | "answered">): number | null {
  return result.answered ? Math.round((result.correct / result.answered) * 100) : null;
}

/** Average time per answered question, only when it means something (timer ran, ≥ 5 answers). */
export function averagePerAnswer(result: Pick<AttemptResult, "timeMs" | "answered">): number | null {
  return result.answered >= 5 && result.timeMs > 0 ? Math.round(result.timeMs / result.answered) : null;
}
