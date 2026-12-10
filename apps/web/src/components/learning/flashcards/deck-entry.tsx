"use client";

import { studentBadges, toolBadges } from "@/data/learner-access";
import type { AccessStateId } from "@/data/pro-sessions";
import type { DeckSummary } from "@/data/learning/summary";
import { deckCounts, isFinished } from "@/lib/learning/flashcards";
import { deckRecords, useOwnedRecords } from "@/lib/learning/records";
import { useMcqOwner } from "@/lib/mcq/attempt-store";
import { useHydrated } from "@/lib/tab-store";
import { ArrowRight, Layers } from "lucide-react";
import Link from "next/link";

/**
 * The flashcard deck of a topic (Phase 1B.4), in the topic workspace's Notes view: how many cards,
 * the student's own Know / Still learning counts, and Study (or Continue) in the full-window deck.
 * A selected subtopic narrows the deck. Counts are the student's confidence, not mastery.
 */
export function DeckEntry({
  deck,
  subtopic,
  href,
  access,
}: {
  deck: DeckSummary;
  /** The selected subtopic (id and name), if any. */
  subtopic: { id: string; name: string } | null;
  /** Study link: (only "learning" cards?) → href. */
  href: (only: "learning" | null) => string;
  access: AccessStateId;
}) {
  const { owner } = useMcqOwner();
  const hydrated = useHydrated();
  const record = useOwnedRecords(deckRecords, owner).find((item) => item.id === deck.id) ?? null;
  const total = subtopic ? (deck.bySubtopic[subtopic.id] ?? 0) : deck.cards;
  const inProgress = hydrated && record?.run && !isFinished(record.run) && record.run.index > 0 && (record.run.subtopicId ?? null) === (subtopic?.id ?? null);
  const counts = deckCounts(deck.cardIds, hydrated ? record?.ratings : undefined);
  const badges = studentBadges(toolBadges("flashcards", access));

  if (!total) {
    return (
      <div className="lfe" data-empty="">
        <Layers className="lfe__icon" width={22} height={22} strokeWidth={1.8} aria-hidden="true" />
        <div className="lfe__text">
          <p className="lfe__title">Flashcards</p>
          <p className="lfe__desc">No flashcards for {subtopic?.name ?? "this topic"} yet in the prototype.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="lfe">
      <Layers className="lfe__icon" width={22} height={22} strokeWidth={1.8} aria-hidden="true" />
      <div className="lfe__text">
        <p className="lfe__title">
          Flashcards · {total} card{total === 1 ? "" : "s"}
          {subtopic ? <span className="lfe__scope"> in {subtopic.name}</span> : null}
        </p>
        <p className="lfe__desc">
          {hydrated && (counts.know || counts.learning)
            ? `Whole deck: ${counts.know} you know · ${counts.learning} still learning · ${counts.unseen} not rated yet`
            : "Key terms, formulas and diagrams from this note. Flip each card and say whether you know it."}
        </p>
        <p className="lws__badges">
          {badges.map((badge) => (
            <span key={badge.label} className="tag" data-kind={badge.kind}>
              {badge.label}
            </span>
          ))}
        </p>
      </div>
      <div className="lfe__actions">
        <Link className="btn btn--primary btn--sm" href={href(null)}>
          {inProgress ? "Continue cards" : "Study cards"}
          <ArrowRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
        </Link>
        {hydrated && counts.learning ? (
          <Link className="lws__related" href={href("learning")}>
            Still learning only ({counts.learning})
          </Link>
        ) : null}
      </div>
    </div>
  );
}
