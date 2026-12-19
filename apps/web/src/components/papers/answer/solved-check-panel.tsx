"use client";

import type { SolvedPartSolution } from "@/lib/yearly-solved-papers/to-interactive";
import { AlertTriangle, CheckCircle2, CircleCheck, CircleX, Info } from "lucide-react";
import { useState } from "react";
import { SolvedInlineText, SolvedMarkdown } from "../solved/solved-content";

/*
 * Solution reveal + self-marking panel shown inside Solve Online (`PaperQuestionView`) when a
 * student checks a part of an actual `subjects/` paper. Displays the verbatim provided worked
 * solution (markdown, LaTeX math, aligned tables, diagrams, marking notes) and lets the student
 * record their own marks (or grades MCQ choices automatically) into the running paper total.
 */

export function SolvedCheckPanel({
  solution,
  chosenOption,
  savedScore,
  hasNext,
  onSave,
  onReopen,
  onNext,
}: {
  solution: SolvedPartSolution;
  chosenOption: string | null;
  savedScore: number | null;
  hasNext: boolean;
  onSave: (score: number) => void;
  onReopen: () => void;
  onNext: () => void;
}) {
  const isMcq = Boolean(solution.correctChoice);
  const autoRight = isMcq && chosenOption === solution.correctChoice;
  const max = Math.max(0, solution.marks);
  const [selected, setSelected] = useState<number>(savedScore ?? (isMcq ? (autoRight ? max : 0) : max));
  const marked = savedScore !== null;
  const blocked = solution.status !== "verified";

  return (
    <section className="lms sp-check" aria-label={`Worked solution for question ${solution.label}`}>
      <div className="lms__head">
        <h4 className="lms__title">
          <span className="sp-check__title-in">
            <CheckCircle2 width={16} height={16} strokeWidth={2.2} aria-hidden="true" />
            <span>Worked solution</span>
          </span>
        </h4>
        <span className="lms__total pc-tabular" aria-live="polite">
          {marked ? `${savedScore} / ${max}` : `${selected} / ${max}`}
          <span className="lms__total-k">{marked ? (isMcq ? " marked" : " your marks") : isMcq ? "" : " selected"}</span>
        </span>
      </div>

      {isMcq ? (
        <div className="lms__part" data-tone={autoRight ? "good" : "bad"}>
          <p className="lms__verdict">
            {autoRight ? (
              <CircleCheck width={18} height={18} strokeWidth={2.2} aria-hidden="true" />
            ) : (
              <CircleX width={18} height={18} strokeWidth={2.2} aria-hidden="true" />
            )}
            {autoRight
              ? `Correct (${solution.correctChoice})`
              : chosenOption
                ? `Not quite: you chose ${chosenOption}`
                : "No option chosen"}
          </p>
          <p className="lms__answer">
            Correct option: <b>{solution.correctChoice}</b>
          </p>
        </div>
      ) : null}

      {blocked ? (
        <p className="sp-check__warn">
          <AlertTriangle width={15} height={15} strokeWidth={2.2} aria-hidden="true" />
          <span>Source gap noted on this part.</span>
        </p>
      ) : null}

      <div className="sp-sol__body">
        <SolvedMarkdown markdown={solution.answerMarkdown} />
      </div>

      {solution.visuals.length > 0 ? (
        <div className="sp-figs">
          {solution.visuals.map((visual) => (
            <figure key={visual.id} className="sp-fig">
              {visual.assetUrl ? (
                <div className="sp-fig__frame">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={visual.assetUrl} alt={visual.alt_text} loading="lazy" decoding="async" />
                </div>
              ) : null}
              {visual.caption ? (
                <figcaption className="sp-fig__cap">
                  <SolvedInlineText text={visual.caption} />
                </figcaption>
              ) : null}
            </figure>
          ))}
        </div>
      ) : null}

      {solution.markingNote ? (
        <aside className="sp-note" aria-label={`Marking note for question ${solution.label}`}>
          <p className="sp-note__head">
            <Info width={15} height={15} strokeWidth={2} aria-hidden="true" />
            <span>Marking note</span>
          </p>
          <div className="sp-note__body">
            <SolvedInlineText text={solution.markingNote} />
          </div>
        </aside>
      ) : null}

      {!isMcq ? (
        <div className="sp-selfmark">
          {!marked ? (
            <>
              <fieldset className="sp-selfmark__group">
                <legend className="sp-selfmark__legend">How many marks did your answer earn? (0 to {max})</legend>
                <div className="sp-selfmark__pills">
                  {Array.from({ length: max + 1 }, (_, n) => (
                    <button
                      key={n}
                      type="button"
                      className="sp-markpill pc-tabular"
                      aria-pressed={selected === n}
                      onClick={() => setSelected(n)}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </fieldset>
              <div className="lms__actions">
                <button type="button" className="btn btn--primary btn--sm" onClick={() => onSave(selected)}>
                  Save my marks ({selected} / {max})
                </button>
              </div>
            </>
          ) : (
            <div className="lms__actions">
              <p className="lms__saved" role="status">
                You gave yourself {savedScore} of {max}. Your own marking, not an examiner&rsquo;s.
              </p>
              <button
                type="button"
                className="btn btn--neutral btn--sm"
                onClick={() => {
                  setSelected(savedScore);
                  onReopen();
                }}
              >
                Change my marks
              </button>
              {hasNext ? (
                <button type="button" className="btn btn--primary btn--sm" onClick={onNext}>
                  Next part
                </button>
              ) : null}
            </div>
          )}
        </div>
      ) : hasNext ? (
        <div className="lms__actions">
          <button type="button" className="btn btn--primary btn--sm" onClick={onNext}>
            Next part
          </button>
        </div>
      ) : null}
    </section>
  );
}
