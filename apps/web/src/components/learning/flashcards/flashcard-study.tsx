"use client";

import { ThemeToggle } from "@/components/header/theme-toggle";
import { Meter } from "@/components/learner/parts";
import { ContentSkeleton } from "@/components/learner/session-gate";
import { useMedia } from "@/components/mcq/solver/use-solver-env";
import { FilterSelect } from "@/components/papers/filter-select";
import { AnswerField } from "@/components/learning/questions/answer-field";
import { FLASHCARD_KIND_LABELS, type Flashcard, type FlashcardDeck, type QuestionPart } from "@/data/learning/model";
import { inlineToText } from "@/data/learning/text";
import {
  currentCard,
  deckCounts,
  flip,
  isFinished,
  next,
  previous,
  rate,
  reshuffle,
  runSummary,
  saveDeck,
  startRun,
  undo,
  writeAnswer,
  type DeckIdentity,
  type RunScope,
} from "@/lib/learning/flashcards";
import { deckRecords, useOwnedRecords, type CardRating, type DeckRun } from "@/lib/learning/records";
import { toggleSavedLearning, useSavedIds } from "@/lib/learning/saved";
import { useMcqOwner } from "@/lib/mcq/attempt-store";
import { returnLabel, safeReturnPath } from "@/lib/pro-links";
import { useHydrated } from "@/lib/tab-store";
import { ArrowLeft, ArrowRight, Bookmark, BookmarkCheck, Check, ChevronDown, Keyboard, NotebookText, PencilLine, RotateCcw, RotateCw, Shuffle, Undo2 } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { FlashcardFaceView } from "../content/blocks";

/*
 * Flashcard study (Phase 1B.4, proposed Free): one card at a time. Flip it (click or tap the card,
 * the Show answer button, Space or Enter), then say whether you know it: buttons, K and L, or
 * drag the flipped card right (Know it) or left (Still learning), which always shows the outcome
 * in words. Previous, Undo, Shuffle and Restart; the run, position and ratings stay in this tab
 * (`pc_flashcards_v1`). Know / Still learning are the student's confidence, not a mastery score.
 */

export interface FlashcardContext {
  readonly subjectKey: string;
  readonly subjectLabel: string;
  readonly boardCode: string;
  readonly qualificationName: string;
  readonly topicId: string;
  readonly topicName: string;
  readonly subtopics: readonly { readonly id: string; readonly slug: string; readonly name: string }[];
  /** The topic workspace (Notes view, the default way back). */
  readonly topicHref: string;
  /** The whole revision note, for "#n-<section>" links. */
  readonly noteHref: string;
  /** The note's section ids: a card links to its section only when the topic has a note with it (demo decks have none). */
  readonly noteSections: readonly string[];
  /** The subject's decks, one per topic, with the student's progress (17 Dec 2026). */
  readonly decksHref: string;
  /** The topic's questions view, by subtopic slug ("" for the whole topic). */
  readonly questionsHref: Readonly<Record<string, string>>;
  /** This screen without parameters. */
  readonly deckHref: string;
}

const DRAG_START = 10;
/** The time, outside render (React Compiler). */
const now = () => Date.now();
const FLY_MS = 220;

const scopeKey = (scope: Pick<RunScope, "subtopicId" | "only">) => `${scope.subtopicId ?? ""}|${scope.only}`;
const runScope = (run: DeckRun) => ({ subtopicId: run.subtopicId, only: run.only });

export function FlashcardStudy({ context, deck }: { context: FlashcardContext; deck: FlashcardDeck | null }) {
  const params = useSearchParams();
  const from = safeReturnPath(params.get("from")) ?? context.topicHref;
  const hydrated = useHydrated();
  if (!hydrated) return <ContentSkeleton label="Opening your flashcards" />;
  if (!deck || !deck.cards.length) {
    return (
      <div className="lpw-state">
        <h1 className="lgate__title">No flashcards for {context.topicName} yet</h1>
        <p>The prototype has sample decks for some topics only. Notes, questions and past papers for this topic are in the topic workspace.</p>
        <div className="lpw-state__actions">
          <Link className="btn btn--primary btn--md" href={from}>
            <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
            {returnLabel(from)}
          </Link>
          <Link className="btn btn--neutral btn--md" href={context.decksHref}>
            {context.subjectLabel} flashcards
          </Link>
        </div>
      </div>
    );
  }
  return <Study context={context} deck={deck} from={from} />;
}

function Study({ context, deck, from }: { context: FlashcardContext; deck: FlashcardDeck; from: string }) {
  const params = useSearchParams();
  const pathname = usePathname() ?? context.deckHref;
  const router = useRouter();
  const { owner } = useMcqOwner();
  const reducedMotion = useMedia("(prefers-reduced-motion: reduce)");
  const record = useOwnedRecords(deckRecords, owner).find((item) => item.id === deck.id) ?? null;
  const savedCards = useSavedIds(owner, "flashcard");
  const [showKeys, setShowKeys] = useState(false);
  const [announce, setAnnounce] = useState("");
  // The optional answer box (owner, 17 Dec 2026): closed until asked for, then open for every card.
  const [answerOpen, setAnswerOpen] = useState(false);
  const answerBox = useRef<HTMLDivElement>(null);
  const cards = deck.cards;
  const refs = cards.map((card) => ({ id: card.id, subtopicId: card.subtopicId }));
  const byId = new Map(cards.map((card) => [card.id, card] as const));
  const ratings = record?.ratings ?? {};
  const run = record?.run ?? null;

  const subParam = params.get("sub");
  const urlScope: RunScope = {
    subtopicId: context.subtopics.find((entry) => entry.slug === subParam || entry.id === subParam)?.id ?? null,
    only: params.get("only") === "learning" ? "learning" : "all",
    shuffled: run?.shuffled ?? false,
  };
  const identity: DeckIdentity = {
    id: deck.id,
    version: deck.version,
    subjectKey: context.subjectKey,
    topicId: context.topicId,
    title: `${context.topicName} flashcards`,
    href: context.deckHref,
    total: cards.length,
    hrefFor: (r) => {
      const search = new URLSearchParams();
      const sub = context.subtopics.find((entry) => entry.id === r.subtopicId)?.slug;
      if (sub) search.set("sub", sub);
      if (r.only === "learning") search.set("only", "learning");
      const query = search.toString();
      return query ? `${context.deckHref}?${query}` : context.deckHref;
    },
  };

  const write = (change: (run: DeckRun | null, ratings: Readonly<Record<string, CardRating>>) => { run: DeckRun | null; ratings: Readonly<Record<string, CardRating>> }) =>
    saveDeck(owner, identity, (current) => change(current?.run ?? null, current?.ratings ?? {}));

  const start = (scope: RunScope) => {
    write((_, current) => ({ run: startRun(refs, scope, current, now()), ratings: current }));
    const search = new URLSearchParams(params.toString());
    // "round=new" asks for a new round once (from the subject's deck list), never again on reload.
    search.delete("round");
    const sub = context.subtopics.find((entry) => entry.id === scope.subtopicId)?.slug;
    if (sub) search.set("sub", sub);
    else search.delete("sub");
    if (scope.only === "learning") search.set("only", "learning");
    else search.delete("only");
    const query = search.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    setAnnounce("New round started.");
  };

  // On arrival: resume the run for the scope in the address, or start one ("round=new": always a new one).
  const decided = useRef(false);
  useEffect(() => {
    if (decided.current) return;
    decided.current = true;
    if (params.get("round") === "new") {
      // A new round on the address's scope; the request leaves the address so a reload resumes it.
      write((_, current) => ({ run: startRun(refs, urlScope, current, now()), ratings: current }));
      const search = new URLSearchParams(params.toString());
      search.delete("round");
      const query = search.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
      return;
    }
    if (!run || scopeKey(runScope(run)) !== scopeKey(urlScope)) {
      write((_, current) => ({ run: startRun(refs, urlScope, current, now()), ratings: current }));
    }
    // Decided once per visit; later changes come from the controls on this screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const card = run ? byId.get(currentCard(run) ?? "") ?? null : null;
  const finished = run ? isFinished(run) : false;
  const summary = run ? runSummary(run) : null;
  const counts = deckCounts(
    cards.map((entry) => entry.id),
    ratings,
  );
  const scopeName = context.subtopics.find((entry) => entry.id === run?.subtopicId)?.name ?? "Whole topic";

  const doFlip = () => run && !finished && write((r, current) => ({ run: r ? flip(r) : r, ratings: current }));
  const doRate = (rating: CardRating) => {
    // Rated once the answer has been seen (buttons, K / L and the swipe all follow the flip).
    if (!run || finished || !card || !run.flipped) return;
    write((r, current) => (r ? rate(r, current, rating, now()) : { run: r, ratings: current }));
    setAnnounce(rating === "know" ? "Marked as know it." : "Marked as still learning.");
  };
  const doUndo = () => {
    if (!run?.undo.length) return;
    write((r, current) => (r ? undo(r, current) : { run: r, ratings: current }));
    setAnnounce("Last rating undone.");
  };
  const doPrevious = () => run && run.index > 0 && write((r, current) => ({ run: r ? previous(r) : r, ratings: current }));
  const doNext = () => run && write((r, current) => ({ run: r ? next(r) : r, ratings: current }));
  const doShuffle = () =>
    run &&
    write((r, current) => ({
      run: r ? reshuffle(r, refs, !r.shuffled) : r,
      ratings: current,
    }));
  const endNow = () => run && write((r, current) => ({ run: r ? { ...r, finishedAt: now() } : r, ratings: current }));
  // Saved on a pause in typing and when the box loses focus (revealing the card blurs it first).
  const doAnswer = (cardId: string, text: string) => write((r, current) => ({ run: r ? writeAnswer(r, cardId, text) : r, ratings: current }));
  const toggleAnswer = () => {
    const open = !answerOpen;
    setAnswerOpen(open);
    if (open) requestAnimationFrame(() => answerBox.current?.querySelector("textarea")?.focus());
  };

  // Shortcuts: Space/Enter flip, K know, L still learning, ← or P previous, → next (rated cards), U undo.
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest("input, textarea, select, [contenteditable='true'], [role='listbox'], [role='dialog'], [role='combobox']")) return;
    const onControl = Boolean(target?.closest("button, a, summary"));
    const key = event.key.toLowerCase();
    if ((key === " " || key === "enter") && !onControl) {
      event.preventDefault();
      doFlip();
    } else if (key === "k") doRate("know");
    else if (key === "l") doRate("learning");
    else if (key === "arrowleft" || key === "p") doPrevious();
    else if (key === "arrowright") doNext();
    else if (key === "u") doUndo();
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKey(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  const progress = run && run.order.length ? Math.min(run.index, run.order.length) / run.order.length : 0;
  const ratedHere = card && run ? (run.rated[card.id] ?? null) : null;
  const written = card && run ? (run.answers?.[card.id] ?? "") : "";
  const subSlug = context.subtopics.find((entry) => entry.id === run?.subtopicId)?.slug ?? "";
  const questionsHref = context.questionsHref[subSlug] ?? context.questionsHref[""]!;

  return (
    <div className="lfc">
      <header className="lpw__bar">
        <Link className="lpw__back" href={from}>
          <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
          <span className="lpw__back-text">{returnLabel(from)}</span>
        </Link>
        <div className="lpw__title">
          <h1>{context.topicName} flashcards</h1>
          <p>
            {context.subjectLabel} · {scopeName}
            {run?.only === "learning" ? " · Still learning only" : ""}
          </p>
        </div>
        {run && !finished ? (
          <span className="lpw__count pc-tabular" aria-label={`Card ${run.index + 1} of ${run.order.length}`}>
            {run.index + 1} / {run.order.length}
          </span>
        ) : null}
        <ThemeToggle />
      </header>

      <div className="lfc__main">
        <div className="lfc__controls">
          <FilterSelect
            label="Cards from"
            allLabel={`Whole topic (${cards.length})`}
            value={run?.subtopicId ?? undefined}
            options={context.subtopics
              .map((entry) => ({ value: entry.id, label: `${entry.name} (${cards.filter((c) => c.subtopicId === entry.id).length})` }))
              .filter((option) => !option.label.endsWith("(0)"))}
            onChange={(value) => start({ subtopicId: value ?? null, only: run?.only ?? "all", shuffled: run?.shuffled ?? false })}
          />
          <button
            type="button"
            className="lpa__tool"
            aria-pressed={run?.only === "learning"}
            onClick={() => start({ subtopicId: run?.subtopicId ?? null, only: run?.only === "learning" ? "all" : "learning", shuffled: run?.shuffled ?? false })}
          >
            Still learning only
          </button>
          <button type="button" className="lpa__tool" aria-pressed={run?.shuffled ?? false} disabled={!run || finished} onClick={doShuffle}>
            <Shuffle width={16} height={16} strokeWidth={2} aria-hidden="true" />
            Shuffle
          </button>
          <button type="button" className="lpa__tool" onClick={() => start({ subtopicId: run?.subtopicId ?? null, only: run?.only ?? "all", shuffled: run?.shuffled ?? false })}>
            <RotateCcw width={16} height={16} strokeWidth={2} aria-hidden="true" />
            Restart
          </button>
        </div>

        <Meter value={finished ? 1 : progress} label={run ? `${Math.min(run.index, run.order.length)} of ${run.order.length} cards rated in this round` : "Starting"} />

        <p className="sr-only" role="status" aria-live="polite">
          {announce}
        </p>

        {!run ? (
          <ContentSkeleton label="Shuffling your cards" />
        ) : finished ? (
          <Summary
            run={run}
            scopeName={scopeName}
            counts={counts}
            onAgain={() => start({ subtopicId: run.subtopicId, only: "all", shuffled: run.shuffled })}
            onLearning={() => start({ subtopicId: run.subtopicId, only: "learning", shuffled: run.shuffled })}
            onUndo={run.undo.length ? doUndo : null}
            learningInScope={refs.filter((ref) => (!run.subtopicId || ref.subtopicId === run.subtopicId) && ratings[ref.id] === "learning").length}
            from={from}
            questionsHref={questionsHref}
            decksHref={context.decksHref}
            subjectLabel={context.subjectLabel}
            empty={!run.order.length}
          />
        ) : card ? (
          <>
            <CardView
              key={card.id}
              card={card}
              flipped={run.flipped}
              reducedMotion={reducedMotion}
              onFlip={doFlip}
              onRate={doRate}
              rated={ratedHere}
            />
            {!run.flipped ? (
              <div className="lfc-answer">
                <button type="button" className="lfc__link lfc-answer__toggle" aria-expanded={answerOpen} aria-controls="lfc-answer-box" onClick={toggleAnswer}>
                  <PencilLine width={16} height={16} strokeWidth={2} aria-hidden="true" />
                  Write your answer first
                  <ChevronDown className="lfc-answer__chev" width={16} height={16} strokeWidth={2} aria-hidden="true" />
                </button>
                {answerOpen ? (
                  <div className="lfc-answer__box" id="lfc-answer-box" ref={answerBox}>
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
                <button type="button" className="btn btn--primary btn--md lfc__show" onClick={doFlip}>
                  <RotateCw width={18} height={18} strokeWidth={2} aria-hidden="true" />
                  Show answer
                </button>
              ) : (
                <div className="lfc__rate" role="group" aria-label="How well do you know this card?">
                  <button type="button" className="lfc__btn" data-rating="learning" aria-pressed={ratedHere === "learning"} onClick={() => doRate("learning")}>
                    <RotateCcw width={18} height={18} strokeWidth={2} aria-hidden="true" />
                    Still learning
                    <kbd aria-hidden="true">L</kbd>
                  </button>
                  <button type="button" className="lfc__btn" data-rating="know" aria-pressed={ratedHere === "know"} onClick={() => doRate("know")}>
                    <Check width={18} height={18} strokeWidth={2.2} aria-hidden="true" />
                    Know it
                    <kbd aria-hidden="true">K</kbd>
                  </button>
                </div>
              )}
              {run.flipped ? (
                <button type="button" className="lfc__link" onClick={doFlip}>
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
              <span className="lfc__nav-gap" />
              <button
                type="button"
                className="mq-ibtn"
                aria-pressed={savedCards.has(card.id)}
                aria-label={savedCards.has(card.id) ? "Saved card" : "Save card"}
                title={savedCards.has(card.id) ? "Saved to My Library" : "Save card"}
                onClick={() =>
                  toggleSavedLearning({
                    owner,
                    kind: "flashcard",
                    itemId: card.id,
                    subjectKey: context.subjectKey,
                    topicId: context.topicId,
                    subtopicId: card.subtopicId,
                    title: inlineToText(card.front.c),
                    boardCode: context.boardCode,
                    context: `${context.qualificationName} · ${context.subjectLabel}`,
                    category: "Flashcard",
                    href: context.deckHref,
                  })
                }
              >
                {savedCards.has(card.id) ? <BookmarkCheck width={18} height={18} strokeWidth={2} aria-hidden="true" /> : <Bookmark width={18} height={18} strokeWidth={2} aria-hidden="true" />}
              </button>
              {card.noteSection && context.noteSections.includes(card.noteSection) ? (
                <Link className="lfc__link" href={`${context.noteHref}#n-${card.noteSection}`}>
                  <NotebookText width={16} height={16} strokeWidth={2} aria-hidden="true" />
                  Open in the note
                </Link>
              ) : null}
            </div>

            <div className="lfc__foot">
              <p className="lfc__tally pc-tabular">
                This round: {summary!.know} know it · {summary!.learning} still learning · {summary!.remaining} to go
              </p>
              <button type="button" className="lfc__link" onClick={endNow}>
                End this round
              </button>
              <button type="button" className="lfc__link" aria-expanded={showKeys} onClick={() => setShowKeys(!showKeys)}>
                <Keyboard width={16} height={16} strokeWidth={2} aria-hidden="true" />
                Keyboard shortcuts
              </button>
            </div>
            {showKeys ? (
              <dl className="lfc__keys">
                <div>
                  <dt>Space or Enter</dt>
                  <dd>Flip the card</dd>
                </div>
                <div>
                  <dt>K</dt>
                  <dd>Know it</dd>
                </div>
                <div>
                  <dt>L</dt>
                  <dd>Still learning</dd>
                </div>
                <div>
                  <dt>← or P</dt>
                  <dd>Previous card</dd>
                </div>
                <div>
                  <dt>→</dt>
                  <dd>Next (cards already rated)</dd>
                </div>
                <div>
                  <dt>U</dt>
                  <dd>Undo the last rating</dd>
                </div>
              </dl>
            ) : null}
          </>
        ) : null}

        <p className="lfc__note">
          Sample cards: original synthetic content for the prototype. Know it and Still learning are how sure you felt, not a measure of mastery. Ratings and anything you write stay in this tab.
        </p>
      </div>
    </div>
  );
}

/** The answer box is the topic questions' text field, two lines to start, with its typing tools. */
export const answerPart = (cardId: string): QuestionPart => ({ id: cardId, label: "", stem: [], marks: 0, response: "text", lines: 2 });

/** One card: tap or click to flip, drag the flipped card to rate it. Exported for the Flashcards landing page's demo. */
export function CardView({
  card,
  flipped,
  reducedMotion,
  onFlip,
  onRate,
  rated,
}: {
  card: Flashcard;
  flipped: boolean;
  reducedMotion: boolean;
  onFlip: () => void;
  onRate: (rating: CardRating) => void;
  rated: CardRating | null;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; dx: number; active: boolean } | null>(null);
  const suppress = useRef(false);
  const flying = useRef(false);
  const [hint, setHint] = useState<{ rating: CardRating; p: number } | null>(null);
  const threshold = () => Math.max(64, Math.min(140, (wrap.current?.offsetWidth ?? 0) * 0.28));

  const paint = (dx: number) => {
    const el = wrap.current;
    if (!el) return;
    el.style.transition = "none";
    el.style.transform = `translateX(${dx}px) rotate(${reducedMotion ? 0 : Math.max(-7, Math.min(7, dx * 0.03))}deg)`;
    setHint(dx === 0 ? null : { rating: dx > 0 ? "know" : "learning", p: Math.min(1, Math.abs(dx) / threshold()) });
  };
  const settle = () => {
    const el = wrap.current;
    if (!el) return;
    el.style.transition = "";
    el.style.transform = "";
    el.style.opacity = "";
    setHint(null);
  };
  const fly = (rating: CardRating) => {
    const el = wrap.current;
    if (!el || flying.current) return;
    if (reducedMotion) {
      settle();
      onRate(rating);
      return;
    }
    flying.current = true;
    const direction = rating === "know" ? 1 : -1;
    el.style.transition = `transform ${FLY_MS}ms cubic-bezier(.4, 0, 1, 1), opacity ${FLY_MS}ms linear`;
    el.style.transform = `translateX(${direction * (el.offsetWidth + 160)}px) rotate(${direction * 12}deg)`;
    el.style.opacity = "0";
    window.setTimeout(() => {
      flying.current = false;
      onRate(rating);
    }, FLY_MS);
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    suppress.current = false;
    if (!flipped || flying.current || !event.isPrimary || (event.pointerType === "mouse" && event.button !== 0)) return;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, active: false };
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    const dx = event.clientX - d.x;
    const dy = event.clientY - d.y;
    if (!d.active) {
      if (Math.abs(dy) > DRAG_START && Math.abs(dy) >= Math.abs(dx)) {
        drag.current = null;
        return;
      }
      if (Math.abs(dx) < DRAG_START) return;
      d.active = true;
      try {
        wrap.current?.setPointerCapture(event.pointerId);
      } catch {
        /* optional */
      }
      window.getSelection()?.removeAllRanges();
    }
    d.dx = dx;
    paint(dx);
  };
  const onPointerEnd = (event: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    drag.current = null;
    if (!d.active) return;
    suppress.current = true;
    if (!cancelled && Math.abs(d.dx) >= threshold()) fly(d.dx > 0 ? "know" : "learning");
    else settle();
  };

  const kind = FLASHCARD_KIND_LABELS[card.kind];
  return (
    <div className="lfc-stage" data-motion={reducedMotion ? "reduced" : undefined}>
      {hint ? (
        <p className="lfc-stage__hint" data-rating={hint.rating} style={{ opacity: hint.p }} aria-hidden="true">
          {hint.rating === "know" ? (
            <>
              <Check width={18} height={18} strokeWidth={2.4} />
              Know it
            </>
          ) : (
            <>
              <RotateCcw width={18} height={18} strokeWidth={2.4} />
              Still learning
            </>
          )}
        </p>
      ) : null}
      <div
        ref={wrap}
        className="lfc-card"
        data-flipped={flipped ? "" : undefined}
        data-swipe={flipped ? "" : undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(event) => onPointerEnd(event, false)}
        onPointerCancel={(event) => onPointerEnd(event, true)}
        onClick={() => {
          if (suppress.current) {
            suppress.current = false;
            return;
          }
          onFlip();
        }}
      >
        <div className="lfc-card__inner">
          <section className="lfc-face" data-side="front" aria-label="Question side" inert={flipped || undefined}>
            <p className="lfc-face__kind">{kind}</p>
            <FlashcardFaceView face={card.front} />
            <p className="lfc-face__tap" aria-hidden="true">
              Tap the card to flip it
            </p>
          </section>
          <section className="lfc-face" data-side="back" aria-label="Answer side" inert={!flipped || undefined}>
            <p className="lfc-face__kind">
              Answer{rated ? ` · you said ${rated === "know" ? "Know it" : "Still learning"}` : ""}
            </p>
            <FlashcardFaceView face={card.back} />
            <p className="lfc-face__tap" aria-hidden="true">
              Drag right for Know it, left for Still learning, or use the buttons
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

function Summary({
  run,
  scopeName,
  counts,
  onAgain,
  onLearning,
  onUndo,
  learningInScope,
  from,
  questionsHref,
  decksHref,
  subjectLabel,
  empty,
}: {
  run: DeckRun;
  scopeName: string;
  counts: { know: number; learning: number; unseen: number };
  onAgain: () => void;
  onLearning: () => void;
  onUndo: (() => void) | null;
  learningInScope: number;
  from: string;
  questionsHref: string;
  decksHref: string;
  subjectLabel: string;
  empty: boolean;
}) {
  const summary = runSummary(run);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  if (empty) {
    return (
      <section className="lfc-sum" aria-labelledby="lfc-sum-h">
        <h2 id="lfc-sum-h" ref={heading} tabIndex={-1}>
          {run.only === "learning" ? "No cards marked Still learning" : "No cards here"}
        </h2>
        <p className="lfc-sum__note">{run.only === "learning" ? `Nothing in ${scopeName} is marked Still learning right now.` : "This part of the topic has no cards yet."}</p>
        <div className="ph__ctas">
          <button type="button" className="btn btn--primary btn--sm" onClick={onAgain}>
            Study all cards
          </button>
          <Link className="btn btn--neutral btn--sm" href={from}>
            {returnLabel(from)}
          </Link>
        </div>
      </section>
    );
  }
  return (
    <section className="lfc-sum" aria-labelledby="lfc-sum-h">
      <h2 id="lfc-sum-h" ref={heading} tabIndex={-1}>
        Round complete
      </h2>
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
        {learningInScope ? (
          <button type="button" className="btn btn--primary btn--sm" onClick={onLearning}>
            Practise the {learningInScope} still learning
          </button>
        ) : null}
        <button type="button" className={`btn btn--sm ${learningInScope ? "btn--neutral" : "btn--primary"}`} onClick={onAgain}>
          Review all again
        </button>
        <Link className="btn btn--neutral btn--sm" href={questionsHref}>
          Continue to questions
        </Link>
        {from.split("?")[0] !== decksHref ? (
          <Link className="btn btn--neutral btn--sm" href={decksHref}>
            All {subjectLabel} flashcards
          </Link>
        ) : null}
        <Link className="btn btn--neutral btn--sm" href={from}>
          {returnLabel(from)}
        </Link>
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
