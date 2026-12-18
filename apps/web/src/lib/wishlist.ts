import { useMemo } from "react";
import { withCurrentProductNames } from "@/data/compiled-past-papers";
import { withCurrentSolvedProduct } from "@/data/solved-past-papers";
import { withCurrentNotesName } from "@/data/revision-notes-product";
import { withCurrentCourseNames } from "@/data/former-course-categories";
import { createTabStore, isSitePath, parseList, useTabStore } from "./tab-store";

/*
 * Wishlist prototype (Phase 1A.7): study packs and courses saved in this browser tab only
 * (sessionStorage, like the cart). No account sync, no reminders, nothing sent anywhere. Past
 * papers are not saved here: the reader has its own tools, and one bookmarks system is enough.
 * Phase 1B.3 adds multiple-choice questions to the same list (kind "question", with their owner),
 * so My Library shows them beside packs and courses instead of a second bookmarks system.
 * Phase 1B.4 adds topic learning items the same way: revision notes, written topical questions and
 * flashcards (kinds "note", "topic-question", "flashcard", each with its owner and content id).
 */

export type LearningSavedKind = "note" | "topic-question" | "flashcard";
export type SavedKind = "product" | "course" | "question" | LearningSavedKind;

export const isLearningKind = (kind: SavedKind): kind is LearningSavedKind => kind === "note" || kind === "topic-question" || kind === "flashcard";

export interface SavedItem {
  readonly id: string;
  readonly kind: SavedKind;
  readonly title: string;
  /** Board slug and code, for grouping by board. */
  readonly board: string;
  readonly boardCode: string;
  /** "IGCSE · Mathematics 0580". */
  readonly context: string;
  /** "Topical Past Papers", "Yearly Solved Past Papers Video Courses". */
  readonly category: string;
  readonly href: string;
  readonly code?: string;
  readonly subject?: string;
  /** Course items saved before 16 Dec 2026 kept their subject strip art. Read, never written or shown. */
  readonly art?: string;
  /** Questions only: "guest" or the demo account's owner id, the question and its topic. */
  readonly owner?: string;
  readonly questionId?: string;
  readonly subjectKey?: string;
  readonly topicId?: string;
  /** Learning items only: the note, question or card id. */
  readonly itemId?: string;
  /** Cards and written questions: the subtopic they belong to (1B.5). */
  readonly subtopicId?: string;
  /** When it was saved (ms). Entries saved before 1B.5 have none and keep their place in the list. */
  readonly savedAt?: number;
}

export const WISHLIST_STORAGE_KEY = "pc_wishlist_v1";
const MAX_SAVED = 300;

const short = (value: unknown, max = 200) => typeof value === "string" && value.length <= max;
const optional = (value: unknown, max = 120) => value === undefined || short(value, max);
const optionalTime = (value: unknown) => value === undefined || (typeof value === "number" && Number.isFinite(value) && value >= 0);

function isSaved(value: unknown): value is SavedItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    short(item.id) &&
    (item.kind === "product" || item.kind === "course" || item.kind === "question" || item.kind === "note" || item.kind === "topic-question" || item.kind === "flashcard") &&
    (item.kind !== "question" || (short(item.owner, 40) && short(item.questionId) && short(item.subjectKey, 120) && short(item.topicId, 120))) &&
    (!isLearningKind(item.kind as SavedKind) || (short(item.owner, 60) && short(item.itemId) && short(item.subjectKey, 120) && short(item.topicId, 120))) &&
    short(item.title) &&
    short(item.board, 40) &&
    short(item.boardCode, 20) &&
    short(item.context) &&
    short(item.category, 80) &&
    isSitePath(item.href) &&
    optional(item.code, 20) &&
    optional(item.subject) &&
    optional(item.art, 20) &&
    optional(item.subtopicId) &&
    optionalTime(item.savedAt)
  );
}

/**
 * Entries saved before Compiled Past Papers had its name, for Solved Past Papers before it became Yearly and
 * Topical Solved Past Papers (an entry keeps no options, so it becomes Yearly), for Premium Notes/Books before
 * it became Revision Notes, or before the owner's three course categories, read with today's id, address and
 * names; one that becomes an entry already saved is read once.
 */
export const parseWishlist = (raw: string) =>
  parseList(raw, isSaved, MAX_SAVED)
    .map(withCurrentProductNames)
    .map(withCurrentSolvedProduct)
    .map(withCurrentNotesName)
    .map((item) => withCurrentCourseNames(item))
    .filter((item, index, all) => all.findIndex((other) => other.id === item.id) === index);

export const wishlistStore = createTabStore<SavedItem[]>(WISHLIST_STORAGE_KEY, parseWishlist, (items) =>
  items.length ? JSON.stringify(items) : null,
);

/** Saved study packs and courses (questions and learning items have their own lists). */
export function useWishlist(): readonly SavedItem[] {
  const all = useTabStore(wishlistStore, parseWishlist);
  return useMemo(() => all.filter((item) => item.kind === "product" || item.kind === "course"), [all]);
}

/** Every saved entry, questions included (for the MCQ saved-question helpers). */
export function useAllSaved(): readonly SavedItem[] {
  return useTabStore(wishlistStore, parseWishlist);
}

/** Saves the item (newest first) or removes it if it is already saved. Returns the new state. */
export function toggleSaved(item: SavedItem): boolean {
  const saved = wishlistStore.read().some((entry) => entry.id === item.id);
  wishlistStore.update((items) =>
    saved
      ? items.filter((entry) => entry.id !== item.id)
      : [{ ...item, savedAt: Date.now() }, ...items.filter((entry) => entry.id !== item.id)],
  );
  return !saved;
}

export function removeSaved(id: string) {
  wishlistStore.update((items) => items.filter((entry) => entry.id !== id));
}

/** Puts a removed entry back where it was (My Library's Undo). Does nothing if it is saved again. */
export function restoreSaved(item: SavedItem, index: number) {
  wishlistStore.update((items) =>
    items.some((entry) => entry.id === item.id) ? items : [...items.slice(0, index), item, ...items.slice(index)],
  );
}
