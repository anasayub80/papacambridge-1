import type { ContentBlock, MarkingMethod, QuestionKind, ResponseKind } from "../learning/model";
import type { GradeThresholds } from "../mcq/model";

/*
 * The assessment model (Phase 1B.8): one small, typed definition for curated mock papers,
 * personalised custom tests and practice retries, kept apart from the attempts made on them
 * (`lib/assessment/attempt.ts`). A definition names its questions by the stable ids the rest of the
 * product already uses (multiple-choice bank ids, written topic-question ids) with their content
 * versions, in order; it never copies question content, mark schemes or keys.
 *
 * Every definition here is a PapaCambridge SYNTHETIC SAMPLE: original questions, sample durations
 * and sample conditions. Nothing claims to be an exam board's paper, structure, timing or grade.
 * Production publishes reviewed, versioned definitions from the admin workflow and marks on the
 * server (BLUEPRINT §3).
 */

/** "mock": a curated sample paper. "custom": built by the student. "retry": questions taken again for practice. */
export type AssessmentType = "mock" | "custom" | "retry";

/** How answers are marked: by a key, by the student against a mark scheme, or both. */
export type AssessmentMarking = "auto" | "self" | "mixed";

/** The question formats a definition contains. */
export type AssessmentFormat = "mcq" | "written" | "mixed";

/** One question of a definition: enough to keep an attempt exact without loading the content. */
export interface AssessmentQuestionRef {
  /** "caie/igcse/physics-0625/2025-mj-22#4" or "tq:physics.motion:02". */
  readonly id: string;
  readonly version: string;
  readonly kind: QuestionKind;
  readonly marking: MarkingMethod;
  readonly marks: number;
  readonly topicId: string;
  readonly subtopicId: string;
  /** Its parts as answered (a multiple-choice question is one "q" part), so states need no content. */
  readonly parts: readonly AssessmentPartRef[];
  /** Shared material shown with it (kept with its partner question when both are chosen). */
  readonly stimulusId?: string;
}

export interface AssessmentPartRef {
  readonly id: string;
  readonly response: ResponseKind;
  readonly marks: number;
}

/** A supporting document a definition permits (configuration, never assumed). */
export interface SupportingMaterial {
  readonly id: string;
  readonly title: string;
  /** Where it comes from ("Written for this sample mock"). */
  readonly note: string;
  readonly blocks: readonly ContentBlock[];
}

/** The board's component the mock mirrors in name only ("Paper 2 · Multiple choice (Extended)"). */
export interface AssessmentComponent {
  /** The board's term ("Paper", "Component"). */
  readonly term: string;
  /** "2"; null for a PapaCambridge format that is not a board component. */
  readonly number: string | null;
  readonly name: string;
}

/** Free or Pro for mock exams and custom tests is not decided (FEATURE_RULES); recorded, never enforced. */
export interface AssessmentAccess {
  readonly tier: "undecided";
  readonly basis: "undecided";
}

export const UNDECIDED_ACCESS: AssessmentAccess = { tier: "undecided", basis: "undecided" };

export interface AssessmentDefinition {
  /** "mock:caie/igcse/physics-0625:a-2" · "custom:<id>" · "retry:<attempt>:<which>". */
  readonly id: string;
  readonly version: string;
  readonly type: AssessmentType;
  readonly subjectKey: string;
  readonly syllabusVersion: string;
  /** "Set A · Paper 2 · Multiple choice". */
  readonly title: string;
  /** Mock set ("a") and its label ("Set A"); null outside a set. */
  readonly set: { readonly id: string; readonly label: string } | null;
  readonly component: AssessmentComponent | null;
  /** "Extended", "Core"; null where the subject has no tiers or the format has none. */
  readonly tier: string | null;
  readonly format: AssessmentFormat;
  readonly marking: AssessmentMarking;
  readonly questions: readonly AssessmentQuestionRef[];
  readonly totalMarks: number;
  /** The sample time limit in minutes; null for an untimed test. */
  readonly minutes: number | null;
  readonly instructions: readonly string[];
  readonly equipment: readonly string[];
  readonly calculator: boolean;
  readonly materials: readonly SupportingMaterial[];
  /** Time warnings, in seconds remaining. */
  readonly warnings: readonly number[];
  readonly access: AssessmentAccess;
  /** A plain note shown with the definition ("Shorter than a real paper"). */
  readonly note: string | null;
  /** Verified published thresholds only; null means no grade is shown (always null today). */
  readonly gradeThresholds: GradeThresholds | null;
}

/** The content version every prototype definition was written against. */
export const ASSESSMENT_VERSION = "sample-1";

export const DEFAULT_WARNINGS: readonly number[] = [600, 300, 60];

export const ASSESSMENT_TYPE_LABELS: Readonly<Record<AssessmentType, string>> = {
  mock: "Mock exam",
  custom: "Custom test",
  retry: "Practice retry",
};

export const FORMAT_LABELS: Readonly<Record<AssessmentFormat, string>> = {
  mcq: "Multiple choice",
  written: "Written answers",
  mixed: "Mixed format",
};

export const MARKING_LABELS: Readonly<Record<AssessmentMarking, string>> = {
  auto: "Marked automatically by the answer key",
  self: "You mark your answers against the mark scheme",
  mixed: "Multiple choice marked by the key; written answers marked by you against the mark scheme",
};

/** Total marks of a list of questions. */
export function marksOf(questions: readonly Pick<AssessmentQuestionRef, "marks">[]): number {
  return questions.reduce((sum, question) => sum + question.marks, 0);
}

export function formatOf(questions: readonly Pick<AssessmentQuestionRef, "marking">[]): AssessmentFormat {
  const auto = questions.some((q) => q.marking === "auto");
  const self = questions.some((q) => q.marking === "self");
  return auto && self ? "mixed" : auto ? "mcq" : "written";
}

export function markingOf(format: AssessmentFormat): AssessmentMarking {
  return format === "mcq" ? "auto" : format === "written" ? "self" : "mixed";
}

/**
 * A grade for a score: only from verified published thresholds that apply to this exact
 * assessment, which no synthetic mock has. The seam for a later, verified source; never invented.
 */
export function gradeFor(definition: Pick<AssessmentDefinition, "gradeThresholds">, marks: number): string | null {
  const thresholds = definition.gradeThresholds;
  if (!thresholds?.verified) return null;
  return thresholds.grades.find((grade) => marks >= grade.min)?.grade ?? null;
}

/** The slug of a mock id ("mock:caie/igcse/physics-0625:set-a-paper-2" → "set-a-paper-2"), or null. */
export function mockSlug(id: string): string | null {
  const match = /^mock:[^:]+:([a-z0-9-]+)$/.exec(id);
  return match ? match[1]! : null;
}
