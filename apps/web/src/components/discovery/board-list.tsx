"use client";

import { useBoard, useRecentQualification } from "@/context/board-provider";
import { EXAM_BOARDS, type BoardSlug } from "@/data/boards";
import { getBoardTerms, getQualifications } from "@/data/curriculum";
import { routes } from "@/lib/routes";
import { Badge, cn } from "@papacambridge/ui";
import Link from "next/link";
import { ROW_ITEM, ROW_LINK, ROW_LIST, RowArrow } from "./rows";

/**
 * All candidate boards. The remembered board is marked with a red bar and a "Your board" label,
 * shown only after a student has chosen one (so nothing is preselected for a first visit).
 */
export function BoardList() {
  const { boardSlug, hasExplicitSelection } = useBoard();

  return (
    <ul className={cn(ROW_LIST, "md:grid-cols-2 md:gap-x-10")}>
      {EXAM_BOARDS.map((board) => {
        const terms = getBoardTerms(board.slug);
        const qualifications = getQualifications(board.slug);
        const current = hasExplicitSelection && board.slug === boardSlug;
        return (
          <li key={board.slug} className={ROW_ITEM}>
            <Link href={routes.board(board.slug)} className={ROW_LINK}>
              <span
                aria-hidden="true"
                className={cn(
                  "h-10 w-[3px] shrink-0 rounded-full transition-colors",
                  current ? "bg-accent" : "bg-border-strong",
                )}
              />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <span className="text-[17px] font-semibold tracking-[-0.01em] text-text">
                    {board.code}
                  </span>
                  {current ? <Badge tone="accent">Your board</Badge> : null}
                </span>
                <span className="mt-0.5 block text-[14px] text-text-secondary">
                  {terms.displayName === board.code ? board.name : terms.displayName}
                  <span className="text-muted"> · {board.region}</span>
                </span>
                <span className="mt-1 block text-[13px] text-muted">
                  {qualifications.map((q) => q.name).join(" · ")}
                </span>
              </span>
              <RowArrow />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Marks the qualification a student last browsed on this board. */
export function LastViewedBadge({
  board,
  qualification,
}: {
  board: BoardSlug;
  qualification: string;
}) {
  const recent = useRecentQualification(board);
  return recent === qualification ? <Badge tone="neutral">Last viewed</Badge> : null;
}
