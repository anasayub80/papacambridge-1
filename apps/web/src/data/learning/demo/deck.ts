import { LEARNING_CONTENT_VERSION, SYNTHETIC, type Flashcard, type FlashcardDeck } from "../model";

/*
 * Demo flashcard decks (owner brief "Flashcards — Discoverability, Demo Data and Complete Feature
 * Testing", 17 Dec 2026): ORIGINAL SYNTHETIC cards written for reviewing the feature, one deck per
 * topic of the shared sample topic tree (`data/topics.ts`). They are not any board's content, were
 * not written or reviewed by a teacher or examiner, and claim no endorsement. They load only outside
 * a default production build (`demoFlashcardDecks()`), so real content never mixes with them.
 *
 * Shape for a later admin workflow: every deck names its subject (board, qualification and subject
 * key, so its syllabus code), its syllabus version and topic id; every card its subtopic, kind and a
 * content version; the editorial record says synthetic, with no author, reviewer or publication date.
 */

/** One card as written in a demo file: `key` is unique in its deck, `sub` a subtopic slug of the topic. */
export type DemoCard = Omit<Flashcard, "id" | "version" | "topicId" | "subtopicId"> & { readonly key: string; readonly sub: string };

/**
 * A deck for one subject's topic. Card ids carry the subject key, because topic ids are shared by a
 * subject family (`physics.motion` is the same topic id in 0625, 5054 and 9702): two subjects' decks
 * on one topic never share a card id, rating or saved card.
 */
export function demoDeck(subjectKey: string, family: string, topicSlug: string, title: string, cards: readonly DemoCard[]): FlashcardDeck {
  const topicId = `${family}.${topicSlug}`;
  return {
    id: `deck:${subjectKey}:${topicId}`,
    version: LEARNING_CONTENT_VERSION,
    subjectKey,
    // "demo-flashcards/" also marks the demo decks for scripts/check-fixtures-bundle.mjs.
    syllabusVersion: `demo-flashcards/${family}/v1`,
    topicId,
    title,
    editorial: SYNTHETIC,
    cards: cards.map(({ key, sub, ...card }) => ({
      ...card,
      id: `fc:${subjectKey}:${topicId}:${key}`,
      version: LEARNING_CONTENT_VERSION,
      topicId,
      subtopicId: `${topicId}.${sub}`,
    })),
  };
}
