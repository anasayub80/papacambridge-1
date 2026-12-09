import { routes } from "@/lib/routes";
import type { BoardSlug } from "./boards";
import { coursesForSubject } from "./course-list";
import type { Subject } from "./curriculum";
import { getPastPapers } from "./past-papers";
import type { SubjectResources } from "./topic-resources";
import { getTopics, hasRevisionNotes, hasTopicalPapers, topicFamily, topicSlug, type TopicFamily } from "./topics";

/*
 * The shared syllabus-topic architecture (Phase 1B.2). One topic tree per subject, with stable
 * topic and subtopic ids, connects every study resource: notes, topic videos, topical questions,
 * mark schemes and worked answers, flashcards, crash-course lessons, MCQ topical practice,
 * progress and the AI study tools' context. Each resource refers to a topic by id; none keeps its
 * own copy of the tree, so a student moving between them keeps their place.
 *
 * EVERY TREE HERE IS A SYNTHETIC SAMPLE (`data/topics.ts`): broad school topics per subject family,
 * not any board's syllabus, and never shown as official. Board-specific versions (one subject, one
 * board, from an exam session) plug into BOARD_VERSIONS without changing the model; none exists
 * until real syllabus content is inventoried and approved.
 *
 * Server side: this module reads the curriculum, paper and course fixtures. Pages pass the version
 * and `subjectResources` to client components, which use the pure helpers in `topic-resources.ts`.
 */

/** "maths.algebra": the family and the topic's slug. Stable: progress and resources refer to it. */
export type TopicId = string;
/** "maths.algebra.equations". */
export type SubtopicId = string;

export interface SyllabusSubtopic {
  readonly id: SubtopicId;
  readonly slug: string;
  readonly name: string;
  readonly topicId: TopicId;
}

export interface SyllabusTopic {
  readonly id: TopicId;
  /** The slug every route uses (`/revision-notes/algebra`, `/topics/algebra`). */
  readonly slug: string;
  readonly name: string;
  /** Position in the list, from 1. */
  readonly order: number;
  readonly subtopics: readonly SyllabusSubtopic[];
}

export interface SyllabusVersion {
  /** "sample/maths/v1", or a board version's own id. */
  readonly id: string;
  /** What the page calls it: "Sample topic list". */
  readonly label: string;
  /** "sample": synthetic, shared by every subject of a family. "board": an approved board version. */
  readonly source: "sample" | "board";
  /** True only for an approved board version. Every version in the prototype is false. */
  readonly official: boolean;
  /** The board a version belongs to (null for the shared samples). */
  readonly board: BoardSlug | null;
  /** The first exam session a board version applies to, e.g. "2027-06" (null for samples). */
  readonly validFrom: string | null;
  readonly topics: readonly SyllabusTopic[];
}

const SAMPLE_CACHE = new Map<TopicFamily, SyllabusVersion>();

/** The shared sample tree for a subject's family, with ids derived from the family and slugs. */
function sampleVersion(subject: Subject): SyllabusVersion {
  const family = topicFamily(subject);
  const cached = SAMPLE_CACHE.get(family);
  if (cached) return cached;
  const version: SyllabusVersion = {
    id: `sample/${family}/v1`,
    label: "Sample topic list",
    source: "sample",
    official: false,
    board: null,
    validFrom: null,
    topics: getTopics(subject).map((topic, index) => {
      const id = `${family}.${topic.slug}`;
      return {
        id,
        slug: topic.slug,
        name: topic.name,
        order: index + 1,
        subtopics: topic.subtopics.map((name) => ({ id: `${id}.${topicSlug(name)}`, slug: topicSlug(name), name, topicId: id })),
      };
    }),
  };
  SAMPLE_CACHE.set(family, version);
  return version;
}

/**
 * Board-specific versions by subject key ("caie/igcse/mathematics-0580"), newest last. Empty on
 * purpose: no real syllabus content is approved. A future version keeps the same ids for topics
 * that carry over, so progress and saved places survive a syllabus change.
 */
const BOARD_VERSIONS: ReadonlyMap<string, readonly SyllabusVersion[]> = new Map();

/** The version a subject uses for an exam session: the newest board version that applies, else the sample. */
export function syllabusFor(subject: Subject, subjectKey?: string, session?: string): SyllabusVersion {
  const versions = subjectKey ? BOARD_VERSIONS.get(subjectKey) : undefined;
  const applicable = versions?.filter((version) => !session || !version.validFrom || version.validFrom <= session);
  return applicable?.[applicable.length - 1] ?? sampleVersion(subject);
}

/* ---------- What a subject has today (server) ---------- */

export function subjectResources(board: BoardSlug, qualification: string, subject: Subject): SubjectResources {
  const crash = coursesForSubject(subject).find((course) => course.category === "crash-courses");
  const collection = getPastPapers(subject);
  return {
    board,
    qualification,
    subject: subject.slug,
    notes: hasRevisionNotes(subject),
    topicalPapers: hasTopicalPapers(subject),
    mcq: collection?.papers.some((paper) => /multiple choice/i.test(paper.title ?? "")) ?? false,
    crashCourse: crash ? { href: routes.course(crash.slug), title: crash.title } : null,
  };
}
