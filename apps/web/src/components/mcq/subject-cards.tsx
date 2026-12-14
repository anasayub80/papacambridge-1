"use client";

import { useBoard } from "@/context/board-provider";
import { ChevronRight } from "lucide-react";
import Link from "next/link";

export interface McqSubjectCard {
  readonly key: string;
  readonly href: string;
  readonly title: string;
  readonly boardSlug: string;
  readonly level: string;
  readonly meta: string;
}

/**
 * The subjects with prepared multiple-choice papers, on the exam board chosen in the header only
 * (owner brief, 14 Dec 2026). Before a board is chosen the picker above asks for one, so nothing
 * is listed here.
 */
export function McqSubjectCards({ cards }: { cards: readonly McqSubjectCard[] }) {
  const { selectedBoard } = useBoard();
  if (!selectedBoard) return null;
  const shown = cards.filter((card) => card.boardSlug === selectedBoard.slug);
  return (
    <section className="pg__block" aria-labelledby="mq-subjects-heading">
      <h2 id="mq-subjects-heading" className="pg-h2">
        {`${selectedBoard.code} subjects with prepared papers`}
      </h2>
      {shown.length ? (
        <ul className="cards cards--3 mq-cards">
          {shown.map((card) => (
            <li key={card.key}>
              <Link href={card.href} className="card-link">
                <span className="card-link__top">
                  <span className="card-link__title">{card.title}</span>
                </span>
                <span className="card-link__name">{card.level}</span>
                <span className="card-link__meta">
                  <span className="min-w-0 truncate">{card.meta}</span>
                  <ChevronRight className="card-link__go" width={18} height={18} strokeWidth={2} aria-hidden="true" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mq-pick__note">No {selectedBoard.code} subjects have prepared multiple-choice papers yet.</p>
      )}
    </section>
  );
}
