import type { PartScheme, QuestionScheme, TopicQuestion } from "@/data/learning/model";
import type { PartAnswer } from "./records";

/*
 * Self-marking (Phase 1B.4). The student ticks the mark points their answer earns; a part never
 * scores more than its marks (or its "any n from" limit), and the question total is the sum of the
 * parts. Multiple-choice parts are marked by their key instead. Pure, so the workspace and tests
 * share one rule. A student's own marks are shown as theirs, never as an examiner's.
 */

/** Marks for the points ticked in one part, capped at the part's maximum. */
export function partScore(scheme: PartScheme, awarded: readonly string[]): { raw: number; score: number; capped: boolean } {
  const ticked = new Set(awarded);
  const raw = scheme.points.filter((point) => ticked.has(point.id)).reduce((sum, point) => sum + point.marks, 0);
  const limit = Math.min(scheme.max, scheme.anyOf ?? scheme.max);
  return { raw, score: Math.min(raw, limit), capped: raw > limit };
}

/** A choice part's marks from its key: full marks for the correct option, none otherwise. */
export function choiceScore(scheme: PartScheme, answer: PartAnswer | undefined): number {
  return scheme.correct && answer?.choice === scheme.correct ? scheme.max : 0;
}

/** The whole question's marks, given the points ticked per part and the answers (for choice parts). */
export function questionScore(
  question: Pick<TopicQuestion, "parts">,
  scheme: QuestionScheme,
  awarded: Readonly<Record<string, readonly string[]>>,
  answers: Readonly<Record<string, PartAnswer>>,
): { score: number; max: number } {
  let score = 0;
  let max = 0;
  for (const part of question.parts) {
    const partScheme = scheme.parts.find((entry) => entry.partId === part.id);
    max += part.marks;
    if (!partScheme) continue;
    const earned = part.response === "choice" ? choiceScore(partScheme, answers[part.id]) : partScore(partScheme, awarded[part.id] ?? []).score;
    score += Math.min(earned, part.marks);
  }
  return { score, max };
}

/** Keeps only point ids that exist in the scheme (a content update can remove points). */
export function cleanAwarded(scheme: QuestionScheme, awarded: Readonly<Record<string, readonly string[]>>): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const part of scheme.parts) {
    const ids = new Set(part.points.map((point) => point.id));
    const kept = (awarded[part.partId] ?? []).filter((id) => ids.has(id));
    if (kept.length) out[part.partId] = kept;
  }
  return out;
}

/** Whether every part has something to mark (text typed, an option chosen, or ink drawn). */
export function hasAnswer(question: Pick<TopicQuestion, "parts">, answers: Readonly<Record<string, PartAnswer>>, inked: ReadonlySet<string>): boolean {
  return question.parts.some((part) =>
    part.response === "drawing" ? inked.has(part.id) : part.response === "choice" ? Boolean(answers[part.id]?.choice) : Boolean(answers[part.id]?.text?.trim()),
  );
}
