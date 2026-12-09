import type { Subject } from "../curriculum";
import { subjectKey } from "../learner";
import { syllabusFor } from "../syllabus";
import { mcqPapersForSubject, mcqSubjects } from "./catalog";
import type { McqDirectory } from "./model";
import { loadPaperContent } from "./loaders";

/*
 * Topic data for MCQ pages (server, Phase 1B.3). Questions are tagged with the stable syllabus ids
 * (`physics.motion`, `physics.motion.speed-and-velocity`), so topical sets, results and mistakes
 * all name topics from the same tree as the learner's topic workspace.
 */

export interface McqTopicRow {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly order: number;
  /** Prepared questions on this topic across the subject's supported papers (pairs excluded). */
  readonly questions: number;
  readonly subtopics: readonly { id: string; slug: string; name: string; questions: number }[];
}

export async function mcqTopicRows(subject: Subject): Promise<readonly McqTopicRow[]> {
  const key = subjectKey(subject.boardSlug, subject.qualificationSlug, subject.slug);
  const version = syllabusFor(subject, key);
  const papers = mcqPapersForSubject(subject);
  const counts = new Map<string, number>();
  for (const meta of papers) {
    const content = await loadPaperContent(meta.id);
    for (const question of content.questions) {
      if (question.stimulusId) continue;
      counts.set(question.topic.topicId, (counts.get(question.topic.topicId) ?? 0) + 1);
      counts.set(question.topic.subtopicId, (counts.get(question.topic.subtopicId) ?? 0) + 1);
    }
  }
  return version.topics.map((topic) => ({
    id: topic.id,
    slug: topic.slug,
    name: topic.name,
    order: topic.order,
    questions: counts.get(topic.id) ?? 0,
    subtopics: topic.subtopics.map((sub) => ({ id: sub.id, slug: sub.slug, name: sub.name, questions: counts.get(sub.id) ?? 0 })),
  }));
}

/** topicId or subtopicId → name, for results, review and mistakes (plain data for the client). */
export function mcqTopicNames(subject: Subject): Record<string, string> {
  const version = syllabusFor(subject, subjectKey(subject.boardSlug, subject.qualificationSlug, subject.slug));
  const names: Record<string, string> = {};
  for (const topic of version.topics) {
    names[topic.id] = topic.name;
    for (const sub of topic.subtopics) names[sub.id] = sub.name;
  }
  return names;
}

/** Subjects, paper identifiers and topic names for the cross-subject MCQ pages. */
export function mcqDirectory(): McqDirectory {
  const subjects = mcqSubjects();
  return {
    subjects: subjects.map(({ subject, key, boardCode, qualificationName }) => ({
      key,
      label: `${subject.name} ${subject.code ?? ""}`.trim(),
      context: `${boardCode} ${qualificationName}`,
      board: subject.boardSlug,
      qualification: subject.qualificationSlug,
      subject: subject.slug,
    })),
    papers: Object.fromEntries(subjects.flatMap(({ subject }) => mcqPapersForSubject(subject).map((paper) => [paper.id, paper.identifier]))),
    topicNames: Object.assign({}, ...subjects.map(({ subject }) => mcqTopicNames(subject))),
  };
}
