"use client";

import { useBoard, useBoardPicker } from "@/context/board-provider";
import { BOARD_SLUGS, EXAM_BOARDS, type BoardSlug } from "@/data/boards";
import { NavPopover, cn, useRadioGroup } from "@papacambridge/ui";
import { ArrowRight, Check, ChevronDown } from "lucide-react";
import { routes } from "@/lib/routes";
import Link from "next/link";
import { useState } from "react";

export interface BoardSelectorProps {
  /** Kept for callers; the pill is the same size everywhere. */
  compact?: boolean;
  align?: "start" | "center" | "end";
  onBoardSelected?: (slug: BoardSlug) => void;
  className?: string;
}

/**
 * Reusable interactive multi-board selector.
 * Persists selected exam board across navigation without resetting on returning to `/`.
 */
export function BoardSelector({
  align = "start",
  onBoardSelected,
  className,
}: BoardSelectorProps) {
  const { board, boardSlug } = useBoard();
  const [open, setOpen] = useState(false);
  const picker = useBoardPicker((slug) => {
    onBoardSelected?.(slug);
    setOpen(false);
  });

  // Arrow keys move the choice without closing (on board pages they only preview it, since a
  // switch navigates); click, Enter or Space selects and closes.
  const radioProps = useRadioGroup({
    values: BOARD_SLUGS,
    value: picker.selected,
    onChange: picker.preview,
  });

  const handleOpenChange = (next: boolean) => {
    if (!next) picker.reset();
    setOpen(next);
  };

  return (
    <NavPopover
      open={open}
      onOpenChange={handleOpenChange}
      align={align}
      className="bpanel"
      trigger={
        <button
          type="button"
          aria-label={`Select exam board. Current board: ${board.code}`}
          className={cn("bpick", className)}
        >
          <span className="bpick__dot" aria-hidden="true" />
          <span>{board.code}</span>
          <ChevronDown width={18} height={18} strokeWidth={2} aria-hidden="true" />
        </button>
      }
    >
      <p className="bpanel__label">
        <span>Your exam board</span>
        <span className="tag">Sample data</span>
      </p>
      <div role="radiogroup" aria-label="Candidate exam boards" className="bpanel__list">
        {EXAM_BOARDS.map((item) => {
          const selected = item.slug === picker.selected;
          return (
            <button
              key={item.slug}
              type="button"
              {...radioProps(item.slug)}
              onClick={() => picker.commit(item.slug)}
              className="bpanel__item"
            >
              <span className="bpanel__code">{item.code}</span>
              <span className="bpanel__text">
                <span className="bpanel__name">{item.name}</span>
                <span className="bpanel__sub">{item.qualifications.join(" · ")}</span>
              </span>
              {selected ? (
                <Check className="bpanel__check" width={18} height={18} strokeWidth={2.4} aria-hidden="true" />
              ) : null}
            </button>
          );
        })}
      </div>
      <div className="bpanel__foot">
        <Link href={routes.board(boardSlug)} onClick={() => handleOpenChange(false)}>
          <span>Open {board.code} subjects</span>
          <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
        </Link>
      </div>
    </NavPopover>
  );
}
