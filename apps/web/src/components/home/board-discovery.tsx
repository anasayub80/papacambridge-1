"use client";

import { useBoard } from "@/context/board-provider";
import { BOARD_SLUGS, EXAM_BOARDS } from "@/data/boards";
import { getQualifications } from "@/data/curriculum";
import { routes } from "@/lib/routes";
import { useRadioGroup } from "@papacambridge/ui";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { BoardCheck } from "../header/board-check";

/**
 * Board picker directly under the hero search. Eight pill radios (one row on desktop, 4×2 on
 * phones) and the level shortcuts for the chosen board. The selected board is marked by a tint,
 * an accent edge, a heavier weight and a check badge (`BoardCheck`), never by colour alone.
 */
export function BoardDiscoverySection() {
  const { board, boardSlug, setBoardSlug } = useBoard();
  const radioProps = useRadioGroup({ values: BOARD_SLUGS, value: boardSlug, onChange: setBoardSlug });

  return (
    <section id="exam-boards" aria-labelledby="exam-boards-heading" className="gx__boards">
      <h2 id="exam-boards-heading" className="gx__boards-h">
        Choose your exam board
      </h2>

      <div role="radiogroup" aria-label="Select active exam board">
        {EXAM_BOARDS.map((item) => {
          const selected = item.slug === boardSlug;
          return (
            <button
              key={item.slug}
              type="button"
              {...radioProps(item.slug)}
              onClick={() => setBoardSlug(item.slug)}
              className="bchip"
            >
              {item.code}
              {selected ? <BoardCheck /> : null}
            </button>
          );
        })}
      </div>

      {/* Level shortcuts for the active board */}
      <div className="gx__levels">
        <span>{board.code} levels:</span>
        {getQualifications(boardSlug).map((qual) => (
          <Link key={qual.slug} href={routes.qualification(boardSlug, qual.slug)}>
            {qual.name}
          </Link>
        ))}
        <Link className="link-arrow" href={routes.board(boardSlug)}>
          <span>Open {board.code} hub</span>
          <ArrowRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
