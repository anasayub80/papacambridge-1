"use client";

import { useBoard, useBoardPicker } from "@/context/board-provider";
import { BOARD_SLUGS, EXAM_BOARDS, type BoardSlug } from "@/data/boards";
import { Badge, NavPopover, cn, useRadioGroup } from "@papacambridge/ui";
import { ArrowRight, Check, ChevronDown } from "lucide-react";
import { routes } from "@/lib/routes";
import Link from "next/link";
import { useState } from "react";

export interface BoardSelectorProps {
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
  compact = false,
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
      className="w-[340px] sm:w-[400px] p-2"
      trigger={
        <button
          type="button"
          aria-label={`Select exam board. Current board: ${board.code}`}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border border-border bg-raised text-text font-medium cursor-pointer select-none",
            "hover:bg-hover hover:border-border-strong transition-[background-color,border-color] duration-[var(--motion-fast)] ease-[var(--ease)]",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]",
            compact ? "h-8 px-2 min-[375px]:px-2.5 text-[12px]" : "h-9 px-3 text-[13px]",
            className,
          )}
        >
          <span
            className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
            aria-hidden="true"
          />
          <span className="truncate max-w-[78px] sm:max-w-none">{board.code}</span>
          <ChevronDown
            className={cn(
              "h-3.5 w-3.5 shrink-0 text-muted transition-transform duration-[var(--motion-fast)]",
              open && "rotate-180",
            )}
            strokeWidth={1.8}
            aria-hidden="true"
          />
        </button>
      }
    >
      <div className="px-2.5 pt-2 pb-2 border-b border-border flex items-center justify-between gap-2">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-muted">
            Exam board context
          </p>
          <p className="text-[12px] text-muted mt-0.5">
            Candidate boards · Remembered on this device
          </p>
        </div>
        <Badge tone="accent">{board.code}</Badge>
      </div>

      <div role="radiogroup" aria-label="Candidate exam boards" className="mt-1.5 grid grid-cols-1 gap-0.5">
        {EXAM_BOARDS.map((item) => {
          const selected = item.slug === picker.selected;
          return (
            <button
              key={item.slug}
              type="button"
              {...radioProps(item.slug)}
              onClick={() => picker.commit(item.slug)}
              className={cn(
                "w-full flex items-start justify-between gap-3 rounded-[var(--radius-sm)] px-2.5 py-1.5 text-left cursor-pointer",
                "transition-colors duration-[var(--motion-fast)] ease-[var(--ease)]",
                "focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--focus)]",
                selected
                  ? "bg-accent-soft text-accent-soft-ink"
                  : "hover:bg-hover text-text",
              )}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[14px] font-semibold">{item.code}</span>
                  <span
                    className={cn(
                      "text-[12px] truncate",
                      selected ? "text-accent-soft-ink opacity-90" : "text-muted",
                    )}
                  >
                    {item.region}
                  </span>
                </div>
                <p
                  className={cn(
                    "text-[12px] mt-0.5 truncate",
                    selected ? "text-accent-soft-ink opacity-85" : "text-muted",
                  )}
                >
                  {item.qualifications.join(" · ")}
                </p>
              </div>
              {selected ? (
                <Check
                  className="mt-0.5 h-4 w-4 shrink-0 text-accent-text"
                  strokeWidth={2.2}
                  aria-hidden="true"
                />
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="mt-2 border-t border-border pt-2 px-1">
        <Link
          href={routes.board(boardSlug)}
          onClick={() => handleOpenChange(false)}
          className="flex items-center justify-between rounded-[var(--radius-sm)] px-2 py-2 text-[13px] font-medium text-text hover:bg-hover transition-colors"
        >
          <span>Open {board.code} subjects</span>
          <ArrowRight className="h-4 w-4 text-accent-text" strokeWidth={1.8} aria-hidden="true" />
        </Link>
      </div>
    </NavPopover>
  );
}
