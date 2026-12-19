"use client";

import "@/app/content.css";
import "@/app/features/demos/ultra-ai-reasoning.css";
import { InlineRun, MathRun } from "@/components/mcq/solver/content";
import type { UltraAiReasoningDemoSetup } from "@/data/features/ultra-ai-reasoning-demo";
import { ListChecks, RotateCcw, StepForward } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

/*
 * The Ultra AI Reasoning page's DESIGN PREVIEW (owner brief, 19 Dec 2026, Phase 5). Nothing is built
 * and no AI is connected, so this shows a proposed layout for step-by-step working, labelled as planned
 * output written in advance: a two-stage question, then its working revealed one step at a time (what
 * is being done, why, and the working, drawn by the solver's own maths renderer), with "Show all
 * steps" and "Start again". It sends, stores and saves nothing; state lives in this component only.
 * Each new step is announced; focus moves to the answer once every step is shown.
 */

type Focus = "answer" | "first";

export default function UltraAiReasoningDemo({ setup }: { setup: UltraAiReasoningDemoSetup }) {
  const [shown, setShown] = useState(0);
  const [announce, setAnnounce] = useState("");
  const pendingFocus = useRef<Focus | null>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const answerRef = useRef<HTMLDivElement>(null);
  const questionId = useId();
  const workId = useId();

  const total = setup.steps.length;
  const done = shown === total;

  // Focus moves only when the control that was pressed goes away: to the answer, or back to the start.
  useEffect(() => {
    const want = pendingFocus.current;
    if (!want) return;
    pendingFocus.current = null;
    (want === "answer" ? answerRef.current : nextRef.current)?.focus();
  });

  const reveal = (count: number) => {
    const step = setup.steps[count - 1]!;
    setShown(count);
    if (count === total) {
      setAnnounce(`All ${total} steps shown, with the answer.`);
      pendingFocus.current = "answer";
    } else {
      setAnnounce(`Step ${count} of ${total}: ${step.label}.`);
    }
  };

  const reset = (moveFocus: boolean) => {
    setShown(0);
    setAnnounce("");
    if (moveFocus) pendingFocus.current = "first";
  };

  return (
    <div className="fl-rsn">
      <div className="fl-rsn__bar">
        <p className="fl-rsn__title">
          <span>{setup.title}</span>
          <small>{setup.detail}</small>
        </p>
        <span className="tag tag--amber">Design preview</span>
        <button type="button" className="btn btn--sm btn--neutral fl-rsn__reset" onClick={() => reset(false)}>
          <RotateCcw width={16} height={16} strokeWidth={2} aria-hidden="true" />
          Start again
        </button>
      </div>

      <div className="fl-rsn__body">
        <section className="fl-rsn__q" aria-labelledby={questionId}>
          <h3 id={questionId} className="fl-rsn__k">
            Question
          </h3>
          <p className="fl-rsn__stem">
            <InlineRun content={setup.question} />
          </p>
          <ol className="fl-rsn__parts">
            {setup.parts.map((part) => (
              <li key={part.label}>
                <span className="fl-rsn__pl">{part.label}</span>
                <span>
                  <InlineRun content={part.text} />
                </span>
              </li>
            ))}
          </ol>
          <p className="fl-rsn__about">Written in advance to show the planned layout. Not AI output.</p>
        </section>

        <section className="fl-rsn__work" aria-labelledby={workId}>
          <div className="fl-rsn__head">
            <h3 id={workId} className="fl-rsn__k">
              Reasoning
            </h3>
            <p className="fl-rsn__count">{shown === 0 ? `${total} steps` : `Step ${shown} of ${total}`}</p>
          </div>

          <ol className="fl-rsn__steps">
            {setup.steps.map((step, index) => {
              const open = index < shown;
              return (
                <li key={index} data-state={open ? "shown" : "hidden"}>
                  <span className="fl-rsn__n" aria-hidden="true">
                    {index + 1}
                  </span>
                  {open ? (
                    <div className="fl-rsn__step">
                      <h4 className="fl-rsn__label">
                        <span className="sr-only">Step {index + 1}:</span> {step.label}
                      </h4>
                      <p className="fl-rsn__why">{step.text}</p>
                      <p className="fl-rsn__line mqm">
                        <MathRun nodes={step.working} />
                      </p>
                    </div>
                  ) : (
                    <p className="fl-rsn__hidden">
                      Step {index + 1}
                      <span className="sr-only">, not shown yet</span>
                    </p>
                  )}
                </li>
              );
            })}
          </ol>

          {done ? (
            <div className="fl-rsn__answer" ref={answerRef} tabIndex={-1} role="group" aria-labelledby={`${workId}-answer`}>
              <p id={`${workId}-answer`} className="fl-rsn__answer-k">
                Answer
              </p>
              <ul className="fl-rsn__answers">
                {setup.answers.map((answer) => (
                  <li key={answer.label}>
                    <span className="fl-rsn__pl">{answer.label}</span>
                    <span className="mqm">
                      <MathRun nodes={answer.value} />
                    </span>
                  </li>
                ))}
              </ul>
              <p className="fl-rsn__check">Check the method against your mark scheme.</p>
            </div>
          ) : null}

          <div className="fl-rsn__ctrls">
            {done ? (
              <button type="button" className="btn btn--sm btn--outline" onClick={() => reset(true)}>
                <RotateCcw width={16} height={16} strokeWidth={2} aria-hidden="true" />
                Start again
              </button>
            ) : (
              <>
                <button type="button" ref={nextRef} className="btn btn--sm btn--primary fl-rsn__next" onClick={() => reveal(shown + 1)}>
                  <StepForward width={16} height={16} strokeWidth={2} aria-hidden="true" />
                  {shown === 0 ? "Work through it" : "Next step"}
                </button>
                <button type="button" className="btn btn--sm btn--neutral" onClick={() => reveal(total)}>
                  <ListChecks width={16} height={16} strokeWidth={2} aria-hidden="true" />
                  Show all steps
                </button>
              </>
            )}
          </div>
          <p className="sr-only" aria-live="polite">
            {announce}
          </p>
        </section>
      </div>
    </div>
  );
}
