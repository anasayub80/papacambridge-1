"use client";

import "@/app/content.css";
import "@/app/boards/[board]/[qualification]/[subject]/past-papers/[item]/workspace.css";
import "@/app/mcq/[board]/[qualification]/[subject]/solve/solver.css";
import { Navigator, questionState } from "@/components/mcq/solver/panels";
import { QuestionCard, type QuestionLinks } from "@/components/mcq/solver/question-card";
import type { ToolSettings } from "@/components/workspace/annotations/annotation-layer";
import { forgetMemoryAnnotations, MEMORY_KEY_PREFIX } from "@/components/workspace/annotations/store";
import type { McqDemoSetup } from "@/data/features/mcq-demo";
import { loadPaperContent } from "@/data/mcq/loaders";
import type { McqKey, McqQuestion } from "@/data/mcq/model";
import { checkAnswer, clearAnswer, isSettled, moveTo, revealAnswer, selectAnswer, setNote, toggleFlag, toggleStrike, tryAgain } from "@/lib/mcq/actions";
import { createAttempt, GUEST, nextUnanswered, type McqAttempt } from "@/lib/mcq/attempt";
import { Skeleton } from "@papacambridge/ui";
import { ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";

/** Rough work and drawings stay in memory: never written to the browser's storage. */
const INK_PREFIX = `${MEMORY_KEY_PREFIX}feature-demo/mcq/`;

/*
 * The MCQ Solver page's demonstration (owner brief, 19 Dec 2026, Phase 5: "question selection,
 * answering and feedback"). It is the solver itself, not a copy: the solver's `QuestionCard` (options
 * with A–D, strike-through, flags, Check answer, Try again, Flash Reveal, the explanation and rough
 * work) and its `Navigator`, driven by the solver's own attempt actions and marking adapter, on the
 * first questions of a synthetic sample paper. Differences, all on purpose: the attempt lives in this
 * component only (never the attempt store: no history, mistakes, progress or My Library), Save and
 * "Show in the paper" are left out, and the study assistant (a premium tool) is not offered.
 */

const SHEET_WIDTH = 360;
/** The card's padding and border on each side (solver.css `.mqq`), as the solver measures it. */
const CARD_CHROME = 17;
const MAX_FIT = 1.25;
const NO_INK: ToolSettings = { tool: null, color: "blue", width: 0 };
const NO_SAVED: ReadonlySet<string> = new Set();

type Load = { status: "loading" } | { status: "error" } | { status: "ready"; questions: readonly McqQuestion[]; contentVersion: string };

function newAttempt(setup: McqDemoSetup, questions: readonly McqQuestion[], contentVersion: string): McqAttempt {
  return createAttempt(
    {
      owner: GUEST,
      subjectKey: setup.subjectKey,
      title: setup.title,
      source: { kind: "paper", paperId: setup.paperId },
      paperId: setup.paperId,
      contentVersion,
      questionIds: questions.map((question) => question.id),
      mode: "practice",
    },
    Date.now(),
  );
}

export default function McqSolverDemo({ setup }: { setup: McqDemoSetup }) {
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [attempt, setAttempt] = useState<McqAttempt | null>(null);
  const [keys, setKeys] = useState<ReadonlyMap<string, McqKey>>(new Map());
  const [checking, setChecking] = useState<string | null>(null);
  const [rough, setRough] = useState<ReadonlySet<string>>(new Set());
  const [editNoteId, setEditNoteId] = useState<string | null>(null);
  const [fit, setFit] = useState(1);
  const [retry, setRetry] = useState(0);
  const mainRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    loadPaperContent(setup.paperId).then(
      (content) => {
        if (!live) return;
        const questions = content.questions.filter((question) => !question.stimulusId).slice(0, setup.questions);
        setLoad({ status: "ready", questions, contentVersion: content.contentVersion });
        setAttempt(newAttempt(setup, questions, content.contentVersion));
      },
      () => live && setLoad({ status: "error" }),
    );
    return () => {
      live = false;
    };
  }, [setup, retry]);

  // The sheet is laid out at 360px and scaled to the card column, as in the solver.
  useEffect(() => {
    const main = mainRef.current;
    if (!main) return;
    const measure = () => setFit(Math.max(0.6, Math.min(MAX_FIT, (main.clientWidth - CARD_CHROME * 2) / SHEET_WIDTH)));
    measure();
    if (typeof ResizeObserver !== "function") return;
    const observer = new ResizeObserver(measure);
    observer.observe(main);
    return () => observer.disconnect();
  }, [load.status]);

  const update = useCallback((change: (current: McqAttempt) => McqAttempt) => setAttempt((current) => (current ? change(current) : current)), []);

  /** Keys come from the solver's marking adapter, loaded only when an answer is checked or revealed. */
  const keyFor = useCallback(
    async (questionId: string): Promise<McqKey | null> => {
      const known = keys.get(questionId);
      if (known) return known;
      const { loadKeys } = await import("@/data/mcq/marking-adapter");
      const loaded = await loadKeys([questionId]);
      setKeys((current) => new Map([...current, ...loaded]));
      return loaded.get(questionId) ?? null;
    },
    [keys],
  );

  const onCheck = useCallback(
    async (questionId: string) => {
      setChecking(questionId);
      try {
        const key = await keyFor(questionId);
        if (key) update((current) => checkAnswer(current, questionId, key, Date.now()));
      } finally {
        setChecking(null);
      }
    },
    [keyFor, update],
  );

  const onReveal = useCallback(
    async (questionId: string) => {
      const key = await keyFor(questionId);
      if (key) update((current) => revealAnswer(current, questionId, Date.now()));
    },
    [keyFor, update],
  );

  const go = useCallback(
    (index: number, focus = false) => {
      update((current) => moveTo(current, index, Date.now()));
      // From the navigator, keyboard and screen-reader users land on the chosen question's options
      // (its radio group, named by the question); Previous and Next keep focus where it is.
      if (focus) requestAnimationFrame(() => cardRef.current?.querySelector<HTMLElement>('.mqo__opt[tabindex="0"]')?.focus({ preventScroll: true }));
    },
    [update],
  );

  const reset = () => {
    if (load.status !== "ready") return;
    forgetMemoryAnnotations(INK_PREFIX);
    setAttempt(newAttempt(setup, load.questions, load.contentVersion));
    setRough(new Set());
    setEditNoteId(null);
  };

  const questions = load.status === "ready" ? load.questions : null;
  const states = useMemo(() => (questions && attempt ? questions.map((question) => questionState(attempt, question.id, NO_SAVED, undefined)) : []), [questions, attempt]);
  const linksFor = useCallback(
    (question: McqQuestion): QuestionLinks => ({ topicName: setup.topicNames[question.topic.topicId] ?? null, notesHref: null, practiseHref: null }),
    [setup.topicNames],
  );

  const scale = fit;
  const style = { "--mq-scale": String(scale), "--mq-card": `${Math.ceil(SHEET_WIDTH * scale + CARD_CHROME * 2)}px` } as CSSProperties;

  if (load.status === "error") {
    return (
      <div className="fl-demo__state" role="alert">
        <p>The sample questions didn’t load.</p>
        <button type="button" className="btn btn--sm btn--outline" onClick={() => setRetry((n) => n + 1)}>
          Try again
        </button>
      </div>
    );
  }

  if (!questions || !attempt) {
    return (
      <div className="fl-demo__loading" aria-busy="true">
        <span className="sr-only">Loading the sample questions</span>
        <Skeleton className="fl-demo__skel" />
      </div>
    );
  }

  const index = attempt.current;
  const question = questions[index]!;
  const total = questions.length;

  return (
    <div className="fl-mcq" style={style}>
      <div className="fl-mcq__bar">
        <p className="fl-mcq__title">
          <span>{setup.title}</span>
          <small>
            {setup.detail} · Practice
          </small>
        </p>
        <span className="tag tag--amber">Synthetic sample</span>
        <button type="button" className="btn btn--sm btn--neutral fl-mcq__reset" onClick={reset}>
          <RotateCcw width={16} height={16} strokeWidth={2} aria-hidden="true" />
          Start again
        </button>
      </div>
      <div className="fl-mcq__body">
        <aside className="fl-mcq__nav" aria-label="Questions">
          <Navigator
            questions={questions}
            states={states}
            current={index}
            review={false}
            practice
            onGo={(next) => go(next, true)}
            onNextUnanswered={() => {
              const next = nextUnanswered(attempt, index);
              if (next !== null) go(next, true);
            }}
            onNextIncorrect={() => {}}
          />
        </aside>
        <div className="fl-mcq__main" ref={mainRef}>
          <div ref={cardRef}>
            <QuestionCard
              key={question.id}
              question={question}
              stimulus={null}
              index={index}
              total={total}
              attempt={attempt}
              locked={false}
              settled={isSettled(attempt, question.id)}
              review={false}
              outcome={null}
              keyInfo={keys.get(question.id) ?? null}
              checking={checking === question.id}
              inkBase={`${INK_PREFIX}${attempt.id}`}
              settings={NO_INK}
              editNoteId={editNoteId}
              saved={false}
              roughOpen={rough.has(question.id)}
              links={linksFor(question)}
              canShowInPaper={false}
              scrollable={false}
              onEditNote={setEditNoteId}
              onActivate={() => {}}
              onSelect={(id, option) => update((current) => selectAnswer(current, id, option, Date.now()))}
              onClear={(id) => update((current) => clearAnswer(current, id, Date.now()))}
              onStrike={(id, option) => update((current) => toggleStrike(current, id, option, Date.now()))}
              onFlag={(id) => update((current) => toggleFlag(current, id, Date.now()))}
              onCheck={(id) => void onCheck(id)}
              onReveal={(id) => void onReveal(id)}
              onTryAgain={(id) => update((current) => tryAgain(current, id, Date.now()))}
              onNote={(id, text) => update((current) => setNote(current, id, text, Date.now()))}
              onRough={(id) =>
                setRough((current) => {
                  const next = new Set(current);
                  if (next.has(id)) next.delete(id);
                  else next.add(id);
                  return next;
                })
              }
              onShowInPaper={() => {}}
              onAssist={null}
            />
          </div>
          <div className="mqw-pager fl-mcq__pager">
            <button type="button" className="btn btn--sm btn--neutral" disabled={index === 0} onClick={() => go(index - 1)}>
              <ChevronLeft width={16} height={16} strokeWidth={2} aria-hidden="true" />
              Previous
            </button>
            <span className="fl-mcq__place" aria-live="polite">
              Question {index + 1} of {total}
            </span>
            <button type="button" className="btn btn--sm btn--neutral" disabled={index === total - 1} onClick={() => go(index + 1)}>
              Next
              <ChevronRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
