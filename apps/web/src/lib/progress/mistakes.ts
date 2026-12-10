import { MISTAKE_CLEAR_STREAK } from "@/lib/mcq/progress";
import type { QuestionKind } from "@/data/learning/model";
import type { AnswerRecord, EvidenceOrigin, MarkingSource } from "./evidence";

/*
 * The unified Mistakes Center (Phase 1B.9C). One rule for every question, the multiple-choice
 * improvement rule of Phase 1B.3 (`deriveMistakes`, `MISTAKE_CLEAR_STREAK`), applied to every
 * marked answer in time order whatever it came from: the MCQ solver, topical question sets, mock
 * exams, custom tests and retries.
 *
 * - A question becomes a mistake when a marked answer earns less than full marks, or is a Flash
 *   Reveal (scored 0 by the existing rule).
 * - It stops being active after MISTAKE_CLEAR_STREAK full-mark answers in a row; a wrong or revealed
 *   answer in between starts the count again. For the solver alone this is exactly `deriveMistakes`.
 * - States: "Needs review" (no better answer since the last wrong one), "Practising" (a full-mark
 *   answer since, or more marks than last time on a written question, but not yet cleared) and
 *   "Improved" (cleared). Nothing is deleted: improved questions stay listed.
 * - Unanswered questions are never mistakes: they are listed apart. Answers awaiting marking add
 *   nothing until marked.
 * - Written answers count from the student's own marking against the mark scheme; AI estimates never.
 *
 * The solver's own Mistakes page (/mcq/mistakes) keeps listing solver attempts only, as approved in
 * 1B.3; this center is the one place that combines every source.
 */

export type MistakeState = "needs-review" | "practising" | "improved";

export const MISTAKE_STATE_LABELS: Readonly<Record<MistakeState, string>> = {
  "needs-review": "Needs review",
  practising: "Practising",
  improved: "Improved",
};

export interface Mistake {
  readonly questionId: string;
  readonly contentVersion: string;
  readonly subjectKey: string;
  readonly syllabusVersion: string;
  readonly topicId: string;
  readonly subtopicId: string | null;
  readonly kind: QuestionKind;
  readonly source: MarkingSource;
  readonly state: MistakeState;
  /** The answer that made (or last renewed) the mistake. */
  readonly wrong: AnswerRecord;
  /** The newest marked answer. */
  readonly latest: AnswerRecord;
  readonly wrongCount: number;
  readonly streak: number;
  /** Where the question was answered wrongly (newest first, no repeats). */
  readonly origins: readonly EvidenceOrigin[];
}

export interface UnansweredItem {
  readonly questionId: string;
  readonly subjectKey: string;
  readonly topicId: string;
  readonly subtopicId: string | null;
  readonly kind: QuestionKind;
  readonly answer: AnswerRecord;
}

export interface MistakesSummary {
  readonly mistakes: readonly Mistake[];
  readonly unanswered: readonly UnansweredItem[];
}

const full = (answer: AnswerRecord) => !answer.revealed && answer.marks !== null && answer.marks >= answer.max;

/** Mistakes and unanswered questions from answers in time order. */
export function deriveAllMistakes(answers: readonly AnswerRecord[]): MistakesSummary {
  const records = new Map<string, Omit<Mistake, "state"> & { better: boolean }>();
  const newest = new Map<string, AnswerRecord>();
  for (const answer of answers) {
    if (answer.state === "pending") continue;
    newest.set(answer.questionId, answer);
    if (answer.state !== "marked" || !answer.source) continue;
    const existing = records.get(answer.questionId);
    if (!full(answer)) {
      records.set(answer.questionId, {
        questionId: answer.questionId,
        contentVersion: answer.contentVersion,
        subjectKey: answer.subjectKey,
        syllabusVersion: answer.syllabusVersion,
        topicId: answer.topicId,
        subtopicId: answer.subtopicId,
        kind: answer.kind,
        source: answer.source,
        wrong: answer,
        latest: answer,
        wrongCount: (existing?.wrongCount ?? 0) + 1,
        streak: 0,
        // A written answer that earns more than the previous wrong one is progress, not yet clear.
        better: Boolean(existing && !answer.revealed && existing.latest.marks !== null && (answer.marks ?? 0) > existing.latest.marks && existing.latest.source === "self"),
        origins: [answer.origin, ...(existing?.origins ?? []).filter((origin) => origin !== answer.origin)],
      });
    } else if (existing) {
      records.set(answer.questionId, { ...existing, latest: answer, streak: existing.streak + 1, better: false });
    }
  }
  const mistakes: Mistake[] = [...records.values()]
    .map(({ better, ...record }) => ({
      ...record,
      state: (record.streak >= MISTAKE_CLEAR_STREAK ? "improved" : record.streak > 0 || better ? "practising" : "needs-review") as MistakeState,
    }))
    .sort((a, b) => b.wrong.at - a.wrong.at);
  const unanswered: UnansweredItem[] = [...newest.values()]
    .filter((answer) => answer.state === "unanswered" && !records.has(answer.questionId))
    .map((answer) => ({ questionId: answer.questionId, subjectKey: answer.subjectKey, topicId: answer.topicId, subtopicId: answer.subtopicId, kind: answer.kind, answer }))
    .sort((a, b) => b.answer.at - a.answer.at);
  return { mistakes, unanswered };
}

export const isActive = (mistake: Mistake) => mistake.state !== "improved";

export interface MistakeFilter {
  readonly subjects?: readonly string[] | null;
  readonly topicId?: string | null;
  readonly subtopicId?: string | null;
  readonly origin?: EvidenceOrigin | null;
  readonly kind?: "mcq" | "written" | null;
  readonly state?: MistakeState | "active" | null;
  readonly source?: MarkingSource | null;
  readonly revealed?: boolean | null;
  readonly from?: number | null;
}

export function filterAllMistakes(list: readonly Mistake[], filter: MistakeFilter): Mistake[] {
  return list.filter(
    (m) =>
      (!filter.subjects?.length || filter.subjects.includes(m.subjectKey)) &&
      (!filter.topicId || m.topicId === filter.topicId) &&
      (!filter.subtopicId || m.subtopicId === filter.subtopicId) &&
      (!filter.origin || m.origins.includes(filter.origin)) &&
      (!filter.kind || (filter.kind === "mcq" ? m.kind === "mcq" : m.kind !== "mcq")) &&
      (!filter.state || (filter.state === "active" ? isActive(m) : m.state === filter.state)) &&
      (!filter.source || m.source === filter.source) &&
      (filter.revealed == null || m.wrong.revealed === filter.revealed) &&
      (filter.from == null || m.wrong.at >= filter.from),
  );
}
