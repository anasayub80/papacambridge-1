import { getSubject } from "@/data/curriculum";
import { mcqPapersForSubject } from "@/data/mcq/catalog";
import { mcqPaperDetail, mcqPaperName } from "@/data/mcq/registry";
import { mcqTopicNames } from "@/data/mcq/topics";

/*
 * The MCQ Solver landing page's live demonstration: the solver's own question card and navigator on
 * the first questions of a prepared SYNTHETIC sample paper (data/mcq/registry.ts), in practice mode,
 * in memory only (never the attempt store, so no history, mistakes or progress). Worked out on the
 * server and handed to the client demo as plain data.
 */

/** The demo's subject: a prepared sample subject with figures and a calculator paper. */
const DEMO_SUBJECT = { board: "caie", qualification: "igcse", subject: "physics-0625" } as const;

/** How many questions the demo offers: enough to move between, few enough to finish. */
const DEMO_QUESTIONS = 5;

export interface McqDemoSetup {
  readonly paperId: string;
  readonly subjectKey: string;
  /** "IGCSE Physics 0625 · Paper 22 · Multiple choice" */
  readonly title: string;
  /** "May June 2025 · Variant 2 · Extended" */
  readonly detail: string;
  readonly topicNames: Readonly<Record<string, string>>;
  /** How many of the paper's questions the demo shows (those without shared material, in order). */
  readonly questions: number;
}

/** The newest prepared paper of the demo subject, or null if the sample registry no longer has one. */
export function mcqDemoSetup(): McqDemoSetup | null {
  const subject = getSubject(DEMO_SUBJECT.board, DEMO_SUBJECT.qualification, DEMO_SUBJECT.subject);
  const paper = subject ? mcqPapersForSubject(subject)[0] : undefined;
  if (!subject || !paper) return null;
  return {
    paperId: paper.id,
    subjectKey: paper.subjectKey,
    title: `${paper.qualificationName} ${paper.subjectName} ${paper.code} · ${mcqPaperName(paper)}`,
    detail: mcqPaperDetail(paper),
    topicNames: mcqTopicNames(subject),
    questions: DEMO_QUESTIONS,
  };
}
