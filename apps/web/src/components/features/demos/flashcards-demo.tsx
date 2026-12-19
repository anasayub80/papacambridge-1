"use client";

import "@/app/content.css";
import "@/app/learn/learn.css";
import "@/app/learn/learning.css";
import "@/app/features/demos/flashcards.css";
import { Meter } from "@/components/learner/parts";
import { answerPart, CardView } from "@/components/learning/flashcards/flashcard-study";
import { AnswerField } from "@/components/learning/questions/answer-field";
import { useMedia } from "@/components/mcq/solver/use-solver-env";
import type { FlashcardsDemoSetup } from "@/data/features/flashcards-demo";
import { currentCard, deckCounts, flip, isFinished, next, previous, rate, reshuffle, runSummary, startRun, undo, writeAnswer, type RunScope } from "@/lib/learning/flashcards";
import type { CardRating, DeckRun } from "@/lib/learning/records";
import { ArrowLeft, ArrowRight, Check, ChevronDown, PencilLine, RotateCcw, RotateCw, Shuffle, Undo2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";

/*
 * The Flashcards page's demonstration (owner brief, 19 Dec 2026, Phase 5: "card flipping and answer
 * revealing"). The study screen's own card (`CardView`: tap or click to flip, drag the flipped card
 * right for Know it or left for Still learning) and its round logic (`lib/learning/flashcards`: flip,
 * rate, undo, previous, next, shuffle, summary), with the screen's controls in its own markup and
 * styles, on six cards of a synthetic sample deck. Differences, all on purpose: the round and the
 * ratings live in this component only (never `pc_flashcards_v1`, saved cards or My Library), so Save
 * card, the note link, the subtopic picker and the topic links are left out; and there are no
 * letter shortcuts or window-wide keys, since the demo sits in a scrolling page. Its keys work only
 * inside it: Tab, Enter and Space on its buttons, and the left and right arrows for previous and next.
 */

type Ratings = Readonly<Record<string, CardRating>>;
interface Round {
  readonly run: DeckRun;
  readonly ratings: Ratings;
}

/** The time, outside render (React Compiler). */
const now = () => Date.now();
const WHOLE_DECK: RunScope = { subtopicId: null, only: "all", shuffled: false };

export default function FlashcardsDemo({ setup }: { setup: FlashcardsDemoSetup }) {
  const refs = useMemo(() => setup.cards.map((card) => ({ id: card.id, subtopicId: card.subtopicId })), [setup.cards]);
  const byId = useMemo(() => new Map(setup.cards.map((card) => [card.id, card] as const)), [setup.cards]);
  const [round, setRound] = useState<Round>(() => ({ run: startRun(refs, WHOLE_DECK, {}, now()), ratings: {} }));
  const [answerOpen, setAnswerOpen] = useState(false);
  const [announce, setAnnounce] = useState("");
  const reducedMotion = useMedia("(prefers-reduced-motion: reduce)");
  const root = useRef<HTMLDivElement>(null);
  const answerBox = useRef<HTMLDivElement>(null);

  const { run, ratings } = round;
  const card = byId.get(currentCard(run) ?? "") ?? null;
  const finished = isFinished(run);
  const summary = runSummary(run);
  const total = run.order.length;
  const ratedHere = card ? (run.rated[card.id] ?? null) : null;
  const written = card ? (run.answers?.[card.id] ?? "") : "";
  const progress = total ? Math.min(run.index, total) / total : 0;

  /** A control that is about to disappear hands focus to the one that replaces it (no window-wide keys here). */
  const focusSoon = (selector: string) =>
    requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true }));

  const start = (scope: RunScope) => {
    const at = now();
    setRound((current) => ({ run: startRun(refs, scope, current.ratings, at), ratings: current.ratings }));
    setAnnounce("New round started.");
  };

  const doFlip = (fromControl = false) => {
    if (finished) return;
    setRound((current) => ({ ...current, run: flip(current.run) }));
    if (fromControl) focusSoon(run.flipped ? ".lfc__show" : ".lfc__rate button");
  };

  const doRate = (rating: CardRating, fromControl = false) => {
    // Rated once the answer has been seen, as on the study screen.
    if (finished || !card || !run.flipped) return;
    const at = now();
    setRound((current) => rate(current.run, current.ratings, rating, at));
    setAnnounce(rating === "know" ? "Marked as know it." : "Marked as still learning.");
    if (fromControl) focusSoon(".lfc__show");
  };

  const doUndo = () => {
    if (!run.undo.length) return;
    setRound((current) => undo(current.run, current.ratings));
    setAnnounce("Last rating undone.");
  };
  const doPrevious = () => run.index > 0 && setRound((current) => ({ ...current, run: previous(current.run) }));
  const doNext = () => setRound((current) => ({ ...current, run: next(current.run) }));
  const doShuffle = () => !finished && setRound((current) => ({ ...current, run: reshuffle(current.run, refs, !current.run.shuffled) }));
  const endNow = () => {
    const at = now();
    setRound((current) => ({ ...current, run: { ...current.run, finishedAt: at } }));
  };
  const doAnswer = (cardId: string, text: string) => setRound((current) => ({ ...current, run: writeAnswer(current.run, cardId, text) }));
  const toggleAnswer = () => {
    const open = !answerOpen;
    setAnswerOpen(open);
    if (open) requestAnimationFrame(() => answerBox.current?.querySelector("textarea")?.focus());
  };

  /** Start again: a new round on the whole deck, every rating and answer cleared. */
  const reset = () => {
    setRound({ run: startRun(refs, WHOLE_DECK, {}, now()), ratings: {} });
    setAnswerOpen(false);
    setAnnounce("Started again. Every rating cleared.");
  };

  // The study screen's arrow keys, inside the demo only (never on the page around it).
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
    if (event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable='true']")) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      doPrevious();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      doNext();
    }
  };

  const learningLeft = refs.filter((ref) => ratings[ref.id] === "learning").length;

  return (
    <div className="fl-fc" ref={root} onKeyDown={onKeyDown}>
      <div className="fl-fc__bar">
        <p className="fl-fc__title">
          <span>{setup.title}</span>
          <small>
            {setup.detail}
            {run.only === "learning" ? " · Still learning only" : ""}
          </small>
        </p>
        <span className="tag tag--amber">Synthetic sample</span>
        <button type="button" className="btn btn--sm btn--neutral fl-fc__reset" onClick={reset}>
          <RotateCcw width={16} height={16} strokeWidth={2} aria-hidden="true" />
          Start again
        </button>
      </div>

      <div className="lfc__main">
        <div className="lfc__controls">
          <button
            type="button"
            className="lpa__tool"
            aria-pressed={run.only === "learning"}
            onClick={() => start({ subtopicId: null, only: run.only === "learning" ? "all" : "learning", shuffled: run.shuffled })}
          >
            Still learning only
          </button>
          <button type="button" className="lpa__tool" aria-pressed={run.shuffled} disabled={finished} onClick={doShuffle}>
            <Shuffle width={16} height={16} strokeWidth={2} aria-hidden="true" />
            Shuffle
          </button>
          {!finished ? <span className="fl-fc__count pc-tabular">{`Card ${run.index + 1} of ${total}`}</span> : null}
        </div>

        <Meter value={finished ? 1 : progress} label={`${Math.min(run.index, total)} of ${total} cards rated in this round`} />

        <p className="sr-only" role="status" aria-live="polite">
          {announce}
        </p>

        {finished ? (
          <RoundSummary
            run={run}
            counts={deckCounts(
              refs.map((ref) => ref.id),
              ratings,
            )}
            learningLeft={learningLeft}
            onAgain={() => start({ subtopicId: null, only: "all", shuffled: run.shuffled })}
            onLearning={() => start({ subtopicId: null, only: "learning", shuffled: run.shuffled })}
            onUndo={run.undo.length ? doUndo : null}
          />
        ) : card ? (
          <>
            <CardView key={card.id} card={card} flipped={run.flipped} reducedMotion={reducedMotion} onFlip={() => doFlip()} onRate={(rating) => doRate(rating)} rated={ratedHere} />
            {!run.flipped ? (
              <div className="lfc-answer">
                <button type="button" className="lfc__link lfc-answer__toggle" aria-expanded={answerOpen} aria-controls="fl-fc-answer-box" onClick={toggleAnswer}>
                  <PencilLine width={16} height={16} strokeWidth={2} aria-hidden="true" />
                  Write your answer first
                  <ChevronDown className="lfc-answer__chev" width={16} height={16} strokeWidth={2} aria-hidden="true" />
                </button>
                {answerOpen ? (
                  <div className="lfc-answer__box" id="fl-fc-answer-box" ref={answerBox}>
                    <AnswerField key={card.id} part={answerPart(card.id)} value={written} readOnly={false} label="Your answer to this card" onCommit={(text) => doAnswer(card.id, text)} />
                    <p className="lfc-answer__hint">Optional and not marked. Show the answer to compare, then say how sure you were.</p>
                  </div>
                ) : null}
              </div>
            ) : written ? (
              <section className="lfc-answer lfc-answer--mine" aria-label="Your answer">
                <p className="lfc-answer__label">Your answer</p>
                <p className="lfc-answer__text">{written}</p>
              </section>
            ) : null}
            <div className="lfc__actions">
              {!run.flipped ? (
                <button type="button" className="btn btn--primary btn--md lfc__show" onClick={() => doFlip(true)}>
                  <RotateCw width={18} height={18} strokeWidth={2} aria-hidden="true" />
                  Show answer
                </button>
              ) : (
                <div className="lfc__rate" role="group" aria-label="How well do you know this card?">
                  <button type="button" className="lfc__btn" data-rating="learning" aria-pressed={ratedHere === "learning"} onClick={() => doRate("learning", true)}>
                    <RotateCcw width={18} height={18} strokeWidth={2} aria-hidden="true" />
                    Still learning
                  </button>
                  <button type="button" className="lfc__btn" data-rating="know" aria-pressed={ratedHere === "know"} onClick={() => doRate("know", true)}>
                    <Check width={18} height={18} strokeWidth={2.2} aria-hidden="true" />
                    Know it
                  </button>
                </div>
              )}
              {run.flipped ? (
                <button type="button" className="lfc__link" onClick={() => doFlip(true)}>
                  Show the question again
                </button>
              ) : null}
            </div>

            <div className="lfc__nav">
              <button type="button" className="btn btn--neutral btn--sm" disabled={run.index === 0} onClick={doPrevious}>
                <ArrowLeft width={16} height={16} strokeWidth={2} aria-hidden="true" />
                Previous
              </button>
              <button type="button" className="btn btn--neutral btn--sm" disabled={!run.undo.length} onClick={doUndo}>
                <Undo2 width={16} height={16} strokeWidth={2} aria-hidden="true" />
                Undo
              </button>
              {ratedHere ? (
                <button type="button" className="btn btn--neutral btn--sm" onClick={doNext}>
                  Next
                  <ArrowRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
                </button>
              ) : null}
            </div>

            <div className="lfc__foot">
              <p className="lfc__tally pc-tabular">
                This round: {summary.know} know it · {summary.learning} still learning · {summary.remaining} to go
              </p>
              <button type="button" className="lfc__link" onClick={endNow}>
                End this round
              </button>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}

/** The end of a round, as on the study screen, without its links into the learner area. */
function RoundSummary({
  run,
  counts,
  learningLeft,
  onAgain,
  onLearning,
  onUndo,
}: {
  run: DeckRun;
  counts: { know: number; learning: number; unseen: number };
  learningLeft: number;
  onAgain: () => void;
  onLearning: () => void;
  onUndo: (() => void) | null;
}) {
  const summary = runSummary(run);
  const heading = useRef<HTMLHeadingElement>(null);
  // The round just ended from a control that is gone now: the heading takes focus, without scrolling.
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  if (!run.order.length) {
    return (
      <section className="lfc-sum" aria-labelledby="fl-fc-sum">
        <h3 id="fl-fc-sum" ref={heading} tabIndex={-1}>
          No cards marked Still learning
        </h3>
        <p className="lfc-sum__note">Nothing in this deck is marked Still learning right now.</p>
        <div className="ph__ctas">
          <button type="button" className="btn btn--primary btn--sm" onClick={onAgain}>
            Study all cards
          </button>
        </div>
      </section>
    );
  }
  return (
    <section className="lfc-sum" aria-labelledby="fl-fc-sum">
      <h3 id="fl-fc-sum" ref={heading} tabIndex={-1}>
        Round complete
      </h3>
      <dl className="lpw-sum__facts">
        <div>
          <dt>Reviewed</dt>
          <dd className="pc-tabular">{summary.reviewed}</dd>
        </div>
        <div>
          <dt>Know it</dt>
          <dd className="pc-tabular">{summary.know}</dd>
        </div>
        <div>
          <dt>Still learning</dt>
          <dd className="pc-tabular">{summary.learning}</dd>
        </div>
        <div>
          <dt>Not reached</dt>
          <dd className="pc-tabular">{summary.remaining}</dd>
        </div>
      </dl>
      <p className="lfc-sum__note">
        Whole deck so far: {counts.know} know it · {counts.learning} still learning · {counts.unseen} not rated. These are how sure you felt, not a mastery score.
      </p>
      <div className="ph__ctas">
        {learningLeft ? (
          <button type="button" className="btn btn--primary btn--sm" onClick={onLearning}>
            Practise the {learningLeft} still learning
          </button>
        ) : null}
        <button type="button" className={`btn btn--sm ${learningLeft ? "btn--neutral" : "btn--primary"}`} onClick={onAgain}>
          Review all again
        </button>
      </div>
      {onUndo ? (
        <button type="button" className="lfc__link" onClick={onUndo}>
          <Undo2 width={16} height={16} strokeWidth={2} aria-hidden="true" />
          Undo the last rating
        </button>
      ) : null}
    </section>
  );
}
