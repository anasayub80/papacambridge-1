import type { McqFamily, McqPaperMeta } from "./model";

/*
 * Which sample papers have prepared MCQ content (Phase 1B.3). Pure and small, so client code can
 * ask "is this paper supported?" without loading any paper, question or curriculum fixture.
 *
 * A paper is offered for online solving only when it is listed here: being a "Multiple choice"
 * paper is necessary, not enough (no Paper 1 or Paper 2 is assumed to be MCQ). Everything listed is
 * a SYNTHETIC SAMPLE: generated original questions attached to the synthetic past-paper fixtures,
 * never a real paper's questions or a statement about real availability.
 */

export interface McqPaperRule {
  /** The paper number in the fixtures ("1" Core, "2" Extended for these samples). */
  readonly paper: string;
  readonly years: readonly number[];
  /** Variants with content; empty means every variant the fixtures have. */
  readonly variants: readonly number[];
}

export interface McqSubjectRule {
  readonly subjectKey: string;
  readonly family: McqFamily;
  readonly calculator: boolean;
  /** Sample length and duration (the real papers' lengths are not claimed). */
  readonly questions: number;
  readonly minutes: number;
  readonly papers: readonly McqPaperRule[];
}

export const MCQ_SUBJECTS: readonly McqSubjectRule[] = [
  {
    subjectKey: "caie/igcse/physics-0625",
    family: "physics",
    calculator: true,
    questions: 40,
    minutes: 45,
    papers: [
      { paper: "2", years: [2026, 2025, 2024, 2023], variants: [] },
      { paper: "1", years: [2025, 2024], variants: [2] },
    ],
  },
  {
    subjectKey: "caie/igcse/biology-0610",
    family: "biology",
    calculator: false,
    questions: 40,
    minutes: 45,
    papers: [
      { paper: "2", years: [2026, 2025, 2024], variants: [1, 2] },
      { paper: "1", years: [2025], variants: [2] },
    ],
  },
];

export function mcqSubjectRule(subjectKey: string): McqSubjectRule | null {
  return MCQ_SUBJECTS.find((rule) => rule.subjectKey === subjectKey) ?? null;
}

export function hasMcqContent(subjectKey: string): boolean {
  return mcqSubjectRule(subjectKey) !== null;
}

/** Paper ids are `${subjectKey}/${paperSlug}`; question ids add `#${number}`. */
export function mcqPaperId(subjectKey: string, paperSlug: string): string {
  return `${subjectKey}/${paperSlug}`;
}

export function splitPaperId(paperId: string): { subjectKey: string; paperSlug: string } | null {
  const parts = paperId.split("/");
  if (parts.length !== 4) return null;
  return { subjectKey: parts.slice(0, 3).join("/"), paperSlug: parts[3]! };
}

export function splitQuestionId(questionId: string): { paperId: string; number: number } | null {
  const [paperId, raw] = questionId.split("#");
  const number = Number(raw);
  if (!paperId || !Number.isInteger(number) || number < 1 || !splitPaperId(paperId)) return null;
  return { paperId, number };
}

/** Whether a paper (number, year, variant) of a subject has prepared content. */
export function isSupportedPaper(subjectKey: string, paper: { paper: string; year: number; variant?: number | null }): boolean {
  const rule = mcqSubjectRule(subjectKey);
  if (!rule) return false;
  return rule.papers.some(
    (entry) =>
      entry.paper === paper.paper &&
      entry.years.includes(paper.year) &&
      (entry.variants.length === 0 || (paper.variant != null && entry.variants.includes(paper.variant))),
  );
}

/** "Paper 22 · Multiple choice". */
export function mcqPaperName(meta: Pick<McqPaperMeta, "componentTerm" | "component" | "title">): string {
  return `${meta.componentTerm} ${meta.component} · ${meta.title}`;
}

/** "May/June 2025 · Variant 2 · Extended". */
export function mcqPaperDetail(meta: Pick<McqPaperMeta, "sessionLabel" | "year" | "variantTerm" | "variant" | "tier">): string {
  return [`${meta.sessionLabel} ${meta.year}`, meta.variant !== null && meta.variantTerm ? `${meta.variantTerm} ${meta.variant}` : null, meta.tier]
    .filter(Boolean)
    .join(" · ");
}
