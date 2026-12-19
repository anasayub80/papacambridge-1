"use client";

import type { ToolSettings } from "@/components/workspace/annotations/annotation-layer";
import { annotationStore } from "@/components/workspace/annotations/store";
import type { McqKey, McqQuestion, McqStimulus } from "@/data/mcq/model";
import type { VideoResource } from "@/data/video/model";
import { WatchButton } from "@/components/video-learning/watch-button";
import type { McqAttempt, QuestionOutcome } from "@/lib/mcq/attempt";
import { MAX_NOTE } from "@/lib/mcq/attempt";
import { useRadioGroup } from "@papacambridge/ui";
import {
  Bookmark,
  BookmarkCheck,
  BookOpen,
  CircleCheck,
  CircleX,
  Eye,
  FileText,
  Flag,
  Layers,
  ListChecks,
  MessageSquare,
  NotebookPen,
  PenLine,
  Eraser,
  RotateCcw,
  Strikethrough,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { memo, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Blocks, InlineRun, inlineText } from "./content";
import { Figure } from "./figures";
import { QuestionSheet, RoughPad } from "./question-sheet";

export interface QuestionLinks {
  readonly topicName: string | null;
  readonly notesHref: string | null;
  readonly practiseHref: string | null;
  /** The topic's flashcards (Phase 1B.4), where it has a sample deck. */
  readonly flashcardsHref?: string | null;
  /** The question's solution video (1B.6), mapped by its id; shown once the answer is. */
  readonly video?: QuestionWatch | null;
}

export interface QuestionWatch {
  readonly video: VideoResource;
  readonly chapterId: string | null;
  /** Where the video opens in its own workspace. */
  readonly href: string;
  /** This question, for the dialog's sign-in and Pro links. */
  readonly from: string;
}

export interface QuestionCardProps {
  readonly question: McqQuestion;
  /** Shared material shown with this question (focus view, or the first of a pair). */
  readonly stimulus: McqStimulus | null;
  readonly index: number;
  readonly total: number;
  readonly attempt: McqAttempt;
  readonly locked: boolean;
  /** Practice: the answer can't be changed until "Try again". */
  readonly settled: boolean;
  readonly review: boolean;
  readonly outcome: QuestionOutcome | null;
  readonly keyInfo: McqKey | null;
  readonly checking: boolean;
  readonly inkBase: string;
  readonly settings: ToolSettings;
  readonly editNoteId: string | null;
  readonly saved: boolean;
  readonly roughOpen: boolean;
  readonly links: QuestionLinks;
  readonly canShowInPaper: boolean;
  readonly scrollable: boolean;
  readonly onEditNote: (id: string | null) => void;
  readonly onActivate: (index: number) => void;
  readonly onSelect: (questionId: string, option: string) => void;
  readonly onClear: (questionId: string) => void;
  readonly onStrike: (questionId: string, option: string) => void;
  readonly onFlag: (questionId: string) => void;
  /** Save to My Library; left out where nothing can be saved (the feature page's demo), which hides the button. */
  readonly onSave?: (question: McqQuestion) => void;
  readonly onCheck: (questionId: string) => void;
  readonly onReveal: (questionId: string) => void;
  readonly onTryAgain: (questionId: string) => void;
  readonly onNote: (questionId: string, text: string) => void;
  readonly onRough: (questionId: string) => void;
  readonly onShowInPaper: (question: McqQuestion) => void;
  /** The study assistant (1B.7), absent during an exam: a hint before the answer shows, an explanation after. */
  readonly onAssist?: ((questionId: string, action: "hint" | "explain-mistake") => void) | null;
}

export const inkKeyFor = (base: string, questionId: string) => `${base}/${questionId}`;

function QuestionCardBase(props: QuestionCardProps) {
  const { question, attempt, locked, settled, review, outcome, keyInfo } = props;
  const qid = question.id;
  const headingId = useId();
  const selected = attempt.answers[qid] ?? null;
  const check = attempt.checked[qid] ?? null;
  const revealed = attempt.revealed.includes(qid);
  const flagged = attempt.flags.includes(qid);
  const struck = attempt.struck[qid] ?? [];
  const practice = attempt.mode === "practice";
  const inProgress = attempt.status === "in-progress";
  // What the student may see about correctness right now: never in an exam before submission. After
  // a wrong practice check only their answer is marked, so "Try again" still means something.
  const checkedNow = practice && Boolean(check && selected === check.last);
  const answerShown = review || (practice && revealed) || (checkedNow && Boolean(check?.lastCorrect));
  const wrongShown = !answerShown && checkedNow && !check?.lastCorrect;
  const correct = answerShown ? (keyInfo?.correct ?? outcome?.correct ?? null) : null;
  const label = `Question ${question.number}`;
  const canPick = !locked && !settled;

  return (
    <article className="mqq" id={`q-${props.index + 1}`} aria-labelledby={headingId} data-current={undefined}>
      <header className="mqq__head">
        <h2 id={headingId} className="mqq__title">
          {label}
          <span className="sr-only">
            {" "}
            of {props.total}
          </span>
        </h2>
        <span className="mqq__marks">
          {question.marks} mark{question.marks === 1 ? "" : "s"}
        </span>
        {props.links.topicName ? <span className="mqq__topic">{props.links.topicName}</span> : null}
        <span className="mqq__acts">
          <button
            type="button"
            className="mq-ibtn"
            aria-pressed={flagged}
            aria-label={`Flag ${label} for review`}
            title={flagged ? "Flagged for review" : "Flag for review"}
            disabled={!inProgress || locked}
            onClick={() => props.onFlag(qid)}
          >
            <Flag width={18} height={18} strokeWidth={2} aria-hidden="true" fill={flagged ? "currentColor" : "none"} />
          </button>
          {props.onSave ? (
            <button
              type="button"
              className="mq-ibtn"
              aria-pressed={props.saved}
              aria-label={`Save ${label}`}
              title={props.saved ? "Saved to My Library" : "Save to My Library"}
              onClick={() => props.onSave?.(question)}
            >
              {props.saved ? (
                <BookmarkCheck width={18} height={18} strokeWidth={2} aria-hidden="true" />
              ) : (
                <Bookmark width={18} height={18} strokeWidth={2} aria-hidden="true" />
              )}
            </button>
          ) : null}
          {props.canShowInPaper ? (
            <button type="button" className="mq-ibtn" aria-label={`Show ${label} in the question paper`} title="Show in the question paper" onClick={() => props.onShowInPaper(question)}>
              <FileText width={18} height={18} strokeWidth={2} aria-hidden="true" />
            </button>
          ) : null}
        </span>
      </header>

      {props.stimulus ? (
        <div className="mqq__stim">
          <p className="mqq__stim-intro">{props.stimulus.intro}</p>
          <QuestionSheet
            inkKey={inkKeyFor(props.inkBase, `stim/${props.stimulus.id}`)}
            label={`Shared information for questions ${props.stimulus.questions.join(" and ")}`}
            settings={props.settings}
            editNoteId={props.editNoteId}
            onEditNote={props.onEditNote}
            onActivate={() => props.onActivate(props.index)}
          >
            <Blocks blocks={props.stimulus.blocks} />
          </QuestionSheet>
        </div>
      ) : null}

      <div className="mqq__sheet" tabIndex={props.scrollable ? 0 : undefined}>
        <QuestionSheet
          inkKey={inkKeyFor(props.inkBase, qid)}
          label={`${label} text`}
          settings={props.settings}
          editNoteId={props.editNoteId}
          onEditNote={props.onEditNote}
          onActivate={() => props.onActivate(props.index)}
        >
          <Blocks blocks={question.stem} />
        </QuestionSheet>
      </div>

      <Options
        question={question}
        headingId={headingId}
        selected={selected}
        correct={correct}
        wrong={wrongShown ? selected : null}
        struck={struck}
        canPick={canPick}
        locked={locked || !inProgress}
        onSelect={(option) => props.onSelect(qid, option)}
        onStrike={(option) => props.onStrike(qid, option)}
      />

      {inProgress ? (
        <div className="mqq__ctrls">
          {practice && !settled && !revealed ? (
            <button type="button" className="btn btn--sm btn--primary" disabled={!selected || props.checking || locked} onClick={() => props.onCheck(qid)}>
              {props.checking ? "Checking…" : "Check answer"}
            </button>
          ) : null}
          {practice && check && !check.lastCorrect && !revealed && settled ? (
            <button type="button" className="btn btn--sm btn--outline" onClick={() => props.onTryAgain(qid)} disabled={locked}>
              <RotateCcw width={16} height={16} strokeWidth={2} aria-hidden="true" />
              Try again
            </button>
          ) : null}
          {practice && !revealed && !(checkedNow && check?.lastCorrect) ? <FlashReveal label={label} disabled={locked} onReveal={() => props.onReveal(qid)} /> : null}
          {practice && props.onAssist && !answerShown ? (
            <button type="button" className="mq-textbtn" onClick={() => props.onAssist!(qid, "hint")}>
              <MessageSquare width={16} height={16} strokeWidth={2} aria-hidden="true" />
              Get a hint
            </button>
          ) : null}
          {selected && canPick ? (
            <button type="button" className="mq-textbtn" onClick={() => props.onClear(qid)}>
              Clear answer
            </button>
          ) : null}
        </div>
      ) : null}

      {(answerShown && correct) || wrongShown ? (
        <Feedback
          attempt={attempt}
          question={question}
          outcome={outcome}
          selected={selected}
          correct={correct}
          keyInfo={keyInfo}
          review={review}
          answerShown={answerShown}
          links={props.links}
          onExplain={props.onAssist && keyInfo ? () => props.onAssist!(qid, "explain-mistake") : null}
        />
      ) : null}

      <RoughWork
        questionId={qid}
        label={label}
        open={props.roughOpen}
        onToggle={() => props.onRough(qid)}
        note={attempt.notes[qid] ?? ""}
        readOnly={!inProgress || locked}
        onNote={(text) => props.onNote(qid, text)}
        inkKey={inkKeyFor(props.inkBase, `${qid}/rough`)}
      />
    </article>
  );
}

/** Only this question's part of the attempt matters, so answering one question redraws one card. */
function sameCard(prev: QuestionCardProps, next: QuestionCardProps): boolean {
  for (const key of Object.keys(next) as (keyof QuestionCardProps)[]) {
    if (key !== "attempt" && prev[key] !== next[key]) return false;
  }
  const a = prev.attempt;
  const b = next.attempt;
  if (a === b) return true;
  const qid = next.question.id;
  return (
    a.mode === b.mode &&
    a.status === b.status &&
    a.answers[qid] === b.answers[qid] &&
    a.checked[qid] === b.checked[qid] &&
    a.struck[qid] === b.struck[qid] &&
    a.notes[qid] === b.notes[qid] &&
    a.revealed.includes(qid) === b.revealed.includes(qid) &&
    a.flags.includes(qid) === b.flags.includes(qid)
  );
}

export const QuestionCard = memo(QuestionCardBase, sameCard);

/* ---------- Options ---------- */

/** Answer options (exported for topical multiple-choice parts, Phase 1B.4). */
export function Options({
  question,
  headingId,
  selected,
  correct,
  wrong,
  struck,
  canPick,
  locked,
  onSelect,
  onStrike,
}: {
  question: Pick<McqQuestion, "options" | "optionLayout" | "optionHead">;
  headingId: string;
  selected: string | null;
  correct: string | null;
  wrong: string | null;
  struck: readonly string[];
  canPick: boolean;
  locked: boolean;
  onSelect: (option: string) => void;
  onStrike: (option: string) => void;
}) {
  const ids = question.options.map((option) => option.id);
  const radio = useRadioGroup({ values: ids, value: selected ?? "", onChange: (next) => canPick && onSelect(next) });
  const head = question.optionLayout === "table" ? question.optionHead : undefined;
  return (
    <div className="mqo" data-layout={question.optionLayout} style={head ? { ["--mqo-cols" as string]: head.length } : undefined}>
      {head ? (
        <div className="mqo__head" aria-hidden="true">
          <span />
          {head.map((cell) => (
            <span key={cell}>{cell}</span>
          ))}
        </div>
      ) : null}
      <div role="radiogroup" aria-labelledby={headingId} aria-readonly={!canPick || undefined} className="mqo__list">
        {question.options.map((option) => {
          const isSelected = selected === option.id;
          const isStruck = struck.includes(option.id);
          const state = correct
            ? option.id === correct
              ? "correct"
              : isSelected
                ? "incorrect"
                : undefined
            : wrong === option.id
              ? "incorrect"
              : isSelected
                ? "selected"
                : undefined;
          const text = option.cells
            ? option.cells.map((cell, i) => `${head?.[i] ?? ""} ${inlineText(cell)}`.trim()).join(", ")
            : option.content
              ? inlineText(option.content)
              : (option.alt ?? "");
          const status = state === "correct" ? ", correct answer" : state === "incorrect" ? ", your answer, incorrect" : "";
          return (
            <div key={option.id} className="mqo__row" data-state={state} data-struck={isStruck ? "" : undefined}>
              <button
                type="button"
                className="mqo__opt"
                {...radio(option.id)}
                aria-label={`${option.id}: ${text}${isStruck ? ", crossed out" : ""}${status}`}
                aria-disabled={!canPick || undefined}
                onClick={() => canPick && onSelect(option.id)}
              >
                <span className="mqo__letter" aria-hidden="true">
                  {state === "correct" ? <CircleCheck width={20} height={20} strokeWidth={2.2} /> : state === "incorrect" ? <CircleX width={20} height={20} strokeWidth={2.2} /> : option.id}
                </span>
                <span className="mqo__body" aria-hidden="true">
                  {option.cells ? (
                    option.cells.map((cell, i) => (
                      <span key={i} className="mqo__cell">
                        <InlineRun content={cell} />
                      </span>
                    ))
                  ) : option.figure ? (
                    <Figure spec={option.figure} alt={option.alt ?? ""} />
                  ) : (
                    <InlineRun content={option.content ?? []} />
                  )}
                </span>
                {state === "correct" || state === "incorrect" ? (
                  <span className="mqo__tag" aria-hidden="true">
                    {state === "correct" ? "Answer" : "Yours"}
                  </span>
                ) : null}
              </button>
              <button
                type="button"
                className="mqo__strike"
                aria-pressed={isStruck}
                aria-label={`Cross out option ${option.id}`}
                title={isStruck ? "Crossed out" : "Cross out"}
                disabled={locked}
                onClick={() => onStrike(option.id)}
              >
                <Strikethrough width={16} height={16} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Flash Reveal ---------- */

const HOLD_MS = 600;

/** Practice only: press and hold to see the answer (or press twice from the keyboard). Recorded, no mark. */
function FlashReveal({ label, disabled, onReveal }: { label: string; disabled: boolean; onReveal: () => void }) {
  const [armed, setArmed] = useState(false);
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const viaPointer = useRef(false);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 5000);
    return () => clearTimeout(t);
  }, [armed]);
  const stop = () => {
    setHolding(false);
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  return (
    <button
      type="button"
      className="btn btn--sm btn--neutral mq-reveal"
      data-holding={holding ? "" : undefined}
      disabled={disabled}
      aria-label={armed ? `Press again to reveal the answer to ${label} (no mark)` : `Flash Reveal: show the answer to ${label} (no mark). Hold, or press twice.`}
      onPointerDown={(event) => {
        if (event.button > 0) return;
        viaPointer.current = true;
        setHolding(true);
        timer.current = setTimeout(() => {
          stop();
          onReveal();
        }, HOLD_MS);
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onClick={() => {
        if (viaPointer.current) {
          viaPointer.current = false;
          return;
        }
        if (armed) {
          setArmed(false);
          onReveal();
        } else setArmed(true);
      }}
    >
      <Eye width={16} height={16} strokeWidth={2} aria-hidden="true" />
      <span aria-hidden="true">{armed ? "Press again to reveal" : holding ? "Keep holding…" : "Flash Reveal"}</span>
    </button>
  );
}

/* ---------- Feedback, explanation and learning links ---------- */

function Feedback({
  attempt,
  question,
  outcome,
  selected,
  correct,
  keyInfo,
  review,
  answerShown,
  links,
  onExplain,
}: {
  onExplain: (() => void) | null;
  attempt: McqAttempt;
  question: McqQuestion;
  outcome: QuestionOutcome | null;
  selected: string | null;
  correct: string | null;
  keyInfo: McqKey | null;
  review: boolean;
  answerShown: boolean;
  links: QuestionLinks;
}) {
  const qid = question.id;
  const check = attempt.checked[qid];
  const revealed = attempt.revealed.includes(qid);
  let tone: "good" | "bad" | "neutral";
  let title: string;
  let detail: string | null = null;
  if (review && outcome) {
    tone = outcome.outcome === "correct" ? "good" : outcome.outcome === "incorrect" ? "bad" : "neutral";
    title =
      outcome.outcome === "correct"
        ? `Correct · ${outcome.marks} mark${outcome.marks === 1 ? "" : "s"}`
        : outcome.outcome === "incorrect"
          ? `Incorrect · you chose ${outcome.selected}, the answer is ${correct}`
          : outcome.outcome === "revealed"
            ? `Answer revealed · ${correct} · no mark`
            : `Not answered · the answer is ${correct}`;
    if (outcome.retried) detail = "You got it on a later try. The first check decides the mark.";
  } else if (revealed) {
    tone = "neutral";
    title = `Answer revealed: ${correct}`;
    detail = "Flash Reveal was used, so this question earns no mark. You can still read why.";
  } else if (check && selected === check.last) {
    tone = check.lastCorrect ? "good" : "bad";
    title = check.lastCorrect ? (check.firstCorrect ? "Correct" : "Correct this time") : `Not quite. ${selected} isn't the answer.`;
    if (check.lastCorrect && !check.firstCorrect) detail = "The first check decides the mark, so this question scores 0, but well done for working it out.";
    if (!check.lastCorrect) detail = "Try again, or use Flash Reveal to see the answer (no mark).";
  } else {
    return null;
  }
  const Icon = tone === "good" ? CircleCheck : tone === "bad" ? CircleX : Eye;
  const showAnswerText = Boolean(correct);
  return (
    <section className="mqfb" data-tone={tone} aria-label={`Feedback for question ${question.number}`}>
      <p className="mqfb__title" role="status">
        <Icon width={20} height={20} strokeWidth={2.2} aria-hidden="true" />
        {title}
      </p>
      {detail ? <p className="mqfb__detail">{detail}</p> : null}
      {keyInfo && showAnswerText ? (
        <details className="mqfb__why" open={review ? undefined : true}>
          <summary>Why {keyInfo.correct} is right</summary>
          <div className="mqfb__exp">
            <Blocks blocks={keyInfo.explanation} />
          </div>
        </details>
      ) : null}
      <LearningLinks
        links={links}
        review={review}
        number={question.number}
        answerShown={answerShown}
        explain={answerShown && onExplain ? { label: selected && selected !== correct ? "Explain my mistake" : "Explain this answer", run: onExplain } : null}
      />
    </section>
  );
}

function LearningLinks({
  links,
  review,
  number,
  answerShown,
  explain,
}: {
  links: QuestionLinks;
  review: boolean;
  number: number;
  answerShown: boolean;
  explain: { label: string; run: () => void } | null;
}) {
  const items: ReactNode[] = [];
  // The study assistant (Pro, sample replies): from the student's choice and the written explanation.
  if (explain)
    items.push(
      <li key="assistant">
        <button type="button" className="mqll__link" onClick={explain.run}>
          <MessageSquare width={16} height={16} strokeWidth={2} aria-hidden="true" />
          {explain.label}
        </button>
      </li>,
    );
  // The solution video is Pro and shows the answer, so it appears only once the answer is shown:
  // after a correct check or Flash Reveal in practice, or in review. Never during an exam.
  if (answerShown && links.video)
    items.push(
      <li key="video">
        <WatchButton
          video={links.video.video}
          chapterId={links.video.chapterId}
          surface="question"
          href={links.video.href}
          from={links.video.from}
          returnLabel={`Back to question ${number}`}
          className="mqll__watch"
        />
      </li>,
    );
  if (links.notesHref)
    items.push(
      <li key="notes">
        <Link href={links.notesHref} className="mqll__link">
          <BookOpen width={16} height={16} strokeWidth={2} aria-hidden="true" />
          Revision notes{links.topicName ? `: ${links.topicName}` : ""}
        </Link>
      </li>,
    );
  if (links.practiseHref)
    items.push(
      <li key="practise">
        <Link href={links.practiseHref} className="mqll__link">
          <ListChecks width={16} height={16} strokeWidth={2} aria-hidden="true" />
          More questions on this topic
        </Link>
      </li>,
    );
  // Flashcards and planned learning links appear only after submission, never as prompts during a paper.
  if (review && links.flashcardsHref)
    items.push(
      <li key="cards">
        <Link href={links.flashcardsHref} className="mqll__link">
          <Layers width={16} height={16} strokeWidth={2} aria-hidden="true" />
          Flashcards{links.topicName ? `: ${links.topicName}` : ""}
        </Link>
      </li>,
    );
  if (!items.length) return null;
  return <ul className="mqll" aria-label="Keep learning">{items}</ul>;
}

/* ---------- Rough work ---------- */

type PadTool = "pen" | "eraser";

/** Typed and handwritten rough work (exported for topical questions, Phase 1B.4). */
export function RoughWork({
  questionId,
  label,
  open,
  onToggle,
  note,
  readOnly,
  onNote,
  inkKey,
}: {
  questionId: string;
  label: string;
  open: boolean;
  onToggle: () => void;
  note: string;
  readOnly: boolean;
  onNote: (text: string) => void;
  inkKey: string;
}) {
  const panelId = useId();
  const fieldId = useId();
  const [tool, setTool] = useState<PadTool>("pen");
  const [draft, setDraft] = useState(note);
  const [synced, setSynced] = useState(note);
  if (note !== synced) {
    setSynced(note);
    setDraft(note);
  }
  const radio = useRadioGroup({ values: ["pen", "eraser"] as const, value: tool, onChange: setTool });
  // Typing is saved after a pause (and when the field loses focus), not on every key press.
  useEffect(() => {
    if (draft === note || readOnly) return;
    const t = setTimeout(() => onNote(draft), 500);
    return () => clearTimeout(t);
  }, [draft, note, readOnly, onNote]);
  const settings: ToolSettings = { tool: readOnly ? null : tool, color: "blue", width: 0 };
  return (
    <div className="mqrw" data-question={questionId}>
      <button type="button" className="mq-textbtn mqrw__toggle" aria-expanded={open} aria-controls={panelId} onClick={onToggle}>
        <NotebookPen width={16} height={16} strokeWidth={2} aria-hidden="true" />
        Rough work{note ? " · has notes" : ""}
      </button>
      <div id={panelId} className="mqrw__panel" hidden={!open}>
        {open ? (
          <>
            <label htmlFor={fieldId} className="mqrw__label">
              Typed working for {label.toLowerCase()}
            </label>
            <textarea
              id={fieldId}
              className="mqrw__text"
              value={draft}
              maxLength={MAX_NOTE}
              readOnly={readOnly}
              rows={3}
              onChange={(event) => setDraft(event.target.value)}
              onBlur={() => draft !== note && !readOnly && onNote(draft)}
            />
            <div className="mqrw__bar">
              <span className="mqrw__label">Handwritten working</span>
              {!readOnly ? (
                <div role="radiogroup" aria-label="Rough work tool" className="mqrw__tools">
                  <button type="button" className="mq-ibtn" {...radio("pen")} aria-label="Pen" title="Pen" onClick={() => setTool("pen")}>
                    <PenLine width={16} height={16} strokeWidth={2} aria-hidden="true" />
                  </button>
                  <button type="button" className="mq-ibtn" {...radio("eraser")} aria-label="Eraser" title="Eraser" onClick={() => setTool("eraser")}>
                    <Eraser width={16} height={16} strokeWidth={2} aria-hidden="true" />
                  </button>
                </div>
              ) : null}
              {!readOnly ? (
                <button
                  type="button"
                  className="mq-textbtn"
                  onClick={() => {
                    annotationStore.clear(inkKey);
                    setDraft("");
                    onNote("");
                  }}
                >
                  <Trash2 width={16} height={16} strokeWidth={2} aria-hidden="true" />
                  Clear rough work
                </button>
              ) : null}
            </div>
            <RoughPad inkKey={inkKey} settings={settings} label={`Handwritten working for ${label.toLowerCase()}`} />
          </>
        ) : null}
      </div>
    </div>
  );
}
