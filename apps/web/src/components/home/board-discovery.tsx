"use client";

import { useBoard, useBoardPicker } from "@/context/board-provider";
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
  const { selectedBoard, boardKnown } = useBoard();
  // Nothing is selected until the student chooses (never a silent default). Arrows move the focus
  // and a click, Enter or Space chooses, as in the header's picker.
  const picker = useBoardPicker();
  const radioProps = useRadioGroup({ values: BOARD_SLUGS, value: picker.selected, onChange: picker.preview });

  return (
    <section id="exam-boards" aria-labelledby="exam-boards-heading" className="gx__boards">
      <h2 id="exam-boards-heading" className="gx__boards-h">
        Choose your exam board
      </h2>

      <div role="radiogroup" aria-label="Select active exam board">
        {EXAM_BOARDS.map((item) => {
          const selected = item.slug === picker.selected;
          return (
            <button
              key={item.slug}
              type="button"
              {...radioProps(item.slug)}
              onClick={() => picker.commit(item.slug)}
              className="bchip"
              title={item.name}
            >
              {item.code}
              {selected ? <BoardCheck /> : null}
            </button>
          );
        })}
      </div>

      {/* Level shortcuts for the chosen board; until one is chosen, a line saying why to choose. */}
      <div className="gx__levels" aria-live="polite">
        {selectedBoard ? (
          <>
            <span>{selectedBoard.code} levels:</span>
            {getQualifications(selectedBoard.slug).map((qual) => (
              <Link key={qual.slug} href={routes.qualification(selectedBoard.slug, qual.slug)}>
                {qual.name}
              </Link>
            ))}
            <Link className="link-arrow" href={routes.board(selectedBoard.slug)}>
              <span>Open {selectedBoard.code} hub</span>
              <ArrowRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
            </Link>
          </>
        ) : boardKnown ? (
          <span>Choose your board to see its levels, papers and resources.</span>
        ) : null}
      </div>
    </section>
  );
}
