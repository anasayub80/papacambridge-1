import { useMemo } from "react";
import { GUEST } from "./attempt";
import { routes } from "@/lib/routes";
import { useAllSaved, wishlistStore, type SavedItem } from "@/lib/wishlist";

/*
 * Saved multiple-choice questions (Phase 1B.3), stored in the same tab-only list as saved packs and
 * courses (`pc_wishlist_v1`, kind "question"), so My Library shows them together. Each entry
 * records its owner ("guest" or a demo account's id), so a guest's saves never appear under an
 * account, or the other way round, unless the student adds them.
 */

export interface SaveQuestionInput {
  readonly owner: string;
  readonly questionId: string;
  readonly subjectKey: string;
  readonly topicId: string;
  /** "Question 12 · 0625/22/M/J/25". */
  readonly title: string;
  readonly boardCode: string;
  /** "IGCSE · Physics 0625". */
  readonly context: string;
}

const savedId = (owner: string, questionId: string) => `q:${owner}:${questionId}`;

export function useSavedQuestions(owner: string): readonly SavedItem[] {
  const all = useAllSaved();
  return useMemo(() => all.filter((item) => item.kind === "question" && item.owner === owner), [all, owner]);
}

export function isQuestionSaved(list: readonly SavedItem[], questionId: string): boolean {
  return list.some((item) => item.questionId === questionId);
}

/** Saves or unsaves a question for this owner. Returns true when it is now saved. */
export function toggleSavedQuestion(input: SaveQuestionInput): boolean {
  const id = savedId(input.owner, input.questionId);
  const saved = wishlistStore.read().some((entry) => entry.id === id);
  const [board] = input.subjectKey.split("/");
  wishlistStore.update((items) =>
    saved
      ? items.filter((entry) => entry.id !== id)
      : [
          {
            id,
            kind: "question",
            title: input.title,
            board: board ?? "",
            boardCode: input.boardCode,
            context: input.context,
            category: "Multiple-choice question",
            href: routes.mcqSaved(),
            owner: input.owner,
            questionId: input.questionId,
            subjectKey: input.subjectKey,
            topicId: input.topicId,
            savedAt: Date.now(),
          },
          ...items,
        ],
  );
  return !saved;
}

export function removeSavedQuestion(owner: string, questionId: string) {
  const id = savedId(owner, questionId);
  wishlistStore.update((items) => items.filter((entry) => entry.id !== id));
}

/** Moves a guest's saved questions to an account, only when the student asks. */
export function claimGuestSaved(owner: string): number {
  let moved = 0;
  wishlistStore.update((items) => {
    const taken = new Set(items.filter((i) => i.kind === "question" && i.owner === owner).map((i) => i.questionId));
    return items.flatMap((item) => {
      if (item.kind !== "question" || item.owner !== GUEST) return [item];
      moved += 1;
      return taken.has(item.questionId) ? [] : [{ ...item, id: savedId(owner, item.questionId!), owner }];
    });
  });
  return moved;
}
