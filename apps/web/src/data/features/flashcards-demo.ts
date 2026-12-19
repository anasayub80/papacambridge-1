import { resolveSubject, subjectLabel } from "@/data/learner";
import type { Flashcard } from "@/data/learning/model";
import { deckFor } from "@/data/learning/registry";

/*
 * The Flashcards landing page's live demonstration: the study screen's own card on a few cards of a
 * SYNTHETIC sample deck, the Phase 1B.4 Physics 0625 "Motion" deck (original cards written for the
 * prototype, `data/learning/physics/cards.ts`). Those decks ship in every build; the twelve demo
 * subjects' decks (`data/learning/demo`, fixture builds only) are not used. The round lives in the
 * demo component's memory only (never the flashcard records, saved cards or My Library). Worked out
 * on the server and handed to the client demo as plain data.
 */

const DEMO_SUBJECT = "caie/igcse/physics-0625";
const DEMO_TOPIC = "physics.motion";

/** One of each kind the deck has: definition, formulas, a key fact, a question and a diagram, in deck order. */
const DEMO_CARDS = ["speed", "speed-eq", "acc-eq", "deceleration", "vt-area", "graph-flat"] as const;

/** Enough cards to rate a few each way and see a round end; few enough to finish. */
const DEMO_SIZE = DEMO_CARDS.length;

export interface FlashcardsDemoSetup {
  /** "Motion flashcards", as the study screen titles a deck. */
  readonly title: string;
  /** "IGCSE Physics 0625 · 6 cards" */
  readonly detail: string;
  readonly cards: readonly Flashcard[];
}

/** The demo's cards from the sample deck, or null if the deck is no longer in the learning registry. */
export function flashcardsDemoSetup(): FlashcardsDemoSetup | null {
  const subject = resolveSubject(DEMO_SUBJECT);
  const deck = subject ? deckFor(DEMO_SUBJECT, DEMO_TOPIC) : null;
  if (!subject || !deck || !deck.cards.length) return null;
  const chosen = DEMO_CARDS.flatMap((key) => deck.cards.filter((card) => card.id === `fc:${DEMO_TOPIC}:${key}`));
  // If the sample deck is rewritten, its first cards stand in.
  const cards = chosen.length === DEMO_SIZE ? chosen : deck.cards.slice(0, DEMO_SIZE);
  return {
    title: `${deck.title} flashcards`,
    detail: `${subject.qualification.name} ${subjectLabel(subject.subject)} · ${cards.length} card${cards.length === 1 ? "" : "s"}`,
    cards,
  };
}
