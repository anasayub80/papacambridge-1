"use client";

import { useBoard, useBoardPicker } from "@/context/board-provider";
import { BOARD_SLUGS, EXAM_BOARDS } from "@/data/boards";
import { useRadioGroup } from "@papacambridge/ui";
import { useId } from "react";
import { BoardCheck } from "../header/board-check";

export interface BoardPromptProps {
  /** Defaults to "Choose your exam board". */
  readonly title?: string;
  /** What the board unlocks on this page, e.g. "to see its study resources". */
  readonly lede?: string;
  /** Heading level of the title (the page decides; default h2). */
  readonly as?: "h1" | "h2" | "h3";
  readonly className?: string;
}

/**
 * Shown wherever a page lists content that belongs to one exam board and none is chosen yet (owner
 * brief, 14 Dec 2026: never silently default to a board). The same board pills as the homepage and
 * the header's picker, writing the same remembered board, so choosing here updates the header and
 * every other page. While the remembered board is still being read it renders an empty, quiet block
 * of the same height instead, so a returning student never sees this prompt flash.
 */
export function BoardPrompt({ title = "Choose your exam board", lede, as: Heading = "h2", className }: BoardPromptProps) {
  const { boardKnown } = useBoard();
  const id = useId();
  const picker = useBoardPicker();
  const radioProps = useRadioGroup({ values: BOARD_SLUGS, value: picker.selected, onChange: picker.preview });

  if (!boardKnown) return <div className={`bprompt bprompt--pending${className ? ` ${className}` : ""}`} aria-hidden="true" />;

  return (
    <section className={`bprompt${className ? ` ${className}` : ""}`} aria-labelledby={`${id}-h`}>
      <Heading id={`${id}-h`} className="bprompt__title">
        {title}
      </Heading>
      <p className="bprompt__lede">
        {lede ?? "PapaCambridge shows the papers, resources and plans of one exam board at a time."} You can change it at any time
        from the board button in the header.
      </p>
      <div role="radiogroup" aria-label="Exam board" className="bprompt__boards">
        {EXAM_BOARDS.map((item) => (
          <button key={item.slug} type="button" {...radioProps(item.slug)} onClick={() => picker.commit(item.slug)} className="bchip" title={item.name}>
            {item.code}
            {item.slug === picker.selected ? <BoardCheck /> : null}
          </button>
        ))}
      </div>
    </section>
  );
}

/**
 * The chosen board for a board-specific view, or what to render instead: the prompt when no board is
 * chosen, a quiet placeholder while the remembered board is read.
 */
export function useRequiredBoard() {
  const { selectedBoard, selectedBoardSlug, boardKnown } = useBoard();
  return { board: selectedBoard, boardSlug: selectedBoardSlug, ready: boardKnown && selectedBoardSlug !== null, pending: !boardKnown };
}
