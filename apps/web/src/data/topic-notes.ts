import type { Subject } from "./curriculum";
import { subjectKey } from "./learner";
import type { RevisionNote } from "./learning/model";
import { noteFor, topicsWithNotes } from "./learning/registry";
import { syllabusFor } from "./syllabus";
import { findTopic } from "./topic-resources";

/*
 * Written topic notes (the Phase 1B.4 samples). There is no standalone Revision Notes section
 * (owner brief, 14 Dec 2026): no level, subject or topic list of notes, and no page for a topic whose
 * note isn't written. A topic's note page exists only where its note is written, and other pages link
 * to it only then. Whether these topic notes stay is an open owner question (STATUS "Revision Notes
 * removal"). Server only: it reads the note content.
 */

/** The slugs of a subject's topics that have a written note, in topic order. */
export function notedTopicSlugs(subject: Subject): readonly string[] {
  const key = subjectKey(subject.boardSlug, subject.qualificationSlug, subject.slug);
  const ids = new Set(topicsWithNotes(key));
  if (ids.size === 0) return [];
  return syllabusFor(subject, key)
    .topics.filter((topic) => ids.has(topic.id))
    .map((topic) => topic.slug);
}

/** A topic's written note and its syllabus topic id, or null where none is written. */
export function topicNote(subject: Subject, topicSlug: string): { readonly note: RevisionNote; readonly topicId: string; readonly key: string } | null {
  const key = subjectKey(subject.boardSlug, subject.qualificationSlug, subject.slug);
  const topicId = findTopic(syllabusFor(subject, key), topicSlug)?.id ?? null;
  const note = topicId ? noteFor(key, topicId) : null;
  return note && topicId ? { note, topicId, key } : null;
}
