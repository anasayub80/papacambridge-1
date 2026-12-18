import type { BoardSlug } from "@/data/boards";
import { BIOLOGY_DECKS } from "@/data/learning/biology/cards";
import { demoFlashcardDecks } from "@/data/learning/demo";
import type { FlashcardDeck } from "@/data/learning/model";
import { PHYSICS_DECKS } from "@/data/learning/physics/cards";
import { routes } from "@/lib/routes";
import { deckRecords, type CardRating, type DeckRecord, type DeckRun } from "./records";

/*
 * Reviewers' sample flashcard progress (owner brief, 17 Dec 2026). Fixture environment only: the
 * Prototype states panel, itself loaded only when PC_FIXTURES is "1", is the one importer, so none of
 * this reaches a default production build. It writes ordinary deck records marked `sample`, so every
 * Flashcards page shows the states with a Sample label, and "Clear flashcard progress" starts fresh.
 *
 * The plan, for the sample student's subjects (IGCSE):
 * - Physics 0625: Motion all known (2 days ago), Thermal physics with cards still learning (yesterday),
 *   Forces part-way through a round (an hour ago), Electricity one subtopic studied (9 days ago),
 *   Waves not started.
 * - Biology 0610: Movement in and out of cells all known (5 days ago); the other topics not started.
 * - Mathematics 0580 and every other subject: not started.
 */

type SampleState = "known" | "revise" | "running" | "studied";

interface SamplePlan {
  readonly subjectKey: string;
  readonly topicSlug: string;
  readonly state: SampleState;
  /** How long ago the deck was last studied, in hours. */
  readonly hoursAgo: number;
}

export const FLASHCARD_SAMPLE_PLAN: readonly SamplePlan[] = [
  { subjectKey: "caie/igcse/physics-0625", topicSlug: "motion", state: "known", hoursAgo: 50 },
  { subjectKey: "caie/igcse/physics-0625", topicSlug: "thermal-physics", state: "revise", hoursAgo: 26 },
  { subjectKey: "caie/igcse/physics-0625", topicSlug: "forces", state: "running", hoursAgo: 1 },
  { subjectKey: "caie/igcse/physics-0625", topicSlug: "electricity", state: "studied", hoursAgo: 9 * 24 },
  { subjectKey: "caie/igcse/biology-0610", topicSlug: "movement-in-and-out-of-cells", state: "known", hoursAgo: 5 * 24 },
];

const HOUR = 3_600_000;

function allDecks(): readonly FlashcardDeck[] {
  return [...PHYSICS_DECKS, ...BIOLOGY_DECKS, ...Object.values(demoFlashcardDecks()).flat()];
}

function findDeck(subjectKey: string, topicSlug: string): FlashcardDeck | undefined {
  return allDecks().find((deck) => deck.subjectKey === subjectKey && deck.topicId.slice(deck.topicId.indexOf(".") + 1) === topicSlug);
}

/** A round over `order` in which the first `count` cards got `rating(i)`. */
function round(order: readonly string[], count: number, rating: (index: number) => CardRating, at: number, subtopicId: string | null): DeckRun {
  const rated: Record<string, CardRating> = {};
  const undo = order.slice(0, count).map((cardId, index) => {
    rated[cardId] = rating(index);
    return { cardId, index, previous: null };
  });
  return {
    order: [...order],
    index: count,
    flipped: false,
    undo,
    subtopicId,
    only: "all",
    shuffled: false,
    rated,
    startedAt: at - 12 * 60_000,
    finishedAt: count >= order.length ? at : null,
  };
}

/** The record for one planned deck (exported for tests); null when the deck is not in this build. */
export function sampleDeckRecord(owner: string, plan: SamplePlan, now: number): DeckRecord | null {
  const deck = findDeck(plan.subjectKey, plan.topicSlug);
  if (!deck) return null;
  const at = now - plan.hoursAgo * HOUR;
  const ids = deck.cards.map((card) => card.id);
  const [boardSlug = "", qualification = "", subject = ""] = plan.subjectKey.split("/");
  const board = boardSlug as BoardSlug;
  let href = routes.learnFlashcards(board, qualification, subject, plan.topicSlug);
  let run: DeckRun;
  switch (plan.state) {
    case "known":
      run = round(ids, ids.length, () => "know", at, null);
      break;
    case "revise":
      // Every third card still being learnt.
      run = round(ids, ids.length, (index) => (index % 3 === 1 ? "learning" : "know"), at, null);
      break;
    case "running":
      // Four cards in: three known, one still learning.
      run = round(ids, Math.min(4, ids.length - 1), (index) => (index === 2 ? "learning" : "know"), at, null);
      break;
    case "studied": {
      // One subtopic's round finished, all known; the rest of the deck never rated.
      const counts = new Map<string, number>();
      for (const card of deck.cards) counts.set(card.subtopicId, (counts.get(card.subtopicId) ?? 0) + 1);
      const subtopicId = [...counts.entries()].filter(([, n]) => n < ids.length).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
      const order = subtopicId ? deck.cards.filter((card) => card.subtopicId === subtopicId).map((card) => card.id) : ids.slice(0, Math.ceil(ids.length / 2));
      run = round(order, order.length, () => "know", at, subtopicId);
      if (subtopicId) href = routes.learnFlashcards(board, qualification, subject, plan.topicSlug, { sub: subtopicId.slice(deck.topicId.length + 1) });
      break;
    }
  }
  return {
    owner,
    id: deck.id,
    version: deck.version,
    subjectKey: deck.subjectKey,
    topicId: deck.topicId,
    title: `${deck.title} flashcards`,
    href,
    total: ids.length,
    ratings: { ...run.rated },
    run,
    updatedAt: at,
    sample: true,
  };
}

/** Replaces the owner's records for the planned decks with the sample ones. Returns how many it wrote. */
export function loadSampleFlashcardProgress(owner: string, now: number = Date.now()): number {
  let written = 0;
  // Oldest first, so the store keeps its newest-first order.
  for (const plan of [...FLASHCARD_SAMPLE_PLAN].sort((a, b) => b.hoursAgo - a.hoursAgo)) {
    const record = sampleDeckRecord(owner, plan, now);
    if (!record) continue;
    deckRecords.update(owner, record.id, () => record);
    written++;
  }
  return written;
}

/** Removes every flashcard record of this owner (sample or their own): a fresh start in this tab. */
export function clearFlashcardProgress(owner: string) {
  deckRecords.store.update((items) => items.filter((item) => item.owner !== owner));
}
