"use client";

import type { SolvedPaperDocument } from "@/lib/yearly-solved-papers/model";
import { AlertTriangle, CheckCircle2 } from "lucide-react";

/*
 * Question/part navigator for a Yearly Solved Past Paper. Mirrors `PartNavigator` from Solve Online
 * (left column from 1061px, left drawer below): shows paper totals and lets the student jump directly
 * to any question or sub-part.
 */

export function SolvedNavigator({
  paper,
  activePartId,
  onGo,
}: {
  paper: SolvedPaperDocument;
  activePartId: string | null;
  onGo: (partId: string) => void;
}) {
  const { summary, questions } = paper;
  return (
    <div className="pa-navi">
      <div className="pa-navi__sum">
        <p className="pa-navi__marks pc-tabular">
          <b>{summary.totalMarks}</b> marks
        </p>
        <p className="pa-navi__sub">
          {summary.questionCount} {summary.questionCount === 1 ? "question" : "questions"}
          {summary.partCount !== summary.questionCount ? ` · ${summary.partCount} parts` : ""}
          {summary.visualCount > 0 ? ` · ${summary.visualCount} ${summary.visualCount === 1 ? "diagram" : "diagrams"}` : ""}
        </p>
      </div>
      <ol className="pa-navi__list">
        {questions.map((group) => (
          <li key={group.id} className="pa-navi__q">
            <span className="pa-navi__num" aria-hidden="true">
              {group.number}
            </span>
            <ul className="pa-navi__parts" aria-label={`Question ${group.number}`}>
              {group.parts.map((part) => {
                const blocked = part.status !== "verified";
                const isActive = activePartId === part.id;
                const label = part.partLabel || String(group.number);
                const accessibleName = `Question ${part.label}: ${part.marks} ${part.marks === 1 ? "mark" : "marks"}${blocked ? ", note attached" : ""}`;
                return (
                  <li key={part.id}>
                    <button
                      type="button"
                      className="pa-tile sp-tile"
                      data-status={blocked ? "review" : "verified"}
                      data-active={isActive ? "" : undefined}
                      onClick={() => onGo(part.id)}
                      aria-label={accessibleName}
                    >
                      <span className="pa-tile__label">{label}</span>
                      <span className="sp-tile__marks pc-tabular">[{part.marks}]</span>
                      {blocked ? (
                        <AlertTriangle width={13} height={13} strokeWidth={2.2} aria-hidden="true" />
                      ) : null}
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
          <CheckCircle2 width={14} height={14} strokeWidth={2.2} aria-hidden="true" /> Solution included
        </span>
        {paper.parts.some((p) => p.status !== "verified") ? (
          <span>
            <AlertTriangle width={14} height={14} strokeWidth={2.2} aria-hidden="true" /> Source gap noted
          </span>
        ) : null}
      </p>
    </div>
  );
}
