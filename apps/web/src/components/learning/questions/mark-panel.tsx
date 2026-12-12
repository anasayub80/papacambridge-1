"use client";

import { InlineRun } from "@/components/mcq/solver/content";
import type { QuestionScheme, TopicQuestion } from "@/data/learning/model";
import { choiceScore, partScore, questionScore } from "@/lib/learning/marking";
import type { QuestionAttempt } from "@/lib/learning/records";
import { CircleCheck, CircleX, RotateCcw } from "lucide-react";
import { ContentBlocks } from "../content/blocks";

/*
 * The mark scheme beside (or below) the student's answer (Phase 1B.4). Written parts: the student
 * ticks each point their answer earns; the part total is capped at its marks ("any 3 from" too),
 * and Save my marks records the score as the student's own. Multiple-choice parts are marked by
 * the key at once. Then the brief answer, the worked solution, why, and common mistakes.
 */

export function MarkPanel({
  question,
  scheme,
  attempt,
  number,
  onAward,
  onSave,
  onRetry,
  onNext,
  hasNext,
  onChangeMarks,
  note,
  savedText,
  nextLabel = "Next question",
}: {
  /** The question (or, for an interactive paper, one part of it) being marked. */
  question: Pick<TopicQuestion, "id" | "marking" | "parts">;
  scheme: QuestionScheme;
  attempt: QuestionAttempt;
  /** Names the scheme for screen readers: 3, or "1(a)" for one part of a paper. */
  number: number | string;
  onAward: (partId: string, pointIds: string[]) => void;
  onSave: (score: number) => void;
  /** Null hides "Try again" (an exam review never changes the submitted answer in place). */
  onRetry: (() => void) | null;
  onNext: () => void;
  hasNext: boolean;
  /** Reopens saved self-marks for changes (exam review); absent where marks are final. */
  onChangeMarks?: () => void;
  /** Replaces the closing note (an exam review names its own source). */
  note?: string;
  /** Replaces the "marked" line (an unanswered exam question scores 0 without being marked). */
  savedText?: string;
  /** The Next button's text ("Next part" in an interactive paper). */
  nextLabel?: string;
}) {
  const auto = question.marking === "auto";
  const live = questionScore(question, scheme, attempt.awarded, attempt.answers);
  const marked = attempt.score !== null;
  const headingId = `ms-${question.id.replace(/[^a-z0-9]/gi, "-")}`;

  return (
    <section className="lms" aria-labelledby={headingId}>
      <div className="lms__head">
        <h3 id={headingId} className="lms__title">
          Mark scheme<span className="sr-only"> for question {number}</span>
        </h3>
        <span className="lms__total pc-tabular" aria-live="polite">
          {marked ? `${attempt.score} / ${attempt.max}` : `${live.score} / ${live.max}`}
          <span className="lms__total-k">{marked ? (auto ? " marked" : " your marks") : auto ? "" : " so far"}</span>
        </span>
      </div>

      {scheme.parts.map((partScheme) => {
        const part = question.parts.find((entry) => entry.id === partScheme.partId);
        if (!part) return null;
        const awarded = attempt.awarded[part.id] ?? [];
        if (part.response === "choice") {
          const chosen = attempt.answers[part.id]?.choice ?? null;
          const right = choiceScore(partScheme, attempt.answers[part.id]) > 0;
          return (
            <div key={part.id} className="lms__part" data-tone={right ? "good" : "bad"}>
              <p className="lms__verdict">
                {right ? <CircleCheck width={18} height={18} strokeWidth={2.2} aria-hidden="true" /> : <CircleX width={18} height={18} strokeWidth={2.2} aria-hidden="true" />}
                {right ? "Correct" : chosen ? `Not quite: you chose ${chosen}` : "No option chosen"}
              </p>
              <p className="lms__answer">
                Correct answer: <b>{partScheme.correct}</b>
              </p>
            </div>
          );
        }
        const { score, raw, capped } = partScore(partScheme, awarded);
        const limit = Math.min(partScheme.max, partScheme.anyOf ?? partScheme.max);
        return (
          <fieldset key={part.id} className="lms__part" disabled={marked}>
            <legend className="lms__legend">
              {part.label ? `${part.label} · ` : ""}
              {part.marks} mark{part.marks === 1 ? "" : "s"}
              <span className="lms__part-score pc-tabular">
                {score} / {part.marks}
              </span>
            </legend>
            {partScheme.answer ? (
              <p className="lms__brief">
                <span className="lms__k">Answer</span> <InlineRun content={partScheme.answer} />
              </p>
            ) : null}
            {partScheme.anyOf && partScheme.points.length > partScheme.anyOf ? (
              <p className="lms__any">Any {partScheme.anyOf} from:</p>
            ) : null}
            <ul className="lms__points">
              {partScheme.points.map((point) => {
                const checked = awarded.includes(point.id);
                return (
                  <li key={point.id}>
                    <label className="lms__point" data-checked={checked ? "" : undefined}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(event) =>
                          onAward(part.id, event.target.checked ? [...awarded, point.id] : awarded.filter((id) => id !== point.id))
                        }
                      />
                      <span className="lms__point-text">
                        <InlineRun content={point.c} />
                        {point.accept?.length ? (
                          <span className="lms__alt">
                            Accept:{" "}
                            {point.accept.map((alt, i) => (
                              <span key={i}>
                                {i ? "; " : ""}
                                <InlineRun content={alt} />
                              </span>
                            ))}
                          </span>
                        ) : null}
                        {point.reject?.length ? (
                          <span className="lms__alt">
                            Don&rsquo;t accept:{" "}
                            {point.reject.map((alt, i) => (
                              <span key={i}>
                                {i ? "; " : ""}
                                <InlineRun content={alt} />
                              </span>
                            ))}
                          </span>
                        ) : null}
                      </span>
                      <span className="lms__pm pc-tabular">
                        {point.marks} mark{point.marks === 1 ? "" : "s"}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
            {capped ? (
              <p className="lms__cap" role="status">
                You ticked {raw} marks&rsquo; worth; this part is capped at {limit}.
              </p>
            ) : null}
          </fieldset>
        );
      })}

      <div className="lms__actions">
        {!marked && !auto ? (
          <button type="button" className="btn btn--primary btn--sm" onClick={() => onSave(live.score)}>
            Save my marks ({live.score} / {live.max})
          </button>
        ) : null}
        {marked ? (
          <p className="lms__saved" role="status">
            {savedText ?? (auto ? `Marked: ${attempt.score} of ${attempt.max}.` : `You gave yourself ${attempt.score} of ${attempt.max}. Your own marking, not an examiner's.`)}
          </p>
        ) : null}
        {marked && !auto && onChangeMarks ? (
          <button type="button" className="btn btn--neutral btn--sm" onClick={onChangeMarks}>
            Change my marks
          </button>
        ) : null}
        {marked && onRetry ? (
          <button type="button" className="btn btn--neutral btn--sm" onClick={onRetry}>
            <RotateCcw width={16} height={16} strokeWidth={2} aria-hidden="true" />
            Try again
          </button>
        ) : null}
        {hasNext ? (
          <button type="button" className={`btn btn--sm ${marked ? "btn--primary" : "btn--neutral"}`} onClick={onNext}>
            {nextLabel}
          </button>
        ) : null}
      </div>
      {attempt.history.length ? (
        <p className="lms__history">
          Earlier tries: {attempt.history.map((entry) => `${entry.score} / ${attempt.max}`).join(", ")}
        </p>
      ) : null}

      {scheme.worked.length ? (
        <details className="lms__more" open>
          <summary>Worked solution</summary>
          <ContentBlocks blocks={scheme.worked} headingLevel={4} />
        </details>
      ) : null}
      {scheme.explanation.length ? (
        <details className="lms__more" open={!scheme.worked.length}>
          <summary>Why</summary>
          <ContentBlocks blocks={scheme.explanation} headingLevel={4} />
        </details>
      ) : null}
      {scheme.mistakes.length ? (
        <details className="lms__more">
          <summary>Common mistakes</summary>
          <ul className="lc-ul">
            {scheme.mistakes.map((mistake, i) => (
              <li key={i}>
                <InlineRun content={mistake} />
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      <p className="lms__note">{note ?? "Sample mark scheme written for this synthetic question, not an examiner’s scheme."}</p>
    </section>
  );
}
