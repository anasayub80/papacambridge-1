"use client";

import type { McqQuestion } from "@/data/mcq/model";
import type { McqAttempt, QuestionOutcome } from "@/lib/mcq/attempt";
import { useRadioGroup } from "@papacambridge/ui";
import { Bookmark, Check, ChevronRight, Eraser, Eye, Flag, SkipForward, X } from "lucide-react";
import { memo, useMemo, useState } from "react";

/* ---------- Question states ---------- */

export type Correctness = "correct" | "incorrect" | "revealed" | null;

export interface QuestionState {
  readonly answered: boolean;
  readonly flagged: boolean;
  readonly skipped: boolean;
  readonly saved: boolean;
  /** Shown only when the student may know it: a practice check or the review. */
  readonly result: Correctness;
}

export function questionState(
  attempt: McqAttempt,
  questionId: string,
  saved: ReadonlySet<string>,
  outcome: QuestionOutcome | undefined,
): QuestionState {
  const review = attempt.status === "submitted";
  const check = attempt.checked[questionId];
  let result: Correctness = null;
  if (review && outcome) result = outcome.outcome === "unanswered" ? null : outcome.outcome;
  else if (attempt.mode === "practice") result = attempt.revealed.includes(questionId) ? "revealed" : check ? (check.firstCorrect ? "correct" : "incorrect") : null;
  return {
    answered: Boolean(attempt.answers[questionId]),
    flagged: attempt.flags.includes(questionId),
    skipped: attempt.skipped.includes(questionId) && !attempt.answers[questionId],
    saved: saved.has(questionId),
    result,
  };
}

export function describeState(state: QuestionState, current: boolean): string {
  const parts = [
    current ? "current" : null,
    state.answered ? "answered" : state.skipped ? "skipped" : "not answered",
    state.result === "correct" ? "correct" : state.result === "incorrect" ? "incorrect" : state.result === "revealed" ? "answer revealed" : null,
    state.flagged ? "flagged" : null,
    state.saved ? "saved" : null,
  ];
  return parts.filter(Boolean).join(", ");
}

/* ---------- Navigator ---------- */

type Filter = "all" | "unanswered" | "flagged" | "skipped" | "saved" | "incorrect" | "correct";

const FILTER_LABELS: Record<Filter, string> = {
  all: "All",
  unanswered: "Unanswered",
  flagged: "Flagged",
  skipped: "Skipped",
  saved: "Saved",
  incorrect: "Incorrect",
  correct: "Correct",
};

function matches(filter: Filter, state: QuestionState): boolean {
  switch (filter) {
    case "all":
      return true;
    case "unanswered":
      return !state.answered;
    case "flagged":
      return state.flagged;
    case "skipped":
      return state.skipped;
    case "saved":
      return state.saved;
    case "incorrect":
      return state.result === "incorrect" || state.result === "revealed";
    case "correct":
      return state.result === "correct";
  }
}

export interface NavigatorProps {
  readonly questions: readonly Pick<McqQuestion, "id" | "number">[];
  readonly states: readonly QuestionState[];
  readonly current: number;
  readonly review: boolean;
  readonly practice: boolean;
  readonly onGo: (index: number) => void;
  readonly onNextUnanswered: () => void;
  readonly onNextIncorrect: () => void;
}

const REVIEW_FILTERS: readonly Filter[] = ["all", "incorrect", "correct", "unanswered", "flagged", "saved"];
const PRACTICE_FILTERS: readonly Filter[] = ["all", "unanswered", "flagged", "skipped", "saved", "incorrect"];
const EXAM_FILTERS: readonly Filter[] = ["all", "unanswered", "flagged", "skipped", "saved"];

function NavigatorBase({ questions, states, current, review, practice, onGo, onNextUnanswered, onNextIncorrect }: NavigatorProps) {
  const filters = review ? REVIEW_FILTERS : practice ? PRACTICE_FILTERS : EXAM_FILTERS;
  const [filter, setFilter] = useState<Filter>("all");
  const active = filters.includes(filter) ? filter : "all";
  const radio = useRadioGroup({ values: filters, value: active, onChange: setFilter });
  const counts = useMemo(() => Object.fromEntries(filters.map((f) => [f, states.filter((s) => matches(f, s)).length])) as Record<Filter, number>, [filters, states]);
  const answered = states.filter((s) => s.answered).length;
  const shown = questions.map((q, index) => ({ q, index, state: states[index]! })).filter((item) => matches(active, item.state));

  return (
    <div className="mqn">
      <p className="mqn__count">
        <strong>{answered}</strong> of {questions.length} answered
      </p>
      <div className="mqn__filters" role="radiogroup" aria-label="Show questions">
        {filters.map((f) => (
          <button key={f} type="button" className="mqn__filter" {...radio(f)} onClick={() => setFilter(f)}>
            {FILTER_LABELS[f]} <span className="mqn__n">{counts[f]}</span>
          </button>
        ))}
      </div>
      {shown.length ? (
        <ol className="mqn__grid" aria-label={`Questions${active === "all" ? "" : `: ${FILTER_LABELS[active].toLowerCase()}`}`}>
          {shown.map(({ q, index, state }) => (
            <li key={q.id}>
              <button
                type="button"
                className="mqn__q"
                data-answered={state.answered ? "" : undefined}
                data-skipped={state.skipped ? "" : undefined}
                data-result={state.result ?? undefined}
                aria-current={index === current ? "step" : undefined}
                aria-label={`Question ${q.number}: ${describeState(state, index === current)}`}
                onClick={() => onGo(index)}
              >
                <span className="mqn__num">{q.number}</span>
                <span className="mqn__marks" aria-hidden="true">
                  {state.result === "correct" ? <Check width={12} height={12} strokeWidth={3} /> : null}
                  {state.result === "incorrect" ? <X width={12} height={12} strokeWidth={3} /> : null}
                  {state.result === "revealed" ? <Eye width={12} height={12} strokeWidth={2.5} /> : null}
                  {state.flagged ? <Flag width={11} height={11} strokeWidth={2.5} fill="currentColor" /> : null}
                  {state.saved ? <Bookmark width={11} height={11} strokeWidth={2.5} fill="currentColor" /> : null}
                </span>
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mqn__empty">No {FILTER_LABELS[active].toLowerCase()} questions.</p>
      )}
      <div className="mqn__jump">
        {review ? (
          <button type="button" className="btn btn--sm btn--neutral" onClick={onNextIncorrect} disabled={!counts.incorrect}>
            Next incorrect
          </button>
        ) : (
          <button type="button" className="btn btn--sm btn--neutral" onClick={onNextUnanswered} disabled={answered === questions.length}>
            <SkipForward width={16} height={16} strokeWidth={2} aria-hidden="true" />
            Next unanswered
          </button>
        )}
      </div>
      <details className="mqn__key">
        <summary>
          <ChevronRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
          Key
        </summary>
        <ul>
          <li>
            <span className="mqn__sw mqn__sw--current" aria-hidden="true" /> Current question
          </li>
          <li>
            <span className="mqn__sw mqn__sw--answered" aria-hidden="true" /> Answered
          </li>
          <li>
            <span className="mqn__sw" aria-hidden="true" /> Not answered
          </li>
          <li>
            <span className="mqn__sw mqn__sw--skipped" aria-hidden="true" /> Skipped (left without an answer)
          </li>
          <li>
            <Flag width={14} height={14} strokeWidth={2.5} fill="currentColor" aria-hidden="true" /> Flagged for review
          </li>
          <li>
            <Bookmark width={14} height={14} strokeWidth={2.5} fill="currentColor" aria-hidden="true" /> Saved to My Library
          </li>
          {review || practice ? (
            <>
              <li>
                <Check width={14} height={14} strokeWidth={3} aria-hidden="true" /> Correct
              </li>
              <li>
                <X width={14} height={14} strokeWidth={3} aria-hidden="true" /> Incorrect
              </li>
              <li>
                <Eye width={14} height={14} strokeWidth={2.5} aria-hidden="true" /> Answer revealed (no mark)
              </li>
            </>
          ) : null}
        </ul>
      </details>
    </div>
  );
}

export const Navigator = memo(NavigatorBase);

/* ---------- Answer sheet ---------- */

export interface AnswerSheetProps {
  readonly questions: readonly McqQuestion[];
  readonly attempt: McqAttempt;
  readonly states: readonly QuestionState[];
  readonly current: number;
  readonly canAnswer: (questionId: string) => boolean;
  readonly onSelect: (questionId: string, option: string) => void;
  readonly onClear: (questionId: string) => void;
  readonly onGo: (index: number) => void;
  readonly onSubmit: (() => void) | null;
}

function SheetRow({
  question,
  index,
  selected,
  state,
  current,
  editable,
  onSelect,
  onClear,
  onGo,
}: {
  question: McqQuestion;
  index: number;
  selected: string | null;
  state: QuestionState;
  current: boolean;
  editable: boolean;
  onSelect: (questionId: string, option: string) => void;
  onClear: (questionId: string) => void;
  onGo: (index: number) => void;
}) {
  const ids = question.options.map((o) => o.id);
  const radio = useRadioGroup({ values: ids, value: selected ?? "", onChange: (next) => editable && onSelect(question.id, next) });
  return (
    <li className="mqs__row" data-current={current ? "" : undefined}>
      <button type="button" className="mqs__num" aria-label={`Go to question ${question.number}: ${describeState(state, current)}`} onClick={() => onGo(index)}>
        {question.number}
        {state.flagged ? <Flag width={10} height={10} strokeWidth={2.5} fill="currentColor" aria-hidden="true" /> : null}
      </button>
      <div className="mqs__opts" role="radiogroup" aria-label={`Answer to question ${question.number}`} aria-readonly={!editable || undefined}>
        {ids.map((id) => (
          <button
            key={id}
            type="button"
            className="mqs__opt"
            {...radio(id)}
            aria-disabled={!editable || undefined}
            onClick={() => editable && onSelect(question.id, id)}
          >
            {id}
          </button>
        ))}
      </div>
      {editable && selected ? (
        <button type="button" className="mqs__clear" aria-label={`Clear the answer to question ${question.number}`} title="Clear" onClick={() => onClear(question.id)}>
          <Eraser width={14} height={14} strokeWidth={2} aria-hidden="true" />
        </button>
      ) : (
        <span className="mqs__clear" aria-hidden="true" />
      )}
    </li>
  );
}

const MemoRow = memo(SheetRow);

/**
 * The answer sheet: every question's choice in one place, in step with the questions. It shows
 * answers only; right and wrong are marked on the question and in the navigator, not twice.
 */
export function AnswerSheet({ questions, attempt, states, current, canAnswer, onSelect, onClear, onGo, onSubmit }: AnswerSheetProps) {
  const answered = states.filter((s) => s.answered).length;
  return (
    <div className="mqs">
      <p className="mqs__count">
        <strong>{answered}</strong> of {questions.length} answered
      </p>
      <ol className="mqs__list">
        {questions.map((question, index) => (
          <MemoRow
            key={question.id}
            question={question}
            index={index}
            selected={attempt.answers[question.id] ?? null}
            state={states[index]!}
            current={index === current}
            editable={canAnswer(question.id)}
            onSelect={onSelect}
            onClear={onClear}
            onGo={onGo}
          />
        ))}
      </ol>
      {onSubmit ? (
        <div className="mqs__submit">
          <button type="button" className="btn btn--md btn--primary btn--block" onClick={onSubmit}>
            Submit answers
          </button>
        </div>
      ) : null}
    </div>
  );
}
