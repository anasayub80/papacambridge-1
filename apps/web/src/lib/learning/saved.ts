import { useMemo } from "react";
import { useAllSaved, wishlistStore, type LearningSavedKind, type SavedItem } from "@/lib/wishlist";

/*
 * Saved revision notes, written topical questions and flashcards (Phase 1B.4), kept in the same
 * tab-only list as saved packs, courses and multiple-choice questions (`pc_wishlist_v1`), so My
 * Library shows them together. Multiple-choice questions keep using the MCQ helper (kind
 * "question"), so a question saved during topical practice also appears under Saved MCQs.
 */

export interface SaveLearningInput {
  readonly owner: string;
  readonly kind: LearningSavedKind;
  readonly itemId: string;
  readonly subjectKey: string;
  readonly topicId: string;
  /** Cards and written questions: their subtopic, kept with the saved item (1B.5). */
  readonly subtopicId?: string;
  readonly title: string;
  readonly boardCode: string;
  /** "IGCSE · Physics 0625". */
  readonly context: string;
  /** "Revision note", "Topical question", "Flashcard". */
  readonly category: string;
  readonly href: string;
}

const savedId = (owner: string, kind: LearningSavedKind, itemId: string) => `${kind}:${owner}:${itemId}`;

export function useSavedLearning(owner: string): readonly SavedItem[] {
  const all = useAllSaved();
  return useMemo(
    () => all.filter((item) => (item.kind === "note" || item.kind === "topic-question" || item.kind === "flashcard") && item.owner === owner),
    [all, owner],
  );
}

/** Ids of the owner's saved learning items of one kind. */
export function useSavedIds(owner: string, kind: LearningSavedKind): ReadonlySet<string> {
  const saved = useSavedLearning(owner);
  return useMemo(() => new Set(saved.filter((item) => item.kind === kind).map((item) => item.itemId!)), [saved, kind]);
}

/** Saves or unsaves an item for this owner. Returns true when it is now saved. */
export function toggleSavedLearning(input: SaveLearningInput): boolean {
  const id = savedId(input.owner, input.kind, input.itemId);
  const saved = wishlistStore.read().some((entry) => entry.id === id);
  const [board] = input.subjectKey.split("/");
  wishlistStore.update((items) =>
    saved
      ? items.filter((entry) => entry.id !== id)
      : [
          {
            id,
            kind: input.kind,
            title: input.title,
            board: board ?? "",
            boardCode: input.boardCode,
            context: input.context,
            category: input.category,
            href: input.href,
            owner: input.owner,
            itemId: input.itemId,
            subjectKey: input.subjectKey,
            topicId: input.topicId,
            ...(input.subtopicId ? { subtopicId: input.subtopicId } : {}),
            savedAt: Date.now(),
          },
          ...items,
        ],
  );
  return !saved;
}
