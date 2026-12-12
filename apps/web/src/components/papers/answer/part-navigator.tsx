"use client";

import type { InteractivePaper } from "@/data/papers/interactive/model";
import { partState, type PaperAttempt, type PaperTotals } from "@/lib/papers/attempt";
import { CircleCheck, CircleDashed, ClipboardCheck, PencilLine } from "lucide-react";
import { STATE_TEXT } from "./paper-question";

/*
 * Every part of the paper as a tile, grouped by question (left column from 1061px, a drawer below).
 * A tile shows its state as an icon and words for screen readers, and the student's own marks once
 * marked, so colour is never the only signal.
 */

const ICONS = { unanswered: CircleDashed, answered: PencilLine, checked: ClipboardCheck, marked: CircleCheck } as const;

export function PartNavigator({
  paper,
  attempt,
  totals,
  onGo,
}: {
  paper: InteractivePaper;
  attempt: PaperAttempt;
  totals: PaperTotals;
  onGo: (partId: string) => void;
}) {
  return (
    <div className="pa-navi">
      <div className="pa-navi__sum">
        <p className="pa-navi__marks pc-tabular">
          <b>{totals.earned}</b> of {totals.total} marks
        </p>
        <p className="pa-navi__sub">
          {totals.marked} of {totals.parts} parts marked · {totals.answered} answered
        </p>
        <div className="pa-navi__bar" aria-hidden="true">
          <span style={{ width: `${totals.total ? (totals.markedMax / totals.total) * 100 : 0}%` }} />
          <span style={{ width: `${totals.total ? (totals.earned / totals.total) * 100 : 0}%` }} />
        </div>
      </div>
      <ol className="pa-navi__list">
        {paper.questions.map((question) => (
          <li key={question.id} className="pa-navi__q">
            <span className="pa-navi__num" aria-hidden="true">
              {question.number}
            </span>
            <ul className="pa-navi__parts" aria-label={`Question ${question.number}`}>
              {question.parts.map((part) => {
                const ref = attempt.parts.find((entry) => entry.id === part.id);
                const state = ref ? partState(attempt, ref) : "unanswered";
                const Icon = ICONS[state];
                const score = attempt.marks[part.id]?.score;
                const name = `Question ${question.number}${part.label}`;
                const detail = state === "marked" && score != null ? `marked ${score} of ${part.marks}` : `${STATE_TEXT[state].toLowerCase()}, ${part.marks} mark${part.marks === 1 ? "" : "s"}`;
                return (
                  <li key={part.id}>
                    <button
                      type="button"
                      className="pa-tile"
                      data-state={state}
                      data-full={state === "marked" && score === part.marks ? "" : undefined}
                      onClick={() => onGo(part.id)}
                      aria-label={`${name}: ${detail}`}
                    >
                      <span className="pa-tile__label">{part.label || question.number}</span>
                      {state === "marked" && score != null ? (
                        <span className="pa-tile__score pc-tabular">
                          {score}/{part.marks}
                        </span>
                      ) : (
                        <Icon width={14} height={14} strokeWidth={2.2} aria-hidden="true" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ol>
      <p className="pa-navi__key">
        <span>
          <CircleDashed width={14} height={14} strokeWidth={2.2} aria-hidden="true" /> Not answered
        </span>
        <span>
          <PencilLine width={14} height={14} strokeWidth={2.2} aria-hidden="true" /> Answered
        </span>
        <span>
          <ClipboardCheck width={14} height={14} strokeWidth={2.2} aria-hidden="true" /> Checked, to mark
        </span>
        <span>
          <CircleCheck width={14} height={14} strokeWidth={2.2} aria-hidden="true" /> Marked
        </span>
      </p>
    </div>
  );
}
