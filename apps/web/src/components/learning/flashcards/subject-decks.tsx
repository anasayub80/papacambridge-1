"use client";

import { EmptyNote, Meter, PageHead, SampleFootnote, Section } from "@/components/learner/parts";
import type { FlashcardDeckRow, FlashcardSubjectEntry } from "@/data/learning/flashcard-catalog";
import { DECK_STATE_TAG, deckProgress, deckStateLabel, flashcardTotals, studiedWhen, type DeckProgress } from "@/lib/learning/flashcard-progress";
import { deckRecords, useOwnedRecords, type DeckRecord } from "@/lib/learning/records";
import { useMcqOwner } from "@/lib/mcq/attempt-store";
import { routes } from "@/lib/routes";
import { useHydrated } from "@/lib/tab-store";
import { ArrowRight, NotebookText, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useId } from "react";

/*
 * One subject's flashcards (owner brief, 17 Dec 2026): a deck per topic in the subject's topic order,
 * each with the student's own progress (not started, in progress, still learning, all known) and the
 * one action that fits it. The study screen is the existing 1B.4 one; this page only leads there and
 * back. Progress is read from this tab's records; nothing new is stored.
 */

const now = () => Date.now();

/** A same-site path with `from` set, so the study screen's Back returns to this list. */
function withFrom(href: string, from: string): string {
  const [path, query = ""] = href.split("?");
  const search = new URLSearchParams(query);
  search.set("from", from);
  return `${path}?${search.toString()}`;
}

export function SubjectDecks({
  entry,
  cardIds,
  withoutDecks,
}: {
  entry: FlashcardSubjectEntry;
  cardIds: Readonly<Record<string, readonly string[]>>;
  withoutDecks: readonly { readonly slug: string; readonly name: string }[];
}) {
  const hydrated = useHydrated();
  const { owner } = useMcqOwner();
  const records = useOwnedRecords(deckRecords, owner);
  const byId = new Map(records.map((record) => [record.id, record] as const));
  const here = routes.learnSubjectFlashcards(entry.board, entry.qualification.slug, entry.subject.slug);
  const rows = entry.decks.map((deck) => {
    const record = hydrated ? (byId.get(deck.id) ?? null) : null;
    return { deck, record, progress: deckProgress(deck.cards, record, cardIds[deck.id]) };
  });
  const totals = flashcardTotals(rows.map((row) => row.progress));
  const stamp = now();

  return (
    <div className="lpage lfd">
      <PageHead
        eyebrow={`${entry.boardCode} · ${entry.qualification.name}`}
        title={`${entry.label} flashcards`}
        lede={`${entry.decks.length} topic${entry.decks.length === 1 ? "" : "s"} · ${entry.cards} cards. Pick a topic, flip each card, then say whether you knew it.`}
        actions={
          <Link className="btn btn--neutral btn--sm" href={routes.learnFlashcardDecks({ board: entry.board, qualification: entry.qualification.slug })}>
            All {entry.boardCode} {entry.qualification.name} flashcards
          </Link>
        }
      />

      <Section id="lfd-progress" title="Your progress" sample={totals.sample}>
        {totals.started ? (
          <div className="lfd-overall">
            <Meter value={totals.cards ? totals.rated / totals.cards : 0} label={`${totals.rated} of ${totals.cards} cards rated`} />
            <dl className="lfd-facts">
              <div>
                <dt>Topics started</dt>
                <dd className="pc-tabular">
                  {totals.started} of {totals.decks}
                </dd>
              </div>
              <div>
                <dt>Cards rated</dt>
                <dd className="pc-tabular">
                  {totals.rated} of {totals.cards}
                </dd>
              </div>
              <div>
                <dt>Know it</dt>
                <dd className="pc-tabular">{totals.know}</dd>
              </div>
              <div>
                <dt>Still learning</dt>
                <dd className="pc-tabular">{totals.learning}</dd>
              </div>
            </dl>
          </div>
        ) : (
          <EmptyNote title="Not started yet">Pick any topic below. Your ratings will show here as you go.</EmptyNote>
        )}
      </Section>

      <Section id="lfd-decks" title="Topics">
        <ul className="lhome-grid lfd-decks">
          {rows.map(({ deck, record, progress }) => (
            <DeckCard key={deck.id} entry={entry} deck={deck} record={record} progress={progress} here={here} now={stamp} />
          ))}
        </ul>
        {withoutDecks.length ? (
          <p className="lfd-none">
            No flashcards yet for {withoutDecks.map((topic) => topic.name).join(", ")}.
          </p>
        ) : null}
      </Section>

      <p className="lhub__more">
        <Link href={routes.learnSubject(entry.board, entry.qualification.slug, entry.subject.slug)}>{entry.label}: notes, questions, papers and more</Link>
      </p>

      <SampleFootnote>
        Sample flashcards: original synthetic cards written for the prototype, on a sample topic list, not reviewed by a teacher or examiner and not
        endorsed by any exam board. Know it and Still learning are how sure you felt, not a measure of mastery. Ratings stay in this browser tab.
      </SampleFootnote>
    </div>
  );
}

function DeckCard({
  entry,
  deck,
  record,
  progress,
  here,
  now: stamp,
}: {
  entry: FlashcardSubjectEntry;
  deck: FlashcardDeckRow;
  record: DeckRecord | null;
  progress: DeckProgress;
  here: string;
  now: number;
}) {
  const titleId = useId();
  const study = (params: { only?: "learning" | null; round?: "new" } = {}) =>
    routes.learnFlashcards(entry.board, entry.qualification.slug, entry.subject.slug, deck.topicSlug, { only: params.only ?? null, round: params.round ?? null, from: here });
  const primary =
    progress.state === "in-progress" && record
      ? { label: "Resume", href: withFrom(record.href, here) }
      : progress.state === "not-started"
        ? { label: "Study", href: study() }
        : progress.state === "needs-revision"
          ? { label: `Practise ${progress.learning} still learning`, href: study({ only: "learning", round: "new" }) }
          : { label: "Study again", href: study({ round: "new" }) };
  return (
    <li className="lhcard lfd-deck" data-state={progress.state}>
      <p className="lhcard__cat">
        Topic {deck.topicOrder}
        <span className={DECK_STATE_TAG[progress.state]}>{deckStateLabel(progress)}</span>
        {progress.sample ? <span className="tag tag--amber">Sample</span> : null}
      </p>
      <h3 className="mlib-card__title" id={titleId}>
        {deck.topicName}
      </h3>
      <p className="mlib-card__meta pc-tabular">
        {deck.cards} cards
        {progress.lastAt !== null ? ` · studied ${studiedWhen(progress.lastAt, stamp)}` : ""}
      </p>
      <div className="lfd-deck__meter">
        <Meter value={progress.total ? progress.rated / progress.total : 0} label={`${progress.rated} of ${progress.total} cards rated`} />
        <span className="pc-tabular">
          {progress.rated ? `${progress.know} know it · ${progress.learning} still learning · ${progress.total - progress.rated} not rated` : "No cards rated yet"}
        </span>
      </div>
      <div className="lhcard__actions">
        <Link className="btn btn--primary btn--sm" href={primary.href} aria-describedby={titleId}>
          {primary.label}
          <ArrowRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
        </Link>
        {progress.state === "needs-revision" || (progress.state === "in-progress" && progress.rated > 0) ? (
          <Link className="lsec__link" href={study({ round: "new" })} aria-describedby={titleId}>
            <RotateCcw width={14} height={14} strokeWidth={2} aria-hidden="true" />
            Start all {deck.cards} again
          </Link>
        ) : null}
        <Link className="lsec__link lfd-deck__topic" href={routes.learnTopic(entry.board, entry.qualification.slug, entry.subject.slug, deck.topicSlug)} aria-describedby={titleId}>
          <NotebookText width={14} height={14} strokeWidth={2} aria-hidden="true" />
          Topic page
        </Link>
      </div>
    </li>
  );
}
