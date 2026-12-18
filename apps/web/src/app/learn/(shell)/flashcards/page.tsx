import { ContentSkeleton } from "@/components/learner/session-gate";
import { FlashcardsHub } from "@/components/learning/flashcards/flashcards-hub";
import { flashcardCatalog } from "@/data/learning/flashcard-catalog";
import type { Metadata } from "next";
import { Suspense } from "react";
import "../../library.css";

export const metadata: Metadata = { title: "Flashcards" };

/**
 * Flashcards (owner brief, 17 Dec 2026): every subject with decks, by board and level, opened from
 * the header's More menu, the profile menu, Home, search and the subject pages. The server sends the
 * list of subjects and deck sizes; the student's progress is read in the tab.
 */
export default function LearnerFlashcardsPage() {
  return (
    <Suspense fallback={<ContentSkeleton label="Loading flashcards" />}>
      <FlashcardsHub catalog={flashcardCatalog()} />
    </Suspense>
  );
}
