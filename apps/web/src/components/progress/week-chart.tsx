"use client";

import { MIN_QUESTIONS, percent, type WeekPoint } from "@/lib/progress/aggregate";
import type { MarkingSource } from "@/lib/progress/evidence";
import { formatShortDay } from "@/lib/calendar-date";
import { useId } from "react";

const SHORT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const weekLabel = (week: string) => SHORT.format(new Date(`${week}T00:00:00Z`));

/**
 * Share of marks by week for one marking source: one series, so no legend (the title names it).
 * Weeks with fewer than MIN_QUESTIONS marked answers get no bar ("too few"). The table below holds
 * every number, for screen readers and anyone who prefers it.
 */
export function WeekChart({ points, source, title }: { points: readonly WeekPoint[]; source: MarkingSource; title: string }) {
  const id = useId();
  const rows = points.map((point) => {
    const marks = point.bySource[source];
    return { week: point.week, marks, value: marks.count >= MIN_QUESTIONS ? percent(marks) : null };
  });
  const shown = rows.filter((row) => row.value !== null);
  const summary = shown.length
    ? `${title}: ${shown.map((row) => `week of ${weekLabel(row.week)} ${row.value}%`).join(", ")}. Weeks with fewer than ${MIN_QUESTIONS} marked answers have no bar.`
    : `${title}: no week has enough marked answers yet.`;
  return (
    <figure className="prg-chart" aria-labelledby={`${id}-t`}>
      <figcaption className="prg-chart__title" id={`${id}-t`}>
        {title}
      </figcaption>
      <div className="prg-chart__plot" role="img" aria-label={summary}>
        <div className="prg-chart__grid" aria-hidden="true">
          <span data-at="100">100%</span>
          <span data-at="50">50%</span>
          <span data-at="0">0%</span>
        </div>
        <div className="prg-chart__cols">
          {rows.map((row) => (
            <div className="prg-chart__col" key={row.week} aria-hidden="true">
              <div className="prg-chart__track">
                {row.value !== null ? (
                  <span className="prg-chart__bar" style={{ height: `${Math.max(row.value, 2)}%` }} data-tip={`${row.value}% · ${row.marks.count} answers`} />
                ) : (
                  <span className="prg-chart__none" data-tip={row.marks.count ? `${row.marks.count} answer${row.marks.count === 1 ? "" : "s"}: too few` : "No answers"} />
                )}
              </div>
              <span className="prg-chart__x">{weekLabel(row.week)}</span>
            </div>
          ))}
        </div>
      </div>
      <details className="prg-chart__table">
        <summary>Show as a table</summary>
        <table>
          <caption className="sr-only">{title}</caption>
          <thead>
            <tr>
              <th scope="col">Week starting</th>
              <th scope="col">Marked answers</th>
              <th scope="col">Marks</th>
              <th scope="col">Share</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.week}>
                <th scope="row">{formatShortDay(row.week)}</th>
                <td>{row.marks.count}</td>
                <td>{row.marks.count ? `${row.marks.earned} of ${row.marks.available}` : "–"}</td>
                <td>{row.value !== null ? `${row.value}%` : row.marks.count ? "Too few answers" : "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
