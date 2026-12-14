"use client";

import { useBoard, useBoardPicker } from "@/context/board-provider";
import { BOARD_SLUGS, EXAM_BOARDS, type BoardSlug } from "@/data/boards";
import { NavPopover, cn, useRadioGroup } from "@papacambridge/ui";
import { ArrowRight, ChevronDown } from "lucide-react";
import { routes } from "@/lib/routes";
import Link from "next/link";
import { useId, useState } from "react";
import { BoardCheck } from "./board-check";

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
  const { selectedBoard, boardKnown } = useBoard();
  const [open, setOpen] = useState(false);
  const titleId = useId();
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
      labelledBy={titleId}
      trigger={
        <button
          type="button"
          aria-label={selectedBoard ? `Change exam board. Current board: ${selectedBoard.code}` : "Choose your exam board"}
          className={cn("bpick", className)}
          data-empty={boardKnown && !selectedBoard ? "" : undefined}
          data-pending={boardKnown ? undefined : ""}
        >
          <span className="bpick__dot" aria-hidden="true" />
          {/* "Choose board" until one is chosen (never a silent default); "Board" on narrow phones. */}
          <span className="bpick__label">
            {selectedBoard ? (
              selectedBoard.code
            ) : boardKnown ? (
              <>
                <span className="bpick__long">Choose board</span>
                <span className="bpick__short" aria-hidden="true">
                  Board
                </span>
              </>
            ) : (
              <span className="bpick__wait" />
            )}
          </span>
          <ChevronDown className="bpick__chev" width={18} height={18} strokeWidth={2} aria-hidden="true" />
        </button>
      }
    >
      <p className="bpanel__label">
        <span id={titleId}>{selectedBoard ? "Your exam board" : "Choose your exam board"}</span>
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
              {selected ? <BoardCheck /> : null}
            </button>
          );
        })}
      </div>
      {selectedBoard ? (
        <div className="bpanel__foot">
          <Link href={routes.board(selectedBoard.slug)} onClick={() => handleOpenChange(false)}>
            <span>Open {selectedBoard.code} subjects</span>
            <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
          </Link>
        </div>
      ) : null}
    </NavPopover>
  );
}
