import type { QuestionKind } from "@/data/learning/model";

/*
 * What the progress layer and the study planner need to know about the content that exists
 * (Phase 1B.9), as plain data built once on the server (`data/progress-catalog.ts`) and passed to
 * the page. It names topics, which study resources each topic really has, the subtopic of every
 * prepared multiple-choice question and a few facts about written questions, videos and mocks.
 * No question text, mark scheme, key, PDF or video is in it: progress is derived from the compact
 * attempt and result records, never by loading a question bank (brief §22).
 */

export interface CatalogSubtopic {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
}

export interface CatalogTopic {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  /** Position in the syllabus list, from 1. */
  readonly order: number;
  readonly subtopics: readonly CatalogSubtopic[];
}

export interface CatalogSyllabus {
  /** "sample/physics/v1" */
  readonly id: string;
  /** "Sample topic list" */
  readonly label: string;
  /** False for every prototype list: it is never an exam board's syllabus. */
  readonly official: boolean;
  readonly topics: readonly CatalogTopic[];
}

/** What one topic really has (only the existing, functional resources). */
export interface TopicContent {
  /** A written revision note: id, version, sections and reading minutes. */
  readonly note?: { readonly id: string; readonly version: string; readonly sections: number; readonly minutes: number };
  readonly deck?: { readonly id: string; readonly cards: number };
  /** Interactive written questions (Pro). */
  readonly written?: number;
  /** Prepared multiple-choice questions on the topic (free). */
  readonly mcq?: number;
  /** The topic's revision video (Pro): id and length in minutes. */
  readonly video?: { readonly id: string; readonly minutes: number };
}

export interface CatalogMock {
  readonly id: string;
  readonly slug: string;
  readonly version: string;
  readonly title: string;
  readonly minutes: number;
  readonly marks: number;
}

/** Bit flags for a subject's free resources. */
export const HAS_PAST_PAPERS = 1;
export const HAS_TOPICAL_PAPERS = 2;
export const HAS_MCQ = 4;
export const HAS_TESTS = 8;

export interface CatalogSubject {
  /** Syllabus id (a key of `ProgressCatalog.syllabuses`). */
  readonly s: string;
  /** HAS_* flags. */
  readonly f: number;
  /** Per topic id, only for subjects with interactive sample content. */
  readonly topics?: Readonly<Record<string, TopicContent>>;
  readonly mocks?: readonly CatalogMock[];
  /** Courses for the subject (lesson completion is resource completion, never mastery). */
  readonly courses?: readonly { readonly slug: string; readonly title: string; readonly lessons: number }[];
  /** The exam sessions the subject is sat in: label and month ("May/June", 6), from the sample paper plan. Never dates. */
  readonly x?: readonly (readonly [string, number])[];
}

export interface WrittenFact {
  readonly subtopicId: string;
  readonly kind: QuestionKind;
  readonly marks: number;
  /** The first words of the question, for the Mistakes Center. */
  readonly preview: string;
}

export interface VideoFact {
  readonly subjectKey: string;
  readonly topicId: string | null;
  readonly title: string;
  readonly minutes: number;
}

export interface ProgressCatalog {
  readonly syllabuses: Readonly<Record<string, CatalogSyllabus>>;
  readonly subjects: Readonly<Record<string, CatalogSubject>>;
  /**
   * Prepared multiple-choice papers: paper id → one character per question number (from 1) giving
   * the index of its subtopic in the subject's syllabus (`subtopicAt`). MCQ attempts store only
   * the topic of each question; this recovers the subtopic without loading the paper.
   */
  readonly mcq: Readonly<Record<string, string>>;
  /** Prepared multiple-choice paper id → its identifier ("0625/22/M/J/25"). */
  readonly papers: Readonly<Record<string, string>>;
  /** Written topic question id → its facts. */
  readonly written: Readonly<Record<string, WrittenFact>>;
  readonly videos: Readonly<Record<string, VideoFact>>;
}

/** Index characters: 0–9, a–z, A–Z (62 subtopics per syllabus at most). */
const INDEX_CHARS = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

export function encodeIndex(index: number): string {
  const char = INDEX_CHARS[index];
  if (char === undefined) throw new Error(`Subtopic index ${index} is out of range`);
  return char;
}

/** Every subtopic of a syllabus in order (the index the MCQ map refers to). */
export function flatSubtopics(syllabus: CatalogSyllabus): readonly (CatalogSubtopic & { readonly topicId: string })[] {
  return syllabus.topics.flatMap((topic) => topic.subtopics.map((sub) => ({ ...sub, topicId: topic.id })));
}

const flatCache = new WeakMap<CatalogSyllabus, readonly (CatalogSubtopic & { readonly topicId: string })[]>();

/** The subtopic of a prepared multiple-choice question ("…/2025-mj-22#4"), or null when unknown. */
export function mcqSubtopic(catalog: ProgressCatalog, subjectKey: string, questionId: string): string | null {
  const [paperId, raw] = questionId.split("#");
  const number = Number(raw);
  const codes = paperId ? catalog.mcq[paperId] : undefined;
  if (!codes || !Number.isInteger(number) || number < 1) return null;
  const char = codes[number - 1];
  const syllabus = catalog.syllabuses[catalog.subjects[subjectKey]?.s ?? ""];
  if (!char || !syllabus) return null;
  let flat = flatCache.get(syllabus);
  if (!flat) {
    flat = flatSubtopics(syllabus);
    flatCache.set(syllabus, flat);
  }
  return flat[INDEX_CHARS.indexOf(char)]?.id ?? null;
}

export function syllabusOf(catalog: ProgressCatalog, subjectKey: string): CatalogSyllabus | null {
  const subject = catalog.subjects[subjectKey];
  return subject ? (catalog.syllabuses[subject.s] ?? null) : null;
}

export function topicOf(catalog: ProgressCatalog, subjectKey: string, topicId: string | null): CatalogTopic | null {
  if (!topicId) return null;
  return syllabusOf(catalog, subjectKey)?.topics.find((topic) => topic.id === topicId) ?? null;
}

export function subtopicName(catalog: ProgressCatalog, subjectKey: string, topicId: string | null, subtopicId: string | null): string | null {
  if (!subtopicId) return null;
  return topicOf(catalog, subjectKey, topicId)?.subtopics.find((sub) => sub.id === subtopicId)?.name ?? null;
}

export function topicContent(catalog: ProgressCatalog, subjectKey: string, topicId: string): TopicContent {
  return catalog.subjects[subjectKey]?.topics?.[topicId] ?? {};
}

export function hasFlag(catalog: ProgressCatalog, subjectKey: string, flag: number): boolean {
  return ((catalog.subjects[subjectKey]?.f ?? 0) & flag) !== 0;
}
