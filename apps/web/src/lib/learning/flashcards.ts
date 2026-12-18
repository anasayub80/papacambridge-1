import { deckRecords, FLASHCARD_ANSWER_MAX, type CardRating, type DeckRecord, type DeckRun } from "./records";

/*
 * Flashcard study logic (Phase 1B.4): pure changes to a deck run and the student's ratings, so the
 * study screen, the topic workspace and tests share one behaviour. "Know" and "Still learning" are
 * the student's own confidence, not mastery; the summary says so.
 */

export interface CardRef {
  readonly id: string;
  readonly subtopicId: string;
}

export interface RunScope {
  readonly subtopicId: string | null;
  readonly only: "all" | "learning";
  readonly shuffled: boolean;
}

/** Fisher–Yates with an injectable random source (tests pass a fixed one). */
export function shuffle<T>(list: readonly T[], random: () => number = Math.random): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** Cards in a scope: a subtopic's, and only those still being learnt when asked. */
export function scopeCards(cards: readonly CardRef[], scope: Pick<RunScope, "subtopicId" | "only">, ratings: Readonly<Record<string, CardRating>>): string[] {
  return cards
    .filter((card) => !scope.subtopicId || card.subtopicId === scope.subtopicId)
    .filter((card) => scope.only === "all" || ratings[card.id] === "learning")
    .map((card) => card.id);
}

export function startRun(cards: readonly CardRef[], scope: RunScope, ratings: Readonly<Record<string, CardRating>>, now: number, random?: () => number): DeckRun {
  const ids = scopeCards(cards, scope, ratings);
  return {
    order: scope.shuffled ? shuffle(ids, random) : ids,
    index: 0,
    flipped: false,
    undo: [],
    subtopicId: scope.subtopicId,
    only: scope.only,
    shuffled: scope.shuffled,
    rated: {},
    startedAt: now,
    finishedAt: ids.length ? null : now,
  };
}

export const currentCard = (run: DeckRun): string | null => run.order[run.index] ?? null;
export const isFinished = (run: DeckRun) => run.finishedAt !== null || run.index >= run.order.length;

export function flip(run: DeckRun): DeckRun {
  return isFinished(run) ? run : { ...run, flipped: !run.flipped };
}

export interface Rated {
  readonly run: DeckRun;
  readonly ratings: Readonly<Record<string, CardRating>>;
}

/** Rates the current card and moves on; the last card finishes the run. */
export function rate(run: DeckRun, ratings: Readonly<Record<string, CardRating>>, rating: CardRating, now: number): Rated {
  const cardId = currentCard(run);
  if (!cardId || isFinished(run)) return { run, ratings };
  const index = run.index + 1;
  return {
    run: {
      ...run,
      index,
      flipped: false,
      undo: [...run.undo, { cardId, index: run.index, previous: ratings[cardId] ?? null }],
      rated: { ...run.rated, [cardId]: rating },
      finishedAt: index >= run.order.length ? now : null,
    },
    ratings: { ...ratings, [cardId]: rating },
  };
}

/** Takes back the last rating: the card returns, unrated, with its earlier rating restored. */
export function undo(run: DeckRun, ratings: Readonly<Record<string, CardRating>>): Rated {
  const last = run.undo[run.undo.length - 1];
  if (!last) return { run, ratings };
  const nextRatings = { ...ratings };
  if (last.previous) nextRatings[last.cardId] = last.previous;
  else delete nextRatings[last.cardId];
  const rated = { ...run.rated };
  delete rated[last.cardId];
  return { run: { ...run, index: last.index, flipped: false, undo: run.undo.slice(0, -1), rated, finishedAt: null }, ratings: nextRatings };
}

/** Keeps (or, when blank, drops) what the student wrote for one card in this round. */
export function writeAnswer(run: DeckRun, cardId: string, text: string): DeckRun {
  const answers = { ...run.answers };
  if (text.trim()) answers[cardId] = text.slice(0, FLASHCARD_ANSWER_MAX);
  else delete answers[cardId];
  return { ...run, answers };
}

/** Back to the previous card to look at it again (its rating stays until changed). */
export function previous(run: DeckRun): DeckRun {
  if (run.index === 0) return run;
  return { ...run, index: run.index - 1, flipped: false, finishedAt: null };
}

/** Forward again, only over cards already rated in this run (unrated cards need a rating). */
export function next(run: DeckRun): DeckRun {
  const id = currentCard(run);
  if (!id || !(id in run.rated)) return run;
  const index = run.index + 1;
  const reachedEnd = index >= run.order.length;
  return { ...run, index, flipped: false, finishedAt: reachedEnd ? (run.finishedAt ?? Date.now()) : null };
}

/** Shuffles the cards not yet reached (or puts them back in deck order). */
export function reshuffle(run: DeckRun, cards: readonly CardRef[], shuffled: boolean, random?: () => number): DeckRun {
  const done = run.order.slice(0, run.index);
  const rest = run.order.slice(run.index);
  const deckOrder = cards.map((card) => card.id).filter((id) => rest.includes(id));
  return { ...run, shuffled, flipped: false, order: [...done, ...(shuffled ? shuffle(rest, random) : deckOrder)] };
}

export interface RunSummary {
  readonly total: number;
  readonly reviewed: number;
  readonly know: number;
  readonly learning: number;
  readonly remaining: number;
}

export function runSummary(run: DeckRun): RunSummary {
  const values = Object.values(run.rated);
  const know = values.filter((value) => value === "know").length;
  return { total: run.order.length, reviewed: values.length, know, learning: values.length - know, remaining: Math.max(0, run.order.length - values.length) };
}

/** Deck-wide counts from the latest ratings (cards no longer in the deck are ignored). */
export function deckCounts(cardIds: readonly string[], ratings: Readonly<Record<string, CardRating>> | undefined) {
  let know = 0;
  let learning = 0;
  for (const id of cardIds) {
    if (ratings?.[id] === "know") know++;
    else if (ratings?.[id] === "learning") learning++;
  }
  return { know, learning, unseen: cardIds.length - know - learning };
}

/* ---------- Writes ---------- */

export interface DeckIdentity {
  readonly id: string;
  readonly version: string;
  readonly subjectKey: string;
  readonly topicId: string;
  readonly title: string;
  readonly href: string;
  readonly total: number;
  /** Where "continue" should reopen a run (its subtopic and Still learning scope). */
  readonly hrefFor?: (run: DeckRun) => string;
}

export function saveDeck(owner: string, deck: DeckIdentity, change: (record: DeckRecord | null) => { run: DeckRun | null; ratings: Readonly<Record<string, CardRating>> }) {
  deckRecords.update(owner, deck.id, (current) => {
    const { run, ratings } = change(current);
    return {
      owner,
      id: deck.id,
      version: deck.version,
      subjectKey: deck.subjectKey,
      topicId: deck.topicId,
      title: deck.title,
      href: run && deck.hrefFor ? deck.hrefFor(run) : deck.href,
      total: deck.total,
      ratings,
      run,
      updatedAt: Date.now(),
      // Sample progress keeps its label while the student goes on (see DeckRecord.sample).
      ...(current?.sample ? { sample: true as const } : {}),
    };
  });
}
