import { isFinished } from "./flashcards";
import type { DeckRecord } from "./records";

/*
 * Where a student is with each flashcard deck (owner brief, 17 Dec 2026), read from the existing
 * deck records (`pc_flashcards_v1`): nothing new is stored. The states describe what the student did
 * and how sure they said they were; none of them is a mastery score.
 *
 * - not-started: no card rated yet (a deck opened and left at the first card counts as not started).
 * - in-progress: a round is under way (at least one card rated in it), so the deck can be resumed.
 * - needs-revision: the student's latest rating of at least one card is Still learning.
 * - known: every card's latest rating is Know it.
 * - studied: some cards rated, none Still learning, some never rated.
 */

export type DeckState = "not-started" | "in-progress" | "needs-revision" | "known" | "studied";

export interface DeckProgress {
  readonly state: DeckState;
  readonly total: number;
  /** Cards with a rating (the latest one counts). */
  readonly rated: number;
  readonly know: number;
  readonly learning: number;
  /** The round under way: the card the student is on. */
  readonly position: { readonly card: number; readonly of: number } | null;
  /** When the deck was last studied (ms), or null. */
  readonly lastAt: number | null;
  /** Ratings loaded by the reviewers' sample progress (fixture environment), not the student's own. */
  readonly sample: boolean;
}

const NONE = (total: number): DeckProgress => ({ state: "not-started", total, rated: 0, know: 0, learning: 0, position: null, lastAt: null, sample: false });

/** A deck's progress from its record. `cardIds`, when given, ignores ratings of cards no longer in the deck. */
export function deckProgress(total: number, record: DeckRecord | null | undefined, cardIds?: readonly string[]): DeckProgress {
  if (!record) return NONE(total);
  const keep = cardIds ? new Set(cardIds) : null;
  let know = 0;
  let learning = 0;
  for (const [id, rating] of Object.entries(record.ratings)) {
    if (keep && !keep.has(id)) continue;
    if (rating === "know") know++;
    else learning++;
  }
  know = Math.min(know, total);
  learning = Math.min(learning, total - know);
  const rated = know + learning;
  const run = record.run;
  const running = run !== null && !isFinished(run) && run.index > 0;
  const state: DeckState = running ? "in-progress" : rated === 0 ? "not-started" : learning > 0 ? "needs-revision" : rated >= total ? "known" : "studied";
  return {
    state,
    total,
    rated,
    know,
    learning,
    position: running ? { card: run.index + 1, of: run.order.length } : null,
    lastAt: state === "not-started" && !running ? null : record.updatedAt,
    sample: record.sample === true,
  };
}

/** What a deck's state says, in words (the tag beside it). */
export function deckStateLabel(progress: DeckProgress): string {
  switch (progress.state) {
    case "not-started":
      return "Not started";
    case "in-progress":
      return progress.position ? `In progress · card ${progress.position.card} of ${progress.position.of}` : "In progress";
    case "needs-revision":
      return `${progress.learning} still learning`;
    case "known":
      return `All ${progress.total} known`;
    case "studied":
      return `${progress.total - progress.rated} not rated yet`;
  }
}

/** The tag class for a state: text always says it too, so colour is never the only signal. */
export const DECK_STATE_TAG: Readonly<Record<DeckState, string>> = {
  "not-started": "tag",
  "in-progress": "tag tag--accent",
  "needs-revision": "tag tag--navy",
  known: "tag tag--green",
  studied: "tag",
};

export interface FlashcardTotals {
  readonly decks: number;
  /** Decks with at least one rated card or a round under way. */
  readonly started: number;
  readonly cards: number;
  readonly rated: number;
  readonly know: number;
  readonly learning: number;
  readonly sample: boolean;
}

/** Totals over several decks (a subject, or every subject on the Flashcards page). */
export function flashcardTotals(progress: readonly DeckProgress[]): FlashcardTotals {
  return progress.reduce<FlashcardTotals>(
    (sum, entry) => ({
      decks: sum.decks + 1,
      started: sum.started + (entry.state === "not-started" ? 0 : 1),
      cards: sum.cards + entry.total,
      rated: sum.rated + entry.rated,
      know: sum.know + entry.know,
      learning: sum.learning + entry.learning,
      sample: sum.sample || entry.sample,
    }),
    { decks: 0, started: 0, cards: 0, rated: 0, know: 0, learning: 0, sample: false },
  );
}

const DAY = 86_400_000;

/** "today", "yesterday", "3 days ago", "9 Dec": when a deck was last studied, on this device's clock. */
export function studiedWhen(at: number, now: number): string {
  const day = (ms: number) => Math.floor(ms / DAY);
  const days = day(now) - day(at);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  return new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}
