import type { BoardSlug } from "../boards";
import { getQualifications, getSubjects } from "../curriculum";
import { resolveSubject, subjectLabel } from "../learner";
import { syllabusFor } from "../syllabus";
import { decksForSubject, flashcardSubjects } from "./registry";

/*
 * What the Flashcards page and a subject's deck list show (owner brief, 17 Dec 2026), built on the
 * server from the registry as plain data: subjects, their levels and each topic's deck size, never
 * the cards themselves (the study screen loads one deck).
 */

export interface FlashcardDeckRow {
  readonly id: string;
  readonly version: string;
  readonly topicId: string;
  readonly topicSlug: string;
  readonly topicName: string;
  /** The topic's place in the subject's topic list, from 1. */
  readonly topicOrder: number;
  readonly cards: number;
}

export interface FlashcardSubjectEntry {
  /** "caie/igcse/physics-0625" */
  readonly key: string;
  readonly board: BoardSlug;
  readonly boardCode: string;
  readonly qualification: { readonly slug: string; readonly name: string };
  readonly subject: { readonly slug: string; readonly name: string; readonly code: string | null };
  /** "Physics 0625" */
  readonly label: string;
  /** Topics in the subject's (sample) topic list, with or without a deck. */
  readonly topicCount: number;
  readonly decks: readonly FlashcardDeckRow[];
  readonly cards: number;
}

function entryFor(key: string): FlashcardSubjectEntry | null {
  const found = resolveSubject(key);
  if (!found) return null;
  const syllabus = syllabusFor(found.subject, key);
  const decks = decksForSubject(
    key,
    syllabus.topics.map((topic) => topic.id),
  ).flatMap((deck) => {
    const topic = syllabus.topics.find((entry) => entry.id === deck.topicId);
    return topic ? [{ id: deck.id, version: deck.version, topicId: topic.id, topicSlug: topic.slug, topicName: topic.name, topicOrder: topic.order, cards: deck.cards.length }] : [];
  });
  if (!decks.length) return null;
  return {
    key,
    board: found.board,
    boardCode: found.boardCode,
    qualification: { slug: found.qualification.slug, name: found.qualification.name },
    subject: { slug: found.subject.slug, name: found.subject.name, code: found.subject.code ?? null },
    label: subjectLabel(found.subject),
    topicCount: syllabus.topics.length,
    decks,
    cards: decks.reduce((sum, deck) => sum + deck.cards, 0),
  };
}

/** Every subject with decks, in the catalogue's order (board, level, subject). */
export function flashcardCatalog(): readonly FlashcardSubjectEntry[] {
  const entries = flashcardSubjects()
    .map(entryFor)
    .filter((entry): entry is FlashcardSubjectEntry => entry !== null);
  const rank = (entry: FlashcardSubjectEntry) => {
    const levels = getQualifications(entry.board);
    const level = levels.findIndex((q) => q.slug === entry.qualification.slug);
    const subject = getSubjects(entry.board, entry.qualification.slug).findIndex((s) => s.slug === entry.subject.slug);
    return [entry.board, level, subject] as const;
  };
  return entries.sort((a, b) => {
    const [boardA, levelA, subjectA] = rank(a);
    const [boardB, levelB, subjectB] = rank(b);
    return boardA.localeCompare(boardB) || levelA - levelB || subjectA - subjectB;
  });
}

/** One subject's decks with each card id (so counts ignore cards no longer in a deck), or null. */
export function subjectFlashcards(key: string) {
  const entry = entryFor(key);
  if (!entry) return null;
  const found = resolveSubject(key)!;
  const syllabus = syllabusFor(found.subject, key);
  const decks = decksForSubject(
    key,
    syllabus.topics.map((topic) => topic.id),
  );
  const cardIds: Record<string, readonly string[]> = Object.fromEntries(decks.map((deck) => [deck.id, deck.cards.map((card) => card.id)]));
  const withDeck = new Set(entry.decks.map((deck) => deck.topicId));
  return {
    entry,
    cardIds,
    /** Topics of the subject with no deck yet (named, so the list never looks complete when it isn't). */
    withoutDecks: syllabus.topics.filter((topic) => !withDeck.has(topic.id)).map((topic) => ({ slug: topic.slug, name: topic.name })),
  };
}

/** Does this subject have any deck? (Pages decide whether to link to its flashcards.) */
export function hasFlashcards(key: string): boolean {
  return flashcardSubjects().includes(key);
}

/** Does this board have any subject with decks? */
export function boardHasFlashcards(board: BoardSlug): boolean {
  return flashcardSubjects().some((key) => key.startsWith(`${board}/`));
}
