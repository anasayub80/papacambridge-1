"use client";

import { useBoard, useRecentQualification } from "@/context/board-provider";
import { EXAM_BOARDS, type BoardSlug } from "@/data/boards";
import { getBoardTerms, getQualifications } from "@/data/curriculum";
import { routes } from "@/lib/routes";
import { ChevronRight } from "lucide-react";
import Link from "next/link";

/**
 * All candidate boards as cards. The remembered board carries a "Your board" tag, shown only
 * after a student has chosen one (so nothing is preselected for a first visit).
 */
export function BoardList() {
  const { boardSlug, hasExplicitSelection } = useBoard();

  return (
    <ul className="cards cards--4">
      {EXAM_BOARDS.map((board) => {
        const terms = getBoardTerms(board.slug);
        const qualifications = getQualifications(board.slug);
        const current = hasExplicitSelection && board.slug === boardSlug;
        return (
          <li key={board.slug}>
            <Link href={routes.board(board.slug)} className="card-link">
              <span className="card-link__top">
                <span className="card-link__title">{board.code}</span>
                {current ? <span className="tag tag--accent">Your board</span> : null}
              </span>
              <span className="card-link__name">
                {terms.displayName === board.code ? board.name : terms.displayName}
                <span className="text-muted"> · {board.region}</span>
              </span>
              <span className="card-link__meta">
                <span>{qualifications.map((q) => q.name).join(" · ")}</span>
                <ChevronRight className="card-link__go" width={20} height={20} strokeWidth={2} aria-hidden="true" />
              </span>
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
  return recent === qualification ? <span className="tag">Last viewed</span> : null;
}
