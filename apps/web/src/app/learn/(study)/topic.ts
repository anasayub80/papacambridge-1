import { isBoardSlug } from "@/data/boards";
import { getQualification, getSubject } from "@/data/curriculum";
import { resolveSubject, SAMPLE_STUDENT_SUBJECTS, subjectKey } from "@/data/learner";
import { LEARNING_SUBJECT_KEYS, topicLearningSummary } from "@/data/learning/registry";
import { syllabusFor } from "@/data/syllabus";
import { findTopic } from "@/data/topic-resources";

/** Resolves a study route's subject and topic (Phase 1B.4), or null for an unknown one (404). */
export function resolveStudyTopic(board: string, qualification: string, slug: string, topicSlug: string) {
  if (!isBoardSlug(board)) return null;
  const qual = getQualification(board, qualification);
  const subject = getSubject(board, qualification, slug);
  if (!qual || !subject) return null;
  const key = subjectKey(board, qualification, subject.slug);
  const syllabus = syllabusFor(subject, key);
  const topic = findTopic(syllabus, topicSlug);
  return topic ? { board, qualification: qual, subject, key, syllabus, topic } : null;
}

/**
 * Prerendered: the sample student's topics that have this kind of content (written questions for
 * practice, a deck for flashcards); any other topic renders on demand and says it has none.
 */
export function studyParams(kind: "practice" | "flashcards") {
  return SAMPLE_STUDENT_SUBJECTS.filter((key) => LEARNING_SUBJECT_KEYS.includes(key)).flatMap((key) => {
    const found = resolveSubject(key);
    if (!found) return [];
    const has = (topicId: string) => {
      const summary = topicLearningSummary(key, topicId);
      return kind === "practice" ? summary.written > 0 : summary.deck !== null;
    };
    return syllabusFor(found.subject, key).topics.filter((topic) => has(topic.id)).map((topic) => ({
      board: found.board,
      qualification: found.qualification.slug,
      subject: found.subject.slug,
      topic: topic.slug,
    }));
  });
}
