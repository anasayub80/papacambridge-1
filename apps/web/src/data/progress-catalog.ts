import { mockSlug } from "@/data/assessment/model";
import { MOCK_SUBJECT_KEYS, mockCatalog } from "@/data/assessment/mocks";
import { BOARD_SLUGS } from "@/data/boards";
import { courseLessons, getCourses } from "@/data/courses";
import { getQualifications, getSubjects, type Subject } from "@/data/curriculum";
import { subjectKey } from "@/data/learner";
import type { ContentBlock } from "@/data/learning/model";
import { deckFor, LEARNING_SUBJECT_KEYS, noteFor, writtenQuestionsFor } from "@/data/learning/registry";
import { summariseQuestion } from "@/data/learning/summary";
import { blocksText } from "@/data/learning/text";
import { mcqPapersForSubject } from "@/data/mcq/catalog";
import { loadPaperContent } from "@/data/mcq/loaders";
import { hasMcqContent, MCQ_SUBJECTS } from "@/data/mcq/registry";
import { examSessionLabels, hasPastPapers } from "@/data/past-papers";
import { syllabusFor, type SyllabusVersion } from "@/data/syllabus";
import { hasTopicalPapers } from "@/data/topics";
import { VIDEO_SUBJECT_KEYS, VIDEOS, videoForTopic } from "@/data/video/catalog";
import {
  encodeIndex,
  HAS_MCQ,
  HAS_PAST_PAPERS,
  HAS_TESTS,
  HAS_TOPICAL_PAPERS,
  type CatalogSubject,
  type CatalogSyllabus,
  type ProgressCatalog,
  type TopicContent,
  type VideoFact,
  type WrittenFact,
} from "@/lib/progress/catalog";

/*
 * The progress catalog (Phase 1B.9), built on the server (build or request) from the existing
 * fixtures and passed to My Progress, the subject progress page, the study planner and Home as
 * plain data. Every subject gets its sample topic list and its free-resource flags; the subjects
 * with interactive sample content (Physics 0625 and Biology 0610) also get, per topic, the note,
 * deck, written questions, multiple-choice questions and video that really exist, and their mocks.
 * Nothing is invented: a topic without a resource simply doesn't list it.
 */

function toSyllabus(version: SyllabusVersion): CatalogSyllabus {
  return {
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
}

const CONTENT_KEYS = new Set([...LEARNING_SUBJECT_KEYS, ...MCQ_SUBJECTS.map((rule) => rule.subjectKey), ...MOCK_SUBJECT_KEYS, ...VIDEO_SUBJECT_KEYS]);

async function contentFor(subject: Subject, key: string, version: SyllabusVersion, mcqIndex: Record<string, string>, paperTitles: Record<string, string>) {
  const topics: Record<string, TopicContent> = {};
  const add = (topicId: string, patch: TopicContent) => (topics[topicId] = { ...topics[topicId], ...patch });

  for (const topic of version.topics) {
    const note = noteFor(key, topic.id);
    if (note) add(topic.id, { note: { id: note.id, version: note.version, sections: note.sections.length, minutes: note.sections.reduce((sum, s) => sum + s.minutes, 0) } });
    const deck = deckFor(key, topic.id);
    if (deck) add(topic.id, { deck: { id: deck.id, cards: deck.cards.length } });
    const video = videoForTopic(key, topic.id);
    if (video) add(topic.id, { video: { id: video.id, minutes: Math.max(1, Math.round(video.durationSec / 60)) } });
  }
  for (const question of writtenQuestionsFor(key).questions) add(question.topicId, { written: (topics[question.topicId]?.written ?? 0) + 1 });

  // Multiple choice: the subtopic of every prepared question, and distinct wordings per topic
  // (papers share templates; topical sets and the test builder offer one of each wording).
  const flat = version.topics.flatMap((topic) => topic.subtopics.map((sub) => sub.id));
  const position = new Map(flat.map((id, index) => [id, index] as const));
  const seen = new Set<string>();
  const papers = [...mcqPapersForSubject(subject)].sort((a, b) => b.year - a.year || b.paperSlug.localeCompare(a.paperSlug));
  for (const meta of papers) {
    const content = await loadPaperContent(meta.id);
    const codes: string[] = [];
    for (const question of [...content.questions].sort((a, b) => a.number - b.number)) {
      const index = position.get(question.topic.subtopicId);
      codes[question.number - 1] = index === undefined ? "-" : encodeIndex(index);
      if (question.stimulusId) continue;
      const wording = blocksText(question.stem as readonly ContentBlock[]);
      if (seen.has(wording)) continue;
      seen.add(wording);
      add(question.topic.topicId, { mcq: (topics[question.topic.topicId]?.mcq ?? 0) + 1 });
    }
    mcqIndex[meta.id] = Array.from(codes, (code) => code ?? "-").join("");
    paperTitles[meta.id] = meta.identifier;
  }

  const mocks = (await mockCatalog(key)).map((mock) => ({
    id: mock.id,
    slug: mockSlug(mock.id) ?? "",
    version: mock.version,
    title: mock.title,
    minutes: mock.minutes ?? 0,
    marks: mock.totalMarks,
  }));
  return { topics, mocks };
}

let cached: Promise<ProgressCatalog> | null = null;

export function buildProgressCatalog(): Promise<ProgressCatalog> {
  cached ??= build();
  return cached;
}

async function build(): Promise<ProgressCatalog> {
  const syllabuses: Record<string, CatalogSyllabus> = {};
  const subjects: Record<string, CatalogSubject> = {};
  const courses = new Map<string, { slug: string; title: string; lessons: number }[]>();
  for (const course of getCourses()) {
    const key = subjectKey(course.board.slug, course.qualification.slug, course.subject.slug);
    courses.set(key, [...(courses.get(key) ?? []), { slug: course.slug, title: course.title, lessons: courseLessons(course).length }]);
  }
  const mcq: Record<string, string> = {};
  const papers: Record<string, string> = {};
  const written: Record<string, WrittenFact> = {};

  for (const board of BOARD_SLUGS) {
    for (const qualification of getQualifications(board)) {
      for (const subject of getSubjects(board, qualification.slug)) {
        const key = subjectKey(board, qualification.slug, subject.slug);
        const version = syllabusFor(subject, key);
        syllabuses[version.id] ??= toSyllabus(version);
        const hasMcq = hasMcqContent(key);
        const flags =
          (hasPastPapers(subject) ? HAS_PAST_PAPERS : 0) |
          (hasTopicalPapers(subject) ? HAS_TOPICAL_PAPERS : 0) |
          (hasMcq ? HAS_MCQ : 0) |
          (hasMcq || writtenQuestionsFor(key).questions.length ? HAS_TESTS : 0);
        const subjectCourses = courses.get(key);
        const sessions = examSessionLabels(subject);
        const withCourses = { ...(subjectCourses?.length ? { courses: subjectCourses } : {}), ...(sessions.length ? { x: sessions } : {}) };
        if (!CONTENT_KEYS.has(key)) {
          subjects[key] = { s: version.id, f: flags, ...withCourses };
          continue;
        }
        const content = await contentFor(subject, key, version, mcq, papers);
        subjects[key] = { s: version.id, f: flags, topics: content.topics, ...(content.mocks.length ? { mocks: content.mocks } : {}), ...withCourses };
        const set = writtenQuestionsFor(key);
        for (const question of set.questions) {
          const summary = summariseQuestion(question, set.stimuli);
          written[question.id] = { subtopicId: summary.subtopicId, kind: summary.kind, marks: summary.marks, preview: summary.preview };
        }
      }
    }
  }

  const videos: Record<string, VideoFact> = {};
  for (const video of VIDEOS) {
    videos[video.id] = { subjectKey: video.subjectKey, topicId: video.topic?.topicId ?? null, title: video.title, minutes: Math.max(1, Math.round(video.durationSec / 60)) };
  }
  return { syllabuses, subjects, mcq, papers, written, videos };
}
