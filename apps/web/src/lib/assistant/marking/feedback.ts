import type { ContentBlock, Inline, PartScheme } from "@/data/learning/model";
import type { ResourceLink } from "../reply";

/*
 * Structured answer feedback (Phase 1B.7D): the shape a future AI marking service must return,
 * and the checks every result passes before it is shown. In the prototype the results are written
 * in advance for a few synthetic sample answers (`samples.ts`) and say so; nothing is sent anywhere.
 *
 * Four kinds of mark stay apart (MarkingOutcome): a multiple-choice key's mark, the student's own
 * self-marking, an AI estimate, and an official examiner mark (only ever from a verified source).
 * An estimate never changes a self-marked result, an attempt, progress or mastery.
 */

export type FeedbackStatus =
  /** A full estimate. */
  | "estimate"
  /** An estimate with points the marker couldn't decide ("unclear"); never a percentage. */
  | "low-confidence"
  /** The answer can't be assessed (the prototype only knows its sample answers). */
  | "unable"
  /** The question part has no mark scheme points to mark against. */
  | "missing-rubric";

export interface FeedbackPoint {
  /** A mark point id from the part's mark scheme: never a point the scheme doesn't have. */
  readonly pointId: string;
  readonly marks: number;
  readonly status: "awarded" | "missed" | "unclear";
  /** Why: what in the answer earned it, or what it lacks. */
  readonly comment: readonly Inline[];
  /** Words quoted from the answer as evidence. */
  readonly evidence?: string;
}

export interface AnswerFeedback {
  readonly ref: {
    /** Where it was marked ("topic-practice"; mock exams later). */
    readonly assessment: "topic-practice" | "mock-exam";
    readonly subjectKey: string;
    readonly questionId: string;
    readonly partId: string;
    readonly questionVersion: string;
    readonly schemeVersion: string;
  };
  readonly answer: {
    /** 1 for the first answer marked, +1 for each changed answer marked after it. */
    readonly version: number;
    readonly text: string;
    /** A synthetic sample answer, when the student chose one instead of their own. */
    readonly sample: { readonly id: string; readonly label: string } | null;
    readonly kind: "typed" | "maths";
  };
  readonly status: FeedbackStatus;
  /** The part's maximum, from the mark scheme. */
  readonly max: number;
  /** Estimated marks: awarded points only, capped at the maximum ("any n from" too). Null when not assessed. */
  readonly estimate: number | null;
  readonly points: readonly FeedbackPoint[];
  readonly summary: readonly Inline[];
  /** Common mistakes, only those the sample mark scheme lists that this answer shows. */
  readonly mistakes: readonly (readonly Inline[])[];
  readonly improvements: readonly (readonly Inline[])[];
  /** An improved version of this answer (synthetic), or null. */
  readonly improved: readonly ContentBlock[] | null;
  readonly links: readonly ResourceLink[];
  readonly limitations: readonly string[];
  /** Page-visit time (ms), for ordering versions only. */
  readonly createdAt: number;
}

/** The most a part can score: its maximum, or its "any n from" limit. */
export function partLimit(scheme: Pick<PartScheme, "max" | "anyOf">): number {
  return Math.min(scheme.max, scheme.anyOf ?? scheme.max);
}

/** Marks from awarded points, capped at the part's limit. Unclear and missed points earn nothing. */
export function estimateFromPoints(scheme: Pick<PartScheme, "max" | "anyOf">, points: readonly FeedbackPoint[]): { raw: number; score: number; capped: boolean } {
  const raw = points.filter((point) => point.status === "awarded").reduce((sum, point) => sum + point.marks, 0);
  const limit = partLimit(scheme);
  return { raw, score: Math.min(raw, limit), capped: raw > limit };
}

export type FeedbackCheck = { readonly ok: true } | { readonly ok: false; readonly problems: readonly string[] };

/**
 * Checks a result against the part's mark scheme: every point exists in the scheme with its marks,
 * no point appears twice, the maximum is the scheme's, and the estimate is exactly the awarded
 * points capped at the limit. A result that fails is never shown as a mark.
 */
export function validateFeedback(result: AnswerFeedback, scheme: PartScheme): FeedbackCheck {
  const problems: string[] = [];
  if (result.ref.partId !== scheme.partId) problems.push("part does not match the scheme");
  if (result.max !== scheme.max) problems.push("maximum differs from the scheme");
  const seen = new Set<string>();
  for (const point of result.points) {
    const schemePoint = scheme.points.find((entry) => entry.id === point.pointId);
    if (!schemePoint) problems.push(`point ${point.pointId} is not in the scheme`);
    else if (schemePoint.marks !== point.marks) problems.push(`point ${point.pointId} has the wrong marks`);
    if (seen.has(point.pointId)) problems.push(`point ${point.pointId} appears twice`);
    seen.add(point.pointId);
  }
  const assessed = result.status === "estimate" || result.status === "low-confidence";
  if (assessed) {
    const { score } = estimateFromPoints(scheme, result.points);
    if (result.estimate !== score) problems.push("estimate is not the capped total of awarded points");
    if (result.estimate !== null && (result.estimate < 0 || result.estimate > partLimit(scheme))) problems.push("estimate is out of range");
    if (result.status === "estimate" && result.points.some((point) => point.status === "unclear")) problems.push("unclear points need the low-confidence status");
  } else if (result.estimate !== null) {
    problems.push("an unassessed answer has no estimate");
  }
  return problems.length ? { ok: false, problems } : { ok: true };
}

/* ---------- Marking outcomes: the seam for progress reporting (1B.9) ---------- */

export type MarkingSource =
  /** A multiple-choice key, applied by the marking rules. */
  | "mcq-key"
  /** The student's own marks against the mark scheme. */
  | "self"
  /** An AI estimate (sample feedback in the prototype). */
  | "ai-estimate"
  /** An official examiner's mark, only ever from a verified source (none exists). */
  | "examiner";

export interface MarkingOutcome {
  readonly source: MarkingSource;
  readonly questionId: string;
  readonly partId: string | null;
  readonly score: number;
  readonly max: number;
  readonly answerVersion: number | null;
}

/**
 * Which outcomes progress may count (1B.9 decides how). Today: keys and the student's own marks, as
 * the topic and MCQ records already do. AI estimates count only if the owner approves it after an
 * accuracy review; examiner marks need a verified source. Prototype: never.
 */
export function countsTowardProgress(outcome: Pick<MarkingOutcome, "source">): boolean {
  return outcome.source === "mcq-key" || outcome.source === "self";
}

export function feedbackOutcome(result: AnswerFeedback): MarkingOutcome | null {
  if (result.estimate === null) return null;
  return { source: "ai-estimate", questionId: result.ref.questionId, partId: result.ref.partId, score: result.estimate, max: result.max, answerVersion: result.answer.version };
}

/** Compares answers as the sample marker does: case, spacing and final full stops don't matter. */
export function normaliseAnswer(text: string): string {
  return text
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[.\s]+$/, "");
}
