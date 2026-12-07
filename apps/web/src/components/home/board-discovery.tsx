"use client";

import { useBoard } from "@/context/board-provider";
import { BOARD_SLUGS, EXAM_BOARDS } from "@/data/boards";
import { cn, useRadioGroup } from "@papacambridge/ui";
import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";

function slugifyQualification(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Board picker directly under the hero search (concept 02 layout, left-aligned on desktop
 * like concept 01; concept 03 on phones).
 * One row of eight on desktop, 4×2 on tablets, two columns on phones. The selected board
 * is marked by a red edge, red bar and a check, never by color alone.
 */
export function BoardDiscoverySection() {
  const { board, boardSlug, setBoardSlug } = useBoard();
  const radioProps = useRadioGroup({ values: BOARD_SLUGS, value: boardSlug, onChange: setBoardSlug });

  return (
    <section
      id="exam-boards"
      aria-labelledby="exam-boards-heading"
      className="scroll-mt-[var(--header-height)] border-b border-border bg-bg"
    >
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 pb-10 lg:pb-12">
        <h2
          id="exam-boards-heading"
          className="text-[18px] sm:text-center sm:text-[20px] lg:text-left font-semibold tracking-[-0.02em] text-text"
        >
          Choose your exam board
        </h2>

        <div
          role="radiogroup"
          aria-label="Select active exam board"
          className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8"
        >
          {EXAM_BOARDS.map((item) => {
            const selected = item.slug === boardSlug;
            return (
              <button
                key={item.slug}
                type="button"
                {...radioProps(item.slug)}
                onClick={() => setBoardSlug(item.slug)}
                className={cn(
                  "flex h-11 min-w-0 items-center gap-2.5 rounded-[var(--radius-md)] border bg-surface px-3 text-left cursor-pointer transition-[background-color,border-color,box-shadow] duration-[var(--motion-fast)] ease-[var(--ease)]",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]",
                  selected
                    ? "border-accent shadow-[inset_0_0_0_1px_var(--accent)]"
                    : "border-border hover:border-border-strong hover:bg-hover",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "h-4 w-[3px] shrink-0 rounded-full",
                    selected ? "bg-accent" : "bg-border-strong",
                  )}
                />
                <span className="truncate text-[15px] font-semibold tracking-[-0.01em] text-text">
                  {item.code}
                </span>
                {selected ? (
                  <Check
                    className="ml-auto h-4 w-4 shrink-0 text-accent-text"
                    strokeWidth={2.4}
                    aria-hidden="true"
                  />
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Level shortcuts for the active board */}
        <div className="mt-4 flex flex-wrap items-center gap-2 sm:justify-center lg:justify-start">
          <span className="text-[12px] font-medium text-muted">{board.code} levels:</span>
          {board.qualifications.map((qual) => (
            <Link
              key={qual}
              href={`/preview/boards/${boardSlug}/${slugifyQualification(qual)}`}
              className="inline-flex h-8 items-center rounded-[var(--radius-pill)] border border-border bg-surface px-3 text-[12px] font-medium text-text hover:border-border-strong hover:bg-hover transition-colors"
            >
              {qual}
            </Link>
          ))}
          <Link
            href={`/preview/boards/${boardSlug}`}
            className="inline-flex h-8 items-center gap-1 px-1 text-[12px] font-semibold text-accent-text underline-offset-4 hover:underline"
          >
            <span>Open {board.code} hub</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.9} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
