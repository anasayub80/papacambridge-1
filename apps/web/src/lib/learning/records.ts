import { useMemo } from "react";
import { createTabStore, isSitePath, useTabStore, type TabStore } from "@/lib/tab-store";

/*
 * Topic learning records (Phase 1B.4), kept in this browser tab only (sessionStorage), like MCQ
 * attempts: a refresh or Back keeps them, closing the tab clears them, nothing is sent anywhere.
 * Each record names its owner ("guest" or the demo account's owner id, as for MCQ attempts) and the
 * content id and version it was made against, so a later account sync (Phase 1B.8) can move them
 * and a content update can be detected instead of silently mismatching.
 *
 * - Notes (`pc_note_progress_v1`): sections read, note complete, the last section reached.
 * - Topical practice (`pc_topic_practice_v1`): practice sessions with answers, self-marking,
 *   flags, typed rough work and position. Handwritten answers and rough work are ink in the
 *   annotation store (`pc_annotations_v1:topicq/…`).
 * - Flashcards (`pc_flashcards_v1`): Know / Still learning per card and the deck in progress.
 *
 * Confidence ratings are the student's own; nothing here claims mastery.
 */

const MAX_TEXT = 4000;
const short = (value: unknown, max = 200): value is string => typeof value === "string" && value.length <= max;
const count = (value: unknown, max = 10_000): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max;
const time = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;
const isObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const stringList = (value: unknown, max: number, itemMax = 200): value is string[] =>
  Array.isArray(value) && value.length <= max && value.every((item) => short(item, itemMax));

export interface Owned {
  readonly owner: string;
  readonly id: string;
  readonly updatedAt: number;
}

export interface RecordStore<T extends Owned> {
  readonly store: TabStore<T[]>;
  readonly parse: (raw: string) => T[];
  get(owner: string, id: string): T | null;
  /** Creates or changes one record; `change` gets null when there is none yet. Returning null deletes it. */
  update(owner: string, id: string, change: (current: T | null) => T | null): void;
  remove(owner: string, id: string): void;
}

/** A tab-only list of owned records (exported for the Phase 1B.6 video progress store). */
export function createRecordStore<T extends Owned>(key: string, isValid: (value: unknown) => value is T, max: number): RecordStore<T> {
  const parse = (raw: string): T[] => {
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw) as { v?: unknown; items?: unknown };
      return parsed?.v === 1 && Array.isArray(parsed.items) ? parsed.items.filter(isValid).slice(0, max) : [];
    } catch {
      return [];
    }
  };
  const store = createTabStore<T[]>(key, parse, (items) => (items.length ? JSON.stringify({ v: 1, items }) : null));
  const same = (owner: string, id: string) => (item: T) => item.owner === owner && item.id === id;
  return {
    store,
    parse,
    get: (owner, id) => store.read().find(same(owner, id)) ?? null,
    update(owner, id, change) {
      store.update((items) => {
        const current = items.find(same(owner, id)) ?? null;
        const next = change(current);
        const rest = items.filter((item) => !same(owner, id)(item));
        // Newest first; the oldest records make room.
        return (next ? [next, ...rest] : rest).slice(0, max);
      });
    },
    remove(owner, id) {
      store.update((items) => items.filter((item) => !same(owner, id)(item)));
    },
  };
}

/** The current owner's records, newest first. */
export function useOwnedRecords<T extends Owned>(records: RecordStore<T>, owner: string): readonly T[] {
  const all = useTabStore(records.store, records.parse);
  return useMemo(() => all.filter((item) => item.owner === owner), [all, owner]);
}

/** What every record carries about its content and where it opens. */
interface LearningRef extends Owned {
  readonly version: string;
  readonly subjectKey: string;
  readonly topicId: string;
  /** "Thermal physics": shown on Home and in My Library without loading content. */
  readonly title: string;
  /** Where "continue" opens (a same-site path). */
  readonly href: string;
}

function isRef(item: Record<string, unknown>): boolean {
  return (
    short(item.owner, 60) &&
    short(item.id) &&
    time(item.updatedAt) &&
    short(item.version, 40) &&
    short(item.subjectKey, 120) &&
    short(item.topicId, 120) &&
    short(item.title, 160) &&
    isSitePath(item.href)
  );
}

/* ---------- Revision notes ---------- */

export interface NoteRecord extends LearningRef {
  readonly sections: number;
  /** Section ids read. */
  readonly read: readonly string[];
  readonly complete: boolean;
  /** The last section the student reached (offered as "Resume at …", never scrolled to on its own). */
  readonly last: string | null;
}

export const NOTE_PROGRESS_KEY = "pc_note_progress_v1";

function isNoteRecord(value: unknown): value is NoteRecord {
  if (!isObject(value) || !isRef(value)) return false;
  return count(value.sections, 200) && stringList(value.read, 200) && typeof value.complete === "boolean" && (value.last === null || short(value.last));
}

export const noteRecords = createRecordStore<NoteRecord>(NOTE_PROGRESS_KEY, isNoteRecord, 200);

/* ---------- Topical practice ---------- */

export interface PartAnswer {
  /** Typed answer (written parts), or the option letter (choice parts). */
  readonly text?: string;
  readonly choice?: string;
}

export interface QuestionAttempt {
  readonly answers: Readonly<Record<string, PartAnswer>>;
  /** The mark scheme has been opened for this answer. */
  readonly reviewed: boolean;
  /** Self-marking: mark-point ids the student awarded, per part. */
  readonly awarded: Readonly<Record<string, readonly string[]>>;
  /** Saved marks (capped at `max`); null until marked. */
  readonly score: number | null;
  readonly max: number;
  readonly flagged: boolean;
  readonly skipped: boolean;
  /** Typed rough work. */
  readonly rough: string;
  /** Times the student chose "Try again" (each keeps the earlier score in `history`). */
  readonly history: readonly { readonly score: number; readonly at: number }[];
  readonly updatedAt: number;
}

export type PracticeLayout = "focus" | "continuous";

export interface PracticeSession extends LearningRef {
  /** "Motion · All questions". */
  readonly label: string;
  readonly questionIds: readonly string[];
  readonly index: number;
  readonly layout: PracticeLayout;
  readonly attempts: Readonly<Record<string, QuestionAttempt>>;
  readonly status: "in-progress" | "finished";
  readonly startedAt: number;
}

export const TOPIC_PRACTICE_KEY = "pc_topic_practice_v1";

function isPartAnswer(value: unknown): value is PartAnswer {
  return isObject(value) && (value.text === undefined || short(value.text, MAX_TEXT)) && (value.choice === undefined || short(value.choice, 4));
}

function isAttempt(value: unknown): value is QuestionAttempt {
  if (!isObject(value)) return false;
  const { answers, awarded, history } = value;
  return (
    isObject(answers) &&
    Object.keys(answers).length <= 12 &&
    Object.values(answers).every(isPartAnswer) &&
    typeof value.reviewed === "boolean" &&
    isObject(awarded) &&
    Object.values(awarded).every((ids) => stringList(ids, 30, 40)) &&
    (value.score === null || count(value.score, 100)) &&
    count(value.max, 100) &&
    typeof value.flagged === "boolean" &&
    typeof value.skipped === "boolean" &&
    short(value.rough, MAX_TEXT) &&
    Array.isArray(history) &&
    history.length <= 20 &&
    history.every((entry) => isObject(entry) && count(entry.score, 100) && time(entry.at)) &&
    time(value.updatedAt)
  );
}

function isSession(value: unknown): value is PracticeSession {
  if (!isObject(value) || !isRef(value)) return false;
  const { attempts } = value;
  return (
    short(value.label, 160) &&
    stringList(value.questionIds, 60) &&
    count(value.index, 60) &&
    (value.layout === "focus" || value.layout === "continuous") &&
    isObject(attempts) &&
    Object.keys(attempts).length <= 60 &&
    Object.values(attempts).every(isAttempt) &&
    (value.status === "in-progress" || value.status === "finished") &&
    time(value.startedAt)
  );
}

export const practiceRecords = createRecordStore<PracticeSession>(TOPIC_PRACTICE_KEY, isSession, 40);

export function emptyAttempt(max: number, now: number): QuestionAttempt {
  return { answers: {}, reviewed: false, awarded: {}, score: null, max, flagged: false, skipped: false, rough: "", history: [], updatedAt: now };
}

/** Whether a question has been started in an attempt (an answer, a review or a mark). */
export function attempted(attempt: QuestionAttempt | undefined): boolean {
  if (!attempt) return false;
  return attempt.reviewed || attempt.score !== null || Object.values(attempt.answers).some((a) => Boolean(a.text?.trim() || a.choice));
}

export interface QuestionStatus {
  readonly attempted: boolean;
  /** The latest marked attempt scored less than full marks. */
  readonly incorrect: boolean;
  readonly lastScore: { readonly score: number; readonly max: number } | null;
}

/** Each question's status across an owner's practice sessions (newest marked attempt wins). */
export function questionStatuses(sessions: readonly PracticeSession[]): ReadonlyMap<string, QuestionStatus> {
  const latest = new Map<string, QuestionAttempt>();
  const touched = new Set<string>();
  for (const session of sessions) {
    for (const [id, attempt] of Object.entries(session.attempts)) {
      if (attempted(attempt)) touched.add(id);
      if (attempt.score === null) continue;
      const known = latest.get(id);
      if (!known || attempt.updatedAt > known.updatedAt) latest.set(id, attempt);
    }
  }
  const map = new Map<string, QuestionStatus>();
  for (const id of touched) {
    const marked = latest.get(id);
    map.set(id, {
      attempted: true,
      incorrect: marked ? (marked.score ?? 0) < marked.max : false,
      lastScore: marked && marked.score !== null ? { score: marked.score, max: marked.max } : null,
    });
  }
  return map;
}

/* ---------- Flashcards ---------- */

export type CardRating = "know" | "learning";

export interface DeckRun {
  /** Card ids in study order (shuffled or not). */
  readonly order: readonly string[];
  readonly index: number;
  readonly flipped: boolean;
  /** What each rating replaced, newest last, so Undo restores it. */
  readonly undo: readonly { readonly cardId: string; readonly index: number; readonly previous: CardRating | null }[];
  readonly subtopicId: string | null;
  readonly only: "all" | "learning";
  readonly shuffled: boolean;
  /** Ratings made in this run (the summary counts these). */
  readonly rated: Readonly<Record<string, CardRating>>;
  readonly startedAt: number;
  readonly finishedAt: number | null;
  /**
   * What the student wrote before revealing each card, in this round only (owner, 17 Dec 2026: an
   * optional, unmarked answer box). Plain text, never sent anywhere; a new round starts empty.
   */
  readonly answers?: Readonly<Record<string, string>>;
}

/** The longest answer kept for one card (the answer box's own limit). */
export const FLASHCARD_ANSWER_MAX = 4000;

export interface DeckRecord extends LearningRef {
  readonly total: number;
  /** The latest rating of each card, across runs. */
  readonly ratings: Readonly<Record<string, CardRating>>;
  readonly run: DeckRun | null;
  /**
   * Set when the reviewers' sample progress wrote this record (fixture environment only, 17 Dec
   * 2026); it stays while the student goes on studying the deck, so its counts keep the Sample label.
   */
  readonly sample?: true;
}

export const FLASHCARDS_KEY = "pc_flashcards_v1";

const isRating = (value: unknown): value is CardRating => value === "know" || value === "learning";

function isRun(value: unknown): value is DeckRun {
  if (!isObject(value)) return false;
  const { undo, rated } = value;
  return (
    stringList(value.order, 300) &&
    count(value.index, 300) &&
    typeof value.flipped === "boolean" &&
    Array.isArray(undo) &&
    undo.length <= 300 &&
    undo.every((entry) => isObject(entry) && short(entry.cardId) && count(entry.index, 300) && (entry.previous === null || isRating(entry.previous))) &&
    (value.subtopicId === null || short(value.subtopicId)) &&
    (value.only === "all" || value.only === "learning") &&
    typeof value.shuffled === "boolean" &&
    isObject(rated) &&
    Object.values(rated).every(isRating) &&
    time(value.startedAt) &&
    (value.finishedAt === null || time(value.finishedAt)) &&
    (value.answers === undefined ||
      (isObject(value.answers) &&
        Object.keys(value.answers).length <= 300 &&
        Object.values(value.answers).every((text) => short(text, FLASHCARD_ANSWER_MAX))))
  );
}

function isDeckRecord(value: unknown): value is DeckRecord {
  if (!isObject(value) || !isRef(value)) return false;
  return (
    count(value.total, 300) &&
    isObject(value.ratings) &&
    Object.keys(value.ratings).length <= 300 &&
    Object.values(value.ratings).every(isRating) &&
    (value.run === null || isRun(value.run)) &&
    (value.sample === undefined || value.sample === true)
  );
}

export const deckRecords = createRecordStore<DeckRecord>(FLASHCARDS_KEY, isDeckRecord, 100);
