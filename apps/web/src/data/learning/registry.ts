import type { Subject } from "../curriculum";
import { subjectKey as keyOf } from "../learner";
import { mcqPapersForSubject } from "../mcq/catalog";
import { loadQuestionSet, topicQuestionIds } from "../mcq/loaders";
import { BIOLOGY_DECKS } from "./biology/cards";
import { BIOLOGY_NOTES } from "./biology/notes";
import { BIOLOGY_QUESTIONS, BIOLOGY_STIMULI } from "./biology/questions";
import { demoFlashcardDecks } from "./demo";
import { fromMcq } from "./from-mcq";
import {
  type ContentBlock,
  type FlashcardDeck,
  type QuestionStimulus,
  type RevisionNote,
  type TopicQuestion,
} from "./model";
import { PHYSICS_DECKS } from "./physics/cards";
import { PHYSICS_NOTES } from "./physics/notes";
import { PHYSICS_QUESTIONS, PHYSICS_STIMULI } from "./physics/questions";
import { blocksText } from "./text";

/*
 * Server-side lookup of topic learning content (Phase 1B.4). Pages resolve a subject and topic,
 * then pass plain data (a note, a deck, a question list) to client components: the fixtures
 * themselves are never imported by a client module, and mark schemes load separately (schemes.ts)
 * only when a student reviews an answer.
 *
 * Content exists for two sample subjects only (CAIE IGCSE Physics 0625 and Biology 0610, two topics
 * each). Since 17 Dec 2026 the demo decks (`./demo`) add flashcards for the owner brief's twelve CAIE
 * subjects, outside a default production build only. Every other subject and topic gets an honest
 * empty state, never invented content.
 */

interface SubjectContent {
  readonly notes: readonly RevisionNote[];
  readonly decks: readonly FlashcardDeck[];
  readonly questions: readonly TopicQuestion[];
  readonly stimuli: readonly QuestionStimulus[];
}

const CONTENT: Readonly<Record<string, SubjectContent>> = {
  "caie/igcse/physics-0625": { notes: PHYSICS_NOTES, decks: PHYSICS_DECKS, questions: PHYSICS_QUESTIONS, stimuli: PHYSICS_STIMULI },
  "caie/igcse/biology-0610": { notes: BIOLOGY_NOTES, decks: BIOLOGY_DECKS, questions: BIOLOGY_QUESTIONS, stimuli: BIOLOGY_STIMULI },
};

/**
 * The demo decks (17 Dec 2026), by subject: an empty record in a default production build, where
 * only the 1B.4 samples above remain. Kept beside them, never merged into their files.
 */
const DEMO_DECKS: Readonly<Record<string, readonly FlashcardDeck[]>> = demoFlashcardDecks();

/** Subjects with any topic learning content. */
export const LEARNING_SUBJECT_KEYS: readonly string[] = [...new Set([...Object.keys(CONTENT), ...Object.keys(DEMO_DECKS)])];

/** Every deck of a subject: the 1B.4 samples, then the demo decks. */
function decksOf(subjectKey: string): readonly FlashcardDeck[] {
  return [...(CONTENT[subjectKey]?.decks ?? []), ...(DEMO_DECKS[subjectKey] ?? [])];
}

/** Subjects with at least one flashcard deck. */
export function flashcardSubjects(): readonly string[] {
  return LEARNING_SUBJECT_KEYS.filter((key) => decksOf(key).length > 0);
}

/** A subject's decks in its topic order (topics without a deck are left out). */
export function decksForSubject(subjectKey: string, topicOrder: readonly string[]): readonly FlashcardDeck[] {
  const rank = (topicId: string) => (topicOrder.includes(topicId) ? topicOrder.indexOf(topicId) : topicOrder.length);
  return [...decksOf(subjectKey)].sort((a, b) => rank(a.topicId) - rank(b.topicId));
}

export function noteFor(subjectKey: string, topicId: string): RevisionNote | null {
  return CONTENT[subjectKey]?.notes.find((note) => note.topicId === topicId) ?? null;
}

export function deckFor(subjectKey: string, topicId: string): FlashcardDeck | null {
  return decksOf(subjectKey).find((deck) => deck.topicId === topicId) ?? null;
}

/** A written question by its stable id ("tq:physics.motion:03"), for reference checks. */
export function writtenQuestionFor(subjectKey: string, questionId: string): TopicQuestion | null {
  return CONTENT[subjectKey]?.questions.find((question) => question.id === questionId) ?? null;
}

/** Every written question of a subject with its shared material (mock exams and custom tests, 1B.8). */
export function writtenQuestionsFor(subjectKey: string): TopicQuestionSet {
  const content = CONTENT[subjectKey];
  return { questions: content?.questions ?? [], stimuli: content?.stimuli ?? [] };
}

/** Topic ids of a subject with a written note (for indexes and links). */
export function topicsWithNotes(subjectKey: string): readonly string[] {
  return CONTENT[subjectKey]?.notes.map((note) => note.topicId) ?? [];
}

/** What a subject's topic has, without the content: for workspaces, indexes and links. */
export interface TopicLearningSummary {
  readonly note: { readonly id: string; readonly sections: number; readonly minutes: number } | null;
  readonly deck: { readonly id: string; readonly cards: number; readonly bySubtopic: Readonly<Record<string, number>> } | null;
  /** Written questions (self-marked); multiple-choice questions are counted separately. */
  readonly written: number;
}

export function topicLearningSummary(subjectKey: string, topicId: string): TopicLearningSummary {
  const note = noteFor(subjectKey, topicId);
  const deck = deckFor(subjectKey, topicId);
  const bySubtopic: Record<string, number> = {};
  deck?.cards.forEach((card) => (bySubtopic[card.subtopicId] = (bySubtopic[card.subtopicId] ?? 0) + 1));
  return {
    note: note ? { id: note.id, sections: note.sections.length, minutes: note.sections.reduce((sum, s) => sum + s.minutes, 0) } : null,
    deck: deck ? { id: deck.id, cards: deck.cards.length, bySubtopic } : null,
    written: CONTENT[subjectKey]?.questions.filter((q) => q.topicId === topicId).length ?? 0,
  };
}

/* ---------- Topical question sets ---------- */

export interface TopicQuestionSet {
  readonly questions: readonly TopicQuestion[];
  readonly stimuli: readonly QuestionStimulus[];
}

/** How many multiple-choice questions from the 1B.3 bank a topic set includes. */
export const MCQ_PER_TOPIC = 6;

/**
 * A topic's questions: the written sample questions (self-marked against a mark scheme), then up to
 * MCQ_PER_TOPIC multiple-choice questions from the 1B.3 bank (marked by their key), newest paper
 * first. Runs on the server (build or request); the result is plain data.
 */
export async function topicQuestionSet(subject: Subject, syllabusVersion: string, topicId: string): Promise<TopicQuestionSet> {
  const key = keyOf(subject.boardSlug, subject.qualificationSlug, subject.slug);
  const content = CONTENT[key];
  const written = content?.questions.filter((q) => q.topicId === topicId) ?? [];
  // Interactive sets exist only for the sample topics with written questions; elsewhere the topic
  // keeps its free multiple-choice practice and says it has no interactive questions yet.
  if (!written.length) return { questions: [], stimuli: [] };
  const stimulusIds = new Set(written.map((q) => q.stimulusId).filter(Boolean));
  const stimuli = content?.stimuli.filter((s) => stimulusIds.has(s.id)) ?? [];

  const papers = mcqPapersForSubject(subject);
  const mcq: TopicQuestion[] = [];
  if (papers.length) {
    // Papers share question templates, so take extra candidates and keep one of each wording.
    const ids = await topicQuestionIds(
      papers.map((paper) => paper.id),
      topicId,
      null,
      MCQ_PER_TOPIC * 4,
    );
    const set = await loadQuestionSet(ids);
    const metaById = new Map(papers.map((paper) => [paper.id, paper] as const));
    const seen = new Set<string>();
    for (const question of set.questions) {
      const meta = metaById.get(question.paperId);
      const wording = blocksText(question.stem as readonly ContentBlock[]);
      if (!meta || seen.has(wording)) continue;
      seen.add(wording);
      mcq.push(fromMcq(question, meta, syllabusVersion));
      if (mcq.length === MCQ_PER_TOPIC) break;
    }
  }
  return { questions: [...written, ...mcq], stimuli };
}

/* ---------- Content index (My Library, 1B.5) ---------- */

export interface LearningContentIndex {
  /** Note and deck id → content version. */
  readonly notes: Readonly<Record<string, string>>;
  readonly decks: Readonly<Record<string, string>>;
  /** Card id → its subtopic id. */
  readonly cards: Readonly<Record<string, string>>;
  /** Written question id → its subtopic id. */
  readonly questions: Readonly<Record<string, string>>;
}

/**
 * Which notes, decks, cards and written questions exist today and their versions, without the
 * content: My Library checks saved items and records against it (a removed item says so instead
 * of opening a broken page). Server-side; the result is plain data.
 */
export function learningContentIndex(): LearningContentIndex {
  const notes: Record<string, string> = {};
  const decks: Record<string, string> = {};
  const cards: Record<string, string> = {};
  const questions: Record<string, string> = {};
  for (const content of Object.values(CONTENT)) {
    for (const note of content.notes) notes[note.id] = note.version;
    for (const question of content.questions) questions[question.id] = question.topic.subtopicId;
  }
  for (const key of LEARNING_SUBJECT_KEYS) {
    for (const deck of decksOf(key)) {
      decks[deck.id] = deck.version;
      for (const card of deck.cards) cards[card.id] = card.subtopicId;
    }
  }
  return { notes, decks, cards, questions };
}
