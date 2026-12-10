"use client";

import type { QuestionProgress } from "@/lib/assessment/attempt";
import { REVIEW_FILTERS, type ResultRow, type ReviewFilter } from "@/lib/assessment/results";
import { useRadioGroup } from "@papacambridge/ui";
import { Check, ChevronLeft, ChevronRight, ClipboardCheck, Flag, SkipForward, X } from "lucide-react";
import { memo, useMemo, useState } from "react";

/*
 * The assessment question navigator (Phase 1B.8), on the MCQ solver's `.mqn` grid. Every state comes
 * from the attempt: answered, partly answered (some parts of a multi-part question) or not answered,
 * flagged, and after submission marked, awaiting the student's marking, correct or incorrect. Each
 * state has text and an icon or outline as well as colour. Correctness never shows before submission.
 */

export interface NavItem {
  readonly id: string;
  readonly progress: QuestionProgress;
  readonly flagged: boolean;
  /** After submission only. */
  readonly row: ResultRow | null;
  readonly reviewed: boolean;
}

type ExamFilter = "all" | "unanswered" | "partial" | "flagged";
const EXAM_FILTERS: readonly { id: ExamFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "unanswered", label: "Not answered" },
  { id: "partial", label: "Partly answered" },
  { id: "flagged", label: "Flagged" },
];

const PROGRESS_TEXT: Record<QuestionProgress, string> = { answered: "answered", partial: "partly answered", unanswered: "not answered" };

export function describeItem(item: NavItem, current: boolean): string {
  const parts: string[] = [];
  if (item.row) {
    const row = item.row;
    if (row.state === "correct") parts.push(`correct, ${row.score} of ${row.max}`);
    else if (row.state === "incorrect") parts.push(`incorrect, 0 of ${row.max}`);
    else if (row.state === "awaiting") parts.push(item.progress === "partial" ? "partly answered, awaiting your marking" : "answered, awaiting your marking");
    else if (row.state === "self-marked") parts.push(`marked by you, ${row.score} of ${row.max}`);
    else if (row.state === "unanswered") parts.push("not answered, 0 marks");
    else parts.push("being marked");
    if (item.progress === "partial" && row.state !== "awaiting") parts.push("partly answered");
    if (item.reviewed) parts.push("reviewed");
  } else parts.push(PROGRESS_TEXT[item.progress]);
  if (item.flagged) parts.push("flagged");
  if (current) parts.push("current question");
  return parts.join(", ");
}

function matchesExam(filter: ExamFilter, item: NavItem): boolean {
  return filter === "all" || (filter === "flagged" ? item.flagged : item.progress === filter);
}

function matchesReview(filter: ReviewFilter, item: NavItem): boolean {
  const row = item.row;
  if (!row) return filter === "all";
  switch (filter) {
    case "all":
      return true;
    case "incorrect":
      return row.state === "incorrect";
    case "unanswered":
      return item.progress === "unanswered";
    case "partial":
      return item.progress === "partial";
    case "flagged":
      return item.flagged;
    case "lost":
      return row.lost !== null && row.lost > 0;
    case "awaiting":
      return row.state === "awaiting";
  }
}

export interface ExamNavigatorProps {
  readonly items: readonly NavItem[];
  readonly current: number;
  readonly review: boolean;
  /** The review filter (held in the URL by the workspace). */
  readonly reviewFilter: ReviewFilter;
  readonly onReviewFilter: (filter: ReviewFilter) => void;
  readonly onGo: (index: number) => void;
}

function resultOf(row: ResultRow | null): string | undefined {
  if (!row) return undefined;
  if (row.state === "correct") return "correct";
  if (row.state === "incorrect") return "incorrect";
  if (row.state === "awaiting") return "awaiting";
  if (row.state === "self-marked") return row.score !== null && row.score >= row.max ? "full" : "part";
  return undefined;
}

function nextFrom(items: readonly NavItem[], from: number, match: (item: NavItem) => boolean): number | null {
  for (let step = 1; step <= items.length; step++) {
    const index = (from + step) % items.length;
    if (match(items[index]!)) return index;
  }
  return null;
}

function NavigatorBase({ items, current, review, reviewFilter, onReviewFilter, onGo }: ExamNavigatorProps) {
  const [examFilter, setExamFilter] = useState<ExamFilter>("all");
  const examRadio = useRadioGroup({ values: EXAM_FILTERS.map((f) => f.id), value: examFilter, onChange: setExamFilter });
  const reviewRadio = useRadioGroup({ values: REVIEW_FILTERS.map((f) => f.id), value: reviewFilter, onChange: onReviewFilter });
  const counts = useMemo(
    () => ({
      exam: Object.fromEntries(EXAM_FILTERS.map((f) => [f.id, items.filter((item) => matchesExam(f.id, item)).length])) as Record<ExamFilter, number>,
      review: Object.fromEntries(REVIEW_FILTERS.map((f) => [f.id, items.filter((item) => matchesReview(f.id, item)).length])) as Record<ReviewFilter, number>,
    }),
    [items],
  );
  const answered = items.filter((item) => item.progress === "answered").length;
  const partial = items.filter((item) => item.progress === "partial").length;
  const shown = items.map((item, index) => ({ item, index })).filter(({ item }) => (review ? matchesReview(reviewFilter, item) : matchesExam(examFilter, item)));
  const activeLabel = review ? REVIEW_FILTERS.find((f) => f.id === reviewFilter)!.label : EXAM_FILTERS.find((f) => f.id === examFilter)!.label;

  const jump = (match: (item: NavItem) => boolean) => {
    const target = nextFrom(items, current, match);
    if (target !== null) onGo(target);
  };

  return (
    <div className="mqn xnav">
      <p className="mqn__count">
        <strong>{answered}</strong> of {items.length} answered{partial ? ` · ${partial} partly` : ""}
      </p>
      {review ? (
        <div className="mqn__filters" role="radiogroup" aria-label="Show questions">
          {REVIEW_FILTERS.map((f) => (
            <button key={f.id} type="button" className="mqn__filter" {...reviewRadio(f.id)} onClick={() => onReviewFilter(f.id)}>
              {f.label} <span className="mqn__n">{counts.review[f.id]}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="mqn__filters" role="radiogroup" aria-label="Show questions">
          {EXAM_FILTERS.map((f) => (
            <button key={f.id} type="button" className="mqn__filter" {...examRadio(f.id)} onClick={() => setExamFilter(f.id)}>
              {f.label} <span className="mqn__n">{counts.exam[f.id]}</span>
            </button>
          ))}
        </div>
      )}
      {shown.length ? (
        <ol className="mqn__grid" aria-label={`Questions${(review ? reviewFilter : examFilter) === "all" ? "" : `: ${activeLabel.toLowerCase()}`}`}>
          {shown.map(({ item, index }) => {
            const result = resultOf(item.row);
            return (
              <li key={item.id}>
                <button
                  type="button"
                  className="mqn__q"
                  data-answered={item.progress === "answered" && !item.row ? "" : undefined}
                  data-partial={item.progress === "partial" && !item.row ? "" : undefined}
                  data-result={result}
                  aria-current={index === current ? "step" : undefined}
                  aria-label={`Question ${index + 1}: ${describeItem(item, index === current)}`}
                  onClick={() => onGo(index)}
                >
                  <span className="mqn__num">{index + 1}</span>
                  <span className="mqn__marks" aria-hidden="true">
                    {result === "correct" || result === "full" ? <Check width={12} height={12} strokeWidth={3} /> : null}
                    {result === "incorrect" ? <X width={12} height={12} strokeWidth={3} /> : null}
                    {result === "awaiting" ? <ClipboardCheck width={12} height={12} strokeWidth={2.5} /> : null}
                    {item.flagged ? <Flag width={11} height={11} strokeWidth={2.5} fill="currentColor" /> : null}
                  </span>
                  {item.progress === "partial" && !item.row ? <span className="xnav__half" aria-hidden="true" /> : null}
                </button>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="mqn__empty">No questions here: {activeLabel.toLowerCase()} has none.</p>
      )}
      <div className="mqn__jump xnav__jump">
        {review ? (
          <>
            <button type="button" className="btn btn--sm btn--neutral" onClick={() => jump((item) => item.row?.state === "awaiting")} disabled={!counts.review.awaiting}>
              <ClipboardCheck width={16} height={16} strokeWidth={2} aria-hidden="true" />
              Next to mark
            </button>
            <button type="button" className="btn btn--sm btn--neutral" onClick={() => jump((item) => Boolean(item.row && item.row.lost !== null && item.row.lost > 0))} disabled={!counts.review.lost}>
              <SkipForward width={16} height={16} strokeWidth={2} aria-hidden="true" />
              Next lost marks
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn--sm btn--neutral" onClick={() => jump((item) => item.progress === "unanswered")} disabled={!counts.exam.unanswered}>
              <SkipForward width={16} height={16} strokeWidth={2} aria-hidden="true" />
              Next not answered
            </button>
            <button type="button" className="btn btn--sm btn--neutral" onClick={() => jump((item) => item.progress === "partial")} disabled={!counts.exam.partial}>
              <SkipForward width={16} height={16} strokeWidth={2} aria-hidden="true" />
              Next partly answered
            </button>
            <button type="button" className="btn btn--sm btn--neutral" onClick={() => jump((item) => item.flagged)} disabled={!counts.exam.flagged}>
              <Flag width={16} height={16} strokeWidth={2} aria-hidden="true" />
              Next flagged
            </button>
          </>
        )}
        <div className="xnav__step">
          <button type="button" className="btn btn--sm btn--neutral" onClick={() => onGo(current - 1)} disabled={current === 0} aria-label="Previous question">
            <ChevronLeft width={16} height={16} strokeWidth={2} aria-hidden="true" />
            Previous
          </button>
          <button type="button" className="btn btn--sm btn--neutral" onClick={() => onGo(current + 1)} disabled={current >= items.length - 1} aria-label="Next question">
            Next
            <ChevronRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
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
          {review ? (
            <>
              <li>
                <Check width={14} height={14} strokeWidth={3} aria-hidden="true" /> Correct, or full marks from your own marking
              </li>
              <li>
                <X width={14} height={14} strokeWidth={3} aria-hidden="true" /> Incorrect
              </li>
              <li>
                <ClipboardCheck width={14} height={14} strokeWidth={2.5} aria-hidden="true" /> Answered, waiting for your marking
              </li>
              <li>
                <span className="mqn__sw xnav__sw xnav__sw--part" aria-hidden="true" /> Marked by you, some marks lost
              </li>
              <li>
                <span className="mqn__sw" aria-hidden="true" /> Not answered
              </li>
            </>
          ) : (
            <>
              <li>
                <span className="mqn__sw xnav__sw xnav__sw--answered" aria-hidden="true" /> Answered (every part)
              </li>
              <li>
                <span className="mqn__sw xnav__sw xnav__sw--partial" aria-hidden="true" /> Partly answered (some parts)
              </li>
              <li>
                <span className="mqn__sw" aria-hidden="true" /> Not answered
              </li>
            </>
          )}
          <li>
            <Flag width={14} height={14} strokeWidth={2.5} fill="currentColor" aria-hidden="true" /> Flagged to come back to
          </li>
        </ul>
      </details>
    </div>
  );
}

export const ExamNavigator = memo(NavigatorBase);
