import { LEARNING_CONTENT_VERSION, SYNTHETIC, type ContentBlock, type QuestionKind, type QuestionPart, type TopicQuestion } from "./model";

/*
 * Assembles a written sample question (Phase 1B.4) from its subtopic and its synthetic sample
 * paper slug, so ids, year, session and component always agree with the subject's sample listing
 * (tested against `data/past-papers.ts`). CAIE IGCSE science components and series only: the only
 * subjects with topical question content in the prototype.
 */

const SESSIONS: Readonly<Record<string, string>> = { fm: "February March", mj: "May June", on: "October November" };
const PAPER_NAMES: Readonly<Record<string, string>> = {
  "1": "Multiple choice (Core)",
  "2": "Multiple choice (Extended)",
  "3": "Theory (Core)",
  "4": "Theory (Extended)",
  "5": "Practical test",
  "6": "Alternative to practical",
};

export function paperName(paper: string): string {
  return PAPER_NAMES[paper] ?? `Paper ${paper}`;
}

export function sessionLabel(id: string): string {
  return SESSIONS[id] ?? id;
}

/** "2025-mj-42" → 2025, May June, paper "4". */
export function parseSamplePaper(slug: string): { year: number; session: { id: string; label: string }; paper: string } {
  const match = /^(\d{4})-(fm|mj|on)-(\d)(\d)$/.exec(slug);
  if (!match) throw new Error(`Not a CAIE sample paper slug: ${slug}`);
  return { year: Number(match[1]), session: { id: match[2]!, label: SESSIONS[match[2]!]! }, paper: match[3]! };
}

export interface WrittenInput {
  readonly id: string;
  /** "motion.speed-and-velocity": the topic and subtopic slugs. */
  readonly sub: string;
  readonly kind: Exclude<QuestionKind, "mcq">;
  /** Synthetic sample paper slug in the subject's listing. */
  readonly paper: string;
  readonly number: number;
  readonly difficulty: 1 | 2 | 3;
  readonly calculator?: boolean;
  readonly stimulusId?: string;
  readonly intro?: readonly ContentBlock[];
  readonly parts: readonly QuestionPart[];
}

export function writtenQuestion(subjectKey: string, syllabusVersion: string, family: string) {
  return (input: WrittenInput): TopicQuestion => {
    const [topic] = input.sub.split(".");
    const sample = parseSamplePaper(input.paper);
    return {
      id: input.id,
      version: LEARNING_CONTENT_VERSION,
      subjectKey,
      syllabusVersion,
      topicId: `${family}.${topic}`,
      topic: { topicId: `${family}.${topic}`, subtopicId: `${family}.${input.sub}` },
      kind: input.kind,
      paper: { paper: sample.paper, name: paperName(sample.paper) },
      year: sample.year,
      session: sample.session,
      source: { kind: "synthetic", samplePaper: input.paper, number: input.number, inPdf: false },
      difficulty: { level: input.difficulty, basis: "synthetic" },
      calculator: input.calculator ?? false,
      ...(input.stimulusId ? { stimulusId: input.stimulusId } : {}),
      intro: input.intro ?? [],
      parts: input.parts,
      marking: "self",
      editorial: SYNTHETIC,
    };
  };
}
