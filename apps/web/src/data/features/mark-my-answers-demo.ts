import type { Inline } from "@/data/mcq/model";
import type { PartAnswer } from "@/lib/learning/records";
import type { AiFeedback, AiPointResult } from "@/lib/papers/ai-marking";
import { paperAnswerDemoBase, type PaperAnswerDemoBase } from "./paper-answer-demo";

/*
 * The Mark My Answers page's live demonstration: the first two questions of the synthetic sample
 * paper, already answered by a SYNTHETIC student (the answers below, written by PapaCambridge for this
 * page), ready to mark in the workspace's own components: Check opens the part's typed mark scheme,
 * the student ticks the points earned and saves their marks, and the navigator keeps the total.
 *
 * AI Mark Answer shows the workspace's own AI marking panel with SAMPLE RESULTS written in advance
 * for exactly these answers (not produced by AI, and labelled so by the panel). They are not the
 * fixture environment's sample marker (`lib/papers/ai-marking-fixtures.ts`, never loaded here): every
 * build has them, they cover only these answers, and each one passes the same check against the
 * mark scheme as a real result (`checkAiResult`) before it is shown. An answer the student changes
 * gets no estimate ("mark it yourself"). Everything stays in memory: nothing is saved.
 */

/** Two questions, four parts: enough to mark a few parts and watch the total build up. */
const DEMO_QUESTIONS = 2;

/** One part's sample AI result, for the sample answer only. Its maximum, version and total come from the mark scheme. */
export interface SampleAiResult {
  readonly partId: string;
  readonly points: readonly AiPointResult[];
  readonly summary: readonly Inline[];
  readonly feedback: AiFeedback;
}

export interface MarkMyAnswersDemoSetup extends PaperAnswerDemoBase {
  /** The synthetic student's answers, by answer box ("1a", "1a.working", "2a"). */
  readonly answers: Readonly<Record<string, PartAnswer>>;
  /** Sample AI results written in advance for those answers, one per part. */
  readonly results: readonly SampleAiResult[];
}

/** What AI Mark Answer says about an answer the demo has no sample result for. */
export const NO_SAMPLE_RESULT: readonly Inline[] = [
  "This demonstration has sample AI feedback only for the answers it starts with. Check this answer against the mark scheme and mark it yourself.",
];

const SAMPLE_ANSWERS: Readonly<Record<string, PartAnswer>> = {
  "1a.working": { text: "3/4 + 2/5 = 15/20 + 8/20 = 23/20" },
  "1a": { text: "1 3/20" },
  "1b": { text: "48.2 × 10⁻⁵" },
  "2a.working": { text: "5x − 2x = 11 + 7\n3x = 18" },
  "2a": { text: "6" },
  "2b.working": { text: "(2x + 3)(x − 4) = 2x² − 8x + 3x − 12" },
  "2b": { text: "2x² − 5x + 12" },
};

const achieved = (pointId: string, awarded: number, reason: string, evidence: string): AiPointResult => ({ pointId, status: "achieved", awarded, reason: [reason], evidence });
const missed = (pointId: string, reason: string): AiPointResult => ({ pointId, status: "not-achieved", awarded: 0, reason: [reason] });
const lines = (...items: string[]): Inline[][] => items.map((item) => [item]);

const SAMPLE_RESULTS: readonly SampleAiResult[] = [
  {
    partId: "1a",
    points: [
      achieved("m1", 1, "The working rewrites both fractions over 20 before adding them, which is the method this point asks for.", "15/20 + 8/20"),
      achieved("a1", 1, "1 3/20 matches the mark scheme and is written as a mixed number.", "1 3/20"),
    ],
    summary: ["Both marks: a correct method, and the answer in the form the question asks for."],
    feedback: {
      correct: lines("Both fractions were rewritten over 20, so the numerators could be added directly.", "23/20 was turned into 1 3/20, the form the question asked for."),
      wrong: [],
      improve: lines("No marks were missed. On a harder question, the line over a common denominator still earns method credit if the final answer goes wrong."),
    },
  },
  {
    partId: "1b",
    points: [missed("b1", "48.2 × 10⁻⁵ equals 0.000 482, but it isn’t standard form: the number before the power of 10 must be at least 1 and less than 10.")],
    summary: ["No mark: the value is right, but it isn’t written in standard form."],
    feedback: {
      correct: lines("The value is right: 48.2 × 10⁻⁵ equals 0.000 482."),
      wrong: lines("48.2 is more than 10, so the answer isn’t in standard form."),
      improve: lines("Put the decimal point after the first non-zero digit to get 4.82, then count how far it moved: 4.82 × 10⁻⁴."),
    },
  },
  {
    partId: "2a",
    points: [
      achieved("m1", 1, "The working collects the x terms on one side and the numbers on the other, reaching 3x = 18.", "3x = 18"),
      achieved("a1", 1, "x = 6 matches the mark scheme.", "6"),
    ],
    summary: ["Both marks: the equation is rearranged correctly and solved."],
    feedback: {
      correct: lines("The x terms and the numbers were gathered in one clear step.", "Dividing both sides by 3 finished the solution."),
      wrong: [],
      improve: lines("Check by substituting: 5 × 6 − 7 = 23 and 2 × 6 + 11 = 23, so both sides agree."),
    },
  },
  {
    partId: "2b",
    points: [
      achieved("m1", 1, "All four terms of the expansion are correct in the working, more than the three this point needs.", "2x² − 8x + 3x − 12"),
      missed("a1", "The final answer has +12 where the expansion gives −12, so it isn’t 2x² − 5x − 12."),
    ],
    summary: ["One of two marks: the expansion is right, but a sign changed when the terms were collected."],
    feedback: {
      correct: lines("Every term in the first bracket was multiplied by every term in the second."),
      wrong: lines("The number term is −12 in the working but +12 in the final answer."),
      improve: lines("Copy each sign with its term when you collect like terms. To check, put x = 1 into the question and your answer: both should give −15."),
    },
  },
];

/** The paper the sample answers were written for: on any other, the demo starts with empty boxes. */
const SAMPLE_PAPER = "caie/igcse/mathematics-0580/2025-mj-42";

export function markMyAnswersDemoSetup(): MarkMyAnswersDemoSetup | null {
  const base = paperAnswerDemoBase(DEMO_QUESTIONS);
  if (!base) return null;
  const ours = base.paperId === SAMPLE_PAPER;
  return { ...base, answers: ours ? SAMPLE_ANSWERS : {}, results: ours ? SAMPLE_RESULTS : [] };
}
