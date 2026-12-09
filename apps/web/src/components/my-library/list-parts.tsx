"use client";

import { EmptyNote } from "@/components/learner/parts";
import type { BoardSlug } from "@/data/boards";
import { contextLabel } from "@/data/learner";
import { plural } from "@/data/pro-sessions";
import { boardFirst } from "@/lib/library/model";
import { useState, type ReactNode } from "react";

/** A list that shows its first `step` items and a "Show N more" button (no paging, no route change). */
export function useShowMore(total: number, step = 20): { readonly shown: number; readonly more: ReactNode } {
  const [shown, setShown] = useState(step);
  const left = total - shown;
  return {
    shown,
    more:
      left > 0 ? (
        <p className="mlib-more">
          <button type="button" className="btn btn--neutral btn--sm" onClick={() => setShown((value) => value + step)}>
            Show {Math.min(step, left)} more
          </button>
          <span>{plural(left, "more item")} not shown</span>
        </p>
      ) : null,
  };
}

/** No item matches the search or filters (the list itself isn't empty). */
export function NoMatch({ what, onClear }: { what: string; onClear: () => void }) {
  return (
    <EmptyNote
      title={`No ${what} match`}
      action={
        <button type="button" className="btn btn--neutral btn--sm" onClick={onClear}>
          Clear filters
        </button>
      }
    >
      Try another word, or clear the filters to see everything again.
    </EmptyNote>
  );
}

/** What a section says when it fails: its own data source, or the reviewer's simulated failure. */
export function failureText(what: string, real: boolean): ReactNode {
  return (
    <>
      <b>{what} didn&rsquo;t load.</b> Everything else in My Library still works.{real ? null : " This failure is simulated."}
    </>
  );
}

/** "Showing 3 of 7 study packs" / "7 study packs". */
export function resultText(shown: number, total: number, one: string, many?: string): string {
  return shown === total ? plural(total, one, many) : `Showing ${shown} of ${plural(total, one, many)}`;
}

export interface ContextGroup<T> {
  readonly id: "context" | "other";
  readonly label: string | null;
  readonly items: readonly T[];
}

/**
 * The student's board and qualification first, then the rest under "Other boards and
 * qualifications": purchases elsewhere are never hidden. One group (no headings) when the student
 * has no study context or everything is in one of the two.
 */
export function contextGroups<T>(items: readonly T[], subjectOf: (item: T) => string | null, board: BoardSlug | null, qualification: string | null): ContextGroup<T>[] {
  const keyed = items.map((item) => ({ item, subjectKey: subjectOf(item) }));
  const ordered = boardFirst(keyed, board, qualification).map(({ item }) => item);
  if (!board || !qualification) return [{ id: "context", label: null, items: ordered }];
  const inContext = (item: T) => Boolean(subjectOf(item)?.startsWith(`${board}/${qualification}/`));
  const mine = ordered.filter(inContext);
  const other = ordered.filter((item) => !inContext(item));
  if (!mine.length || !other.length) return [{ id: "context", label: null, items: ordered }];
  return [
    { id: "context", label: `${contextLabel(board, qualification)} · your study context`, items: mine },
    { id: "other", label: "Other boards and qualifications", items: other },
  ];
}
