import { getSubject } from "@/data/curriculum";
import { syllabusFor } from "@/data/syllabus";
import type { CatalogSyllabus, ProgressCatalog } from "@/lib/progress/catalog";
import type { EvidenceOrigin, MarkingSource } from "@/lib/progress/evidence";

/*
 * The Track Your Progress landing page's live demonstration: My progress's own views (Overview,
 * Strengths and weaknesses, Mistakes) on the results of an INVENTED sample student, written here.
 * Every answer, mark and date below is synthetic: no real student, no account, no record store.
 * The topics are the subjects' synthetic sample topic lists (`data/syllabus.ts`, what the learner
 * area uses), never a board's syllabus. The answers are given in days before "now", so the client
 * dates them when the visitor opens the demo; nothing here is fixture-gated, nothing is stored.
 *
 * The demo's catalog lists no study resources (no notes, decks, videos, papers or written question
 * facts), so the views offer no links out of the demo: the sample student exists only on this page.
 */

/** A mark, or what happened instead: waiting for the student's marking, left blank, or shown with Flash Reveal. */
export type ProgressDemoMark = number | "pending" | "unanswered" | "revealed";

/** One answer: its topic and subtopic (indexes in the sample topic list), the question's id, its mark and the marks available. */
export type ProgressDemoAnswer = readonly [topic: number, subtopic: number, questionId: string, mark: ProgressDemoMark, max: number];

/** One submitted attempt of the sample student. */
export interface ProgressDemoSitting {
  readonly id: string;
  readonly subjectKey: string;
  readonly origin: EvidenceOrigin;
  /** How its answers are marked: the answer key (multiple choice) or the student against the mark scheme. */
  readonly source: MarkingSource;
  readonly title: string;
  /** Days before the demo is opened. */
  readonly daysAgo: number;
  readonly paper: boolean;
  readonly answers: readonly ProgressDemoAnswer[];
}

/** A finished resource: a note read, a flashcard round or a watched video. */
export interface ProgressDemoActivity {
  readonly kind: "note" | "flashcards" | "video";
  readonly subjectKey: string;
  readonly topic: number;
  readonly daysAgo: number;
  /** Flashcards only: the student's own "Know it" and "Still learning" ratings. */
  readonly know?: number;
  readonly learning?: number;
}

export interface ProgressDemoSetup {
  /** "Sample student · My progress" */
  readonly title: string;
  /** "CAIE IGCSE Physics 0625 and Biology 0610 · Sample topic lists" */
  readonly detail: string;
  /** The sample student's subjects, in the order the filters list them. */
  readonly subjects: readonly string[];
  /** The sample topic lists only: no resources, papers or written questions. */
  readonly catalog: ProgressCatalog;
  readonly sittings: readonly ProgressDemoSitting[];
  readonly activity: readonly ProgressDemoActivity[];
}

const SUBJECTS = [
  { board: "caie", qualification: "igcse", subject: "physics-0625" },
  { board: "caie", qualification: "igcse", subject: "biology-0610" },
] as const;

/*
 * The sample student's practice, oldest first, one line per attempt. Answers are written
 * `topic.subtopic=mark` (out of 1), `topic.subtopic=mark/max`, `=p/max` (waiting for marking),
 * `=u` (left unanswered) or `=r` (Flash Reveal); `@attempt.question=mark` answers an earlier
 * attempt's question again (its number in that attempt, from 1).
 *
 * Physics, by design: Motion and Nuclear physics stronger; Forces developing and improving;
 * Energy and Waves developing; Thermal physics and Electricity needing practice (Thermal improving
 * through retries); Magnetism and Space physics without enough practice yet. Mistakes in every
 * state, one unanswered question, and two written answers still waiting for marking.
 */
type Plan = readonly [origin: EvidenceOrigin, daysAgo: number, title: string, answers: string];

const PHYSICS: readonly Plan[] = [
  ["mcq-practice", 53, "Sample multiple-choice paper 1", "0.0=1 0.1=1 0.2=1 1.0=0 1.1=0 1.2=1 2.0=1 2.1=0 3.0=0 3.1=0 4.0=1 4.2=0"],
  ["paper", 46, "Sample theory paper 1", "2.2=2/4 3.1=1/5 5.1=2/4 4.1=3/4"],
  ["mcq-exam", 39, "Sample multiple-choice paper 2", "0.0=1 0.2=1 1.0=0 1.2=1 1.1=0 5.0=0 5.2=1 5.1=0 7.0=1 7.1=1 3.2=1 4.3=u"],
  ["paper", 31, "Sample theory paper 2", "1.1=1/4 0.1=4/4 5.2=1/3 7.2=3/3"],
  ["mcq-practice", 25, "Sample multiple-choice paper 3", "2.0=1 2.1=1 2.2=0 4.0=1 4.1=0 4.3=1 3.0=0 3.2=r 6.0=1 6.1=0 8.0=1"],
  ["custom", 18, "Custom test · Forces and Energy", "1.0=1 1.1=1 1.2=1 1.0=0 2.1=1 2.2=0"],
  ["paper", 12, "Sample theory paper 3", "3.1=2/5 2.0=2/4 4.2=2/4 5.0=1/4"],
  ["mcq-exam", 8, "Sample multiple-choice paper 4", "0.0=1 0.2=0 1.0=1 1.1=1 5.1=0 5.2=0 7.1=1 4.1=1 2.1=1 3.0=1"],
  ["retry", 4, "Retry · questions to work on", "@0.4=1 @0.9=1 @2.6=0"],
  ["paper", 2, "Sample theory paper 4", "5.1=3/4 3.2=2/4 4.0=p/4 6.2=p/3 0.2=3/3"],
  ["retry", 1, "Retry · questions to work on", "@0.4=1 @0.9=1 @2.6=1"],
];

/* Biology, with less practice: Cells and Respiration stronger, Enzymes stronger and improving, two topics needing practice, three without enough practice yet. */
const BIOLOGY: readonly Plan[] = [
  ["mcq-practice", 44, "Sample multiple-choice paper 1", "0.0=1 0.1=1 0.2=0 1.0=1 1.1=0 2.0=0 2.1=0 2.3=1 3.0=0 3.1=0 4.0=1"],
  ["mcq-exam", 27, "Sample multiple-choice paper 2", "0.0=1 0.2=1 3.0=0 3.1=1 6.0=1 6.1=1 6.2=1 7.0=0 7.1=0 7.2=1 4.1=1 4.2=0 5.1=1"],
  ["paper", 20, "Sample theory paper 1", "1.1=2/4 2.2=1/4 4.0=3/5 6.0=4/4"],
  ["mcq-practice", 10, "Sample multiple-choice paper 3", "3.0=1 3.1=1 3.0=1 0.1=1 7.1=0 8.2=1 8.3=0 9.0=1 1.2=1"],
  ["paper", 6, "Sample theory paper 2", "3.1=4/4 7.2=1/4 5.2=p/4"],
  ["retry", 3, "Retry · questions to work on", "@0.9=1 @0.6=0"],
];

const ACTIVITY: readonly (readonly [kind: ProgressDemoActivity["kind"], subject: number, topic: number, daysAgo: number, know?: number, learning?: number])[] = [
  ["note", 0, 3, 14],
  ["flashcards", 0, 5, 7, 8, 4],
  ["video", 0, 1, 20],
  ["note", 1, 3, 12],
  ["flashcards", 1, 0, 15, 10, 2],
];

const ORIGIN_SOURCE: Readonly<Record<EvidenceOrigin, MarkingSource>> = {
  "mcq-practice": "mcq-key",
  "mcq-exam": "mcq-key",
  custom: "mcq-key",
  retry: "mcq-key",
  topical: "mcq-key",
  mock: "self",
  paper: "self",
};

const ANSWER = /^(?:(\d+)\.(\d+)|@(\d+)\.(\d+))=(?:(\d+|p)(?:\/(\d+))?|(u|r))$/;

/** One subject's attempts from its plan, with question ids in the forms My progress labels ("Question 7"). */
function sittingsFor(subjectKey: string, slug: string, syllabus: CatalogSyllabus, plans: readonly Plan[]): ProgressDemoSitting[] {
  const out: ProgressDemoSitting[] = [];
  plans.forEach(([origin, daysAgo, title, text], index) => {
    const source = ORIGIN_SOURCE[origin];
    // Multiple-choice questions read "Question 7 · Multiple choice"; written ones "Question 3 · Past paper answered online".
    const base = source === "self" ? `paper:demo-${slug}-${index + 1}` : `demo-${slug}-${index + 1}`;
    const answers = text.split(" ").map((token, position): ProgressDemoAnswer => {
      const match = ANSWER.exec(token);
      if (!match) throw new Error(`Bad sample answer "${token}"`);
      const [, topic, subtopic, again, number, mark, max, state] = match;
      const marks: ProgressDemoMark = state === "u" ? "unanswered" : state === "r" ? "revealed" : mark === "p" ? "pending" : Number(mark);
      if (again !== undefined) {
        const earlier = out[Number(again)]!.answers[Number(number) - 1]!;
        return [earlier[0], earlier[1], earlier[2], marks, earlier[4]];
      }
      const t = Number(topic);
      const u = Number(subtopic);
      if (!syllabus.topics[t]?.subtopics[u]) throw new Error(`No sample topic ${t}.${u} for ${subjectKey}`);
      return [t, u, `${base}#${position + 1}`, marks, max ? Number(max) : 1];
    });
    out.push({ id: `demo-${slug}-${index + 1}`, subjectKey, origin, source, title, daysAgo, paper: origin !== "custom" && origin !== "retry", answers });
  });
  return out;
}

/** The sample student and their results, or null if a sample subject or its topic list is missing from this build. */
export function progressDemoSetup(): ProgressDemoSetup | null {
  const syllabuses: Record<string, CatalogSyllabus> = {};
  const catalogSubjects: Record<string, { s: string; f: number }> = {};
  const keys: string[] = [];
  const names: string[] = [];
  for (const { board, qualification, subject: slug } of SUBJECTS) {
    const subject = getSubject(board, qualification, slug);
    if (!subject) return null;
    const version = syllabusFor(subject);
    const key = `${board}/${qualification}/${slug}`;
    syllabuses[version.id] = {
      id: version.id,
      label: version.label,
      official: version.official,
      topics: version.topics.map((topic) => ({
        id: topic.id,
        slug: topic.slug,
        name: topic.name,
        order: topic.order,
        subtopics: topic.subtopics.map((sub) => ({ id: sub.id, slug: sub.slug, name: sub.name })),
      })),
    };
    // No resource flags: the demo offers no papers, tests or notes to open.
    catalogSubjects[key] = { s: version.id, f: 0 };
    keys.push(key);
    names.push(subject.code ? `${subject.name} ${subject.code}` : subject.name);
  }
  const catalog: ProgressCatalog = { syllabuses, subjects: catalogSubjects, mcq: {}, papers: {}, written: {}, videos: {} };
  const syllabusOf = (key: string) => syllabuses[catalogSubjects[key]!.s]!;
  try {
    const sittings = [
      ...sittingsFor(keys[0]!, "physics", syllabusOf(keys[0]!), PHYSICS),
      ...sittingsFor(keys[1]!, "biology", syllabusOf(keys[1]!), BIOLOGY),
    ];
    const activity = ACTIVITY.map(([kind, subject, topic, daysAgo, know, learning]): ProgressDemoActivity => ({
      kind,
      subjectKey: keys[subject]!,
      topic,
      daysAgo,
      ...(know === undefined ? {} : { know, learning }),
    }));
    return {
      title: "Sample student · My progress",
      detail: `CAIE IGCSE ${names.join(" and ")} · Sample topic lists`,
      subjects: keys,
      catalog,
      sittings,
      activity,
    };
  } catch {
    // A sample topic list changed shape: no demo rather than a wrong one.
    return null;
  }
}
