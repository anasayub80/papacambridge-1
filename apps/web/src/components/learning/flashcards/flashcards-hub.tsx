"use client";

import { useLearner } from "@/components/learner/learner-context";
import { EmptyNote, Meter, PageHead, SampleFootnote, Section } from "@/components/learner/parts";
import { useBoard } from "@/context/board-provider";
import { getBoardBySlug, isBoardSlug, type BoardSlug } from "@/data/boards";
import type { FlashcardSubjectEntry } from "@/data/learning/flashcard-catalog";
import { deckProgress, flashcardTotals, type DeckProgress } from "@/lib/learning/flashcard-progress";
import { isFinished } from "@/lib/learning/flashcards";
import { deckRecords, useOwnedRecords, type DeckRecord } from "@/lib/learning/records";
import { useMcqOwner } from "@/lib/mcq/attempt-store";
import { routes } from "@/lib/routes";
import { ArrowRight, Layers } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useId } from "react";

/*
 * Flashcards (owner brief, 17 Dec 2026): the way into every deck without knowing a URL. The board
 * comes from the address (the header's More menu passes the chosen board), else the student's own,
 * else the header's; then a level, then a subject, which opens its decks (one per topic). Progress
 * is the student's own ratings in this tab (`pc_flashcards_v1`), read, never stored again.
 */

export function FlashcardsHub({ catalog }: { catalog: readonly FlashcardSubjectEntry[] }) {
  const params = useSearchParams();
  const { profile } = useLearner();
  const { selectedBoardSlug } = useBoard();
  const { owner } = useMcqOwner();
  const records = useOwnedRecords(deckRecords, owner);
  const byId = new Map(records.map((record) => [record.id, record] as const));

  const boardsWithDecks = [...new Set(catalog.map((entry) => entry.board))];
  const boardParam = params.get("board");
  const board: BoardSlug | null = isBoardSlug(boardParam) ? boardParam : (profile?.board ?? selectedBoardSlug ?? null);
  const inBoard = board ? catalog.filter((entry) => entry.board === board) : [];
  const levels = [...new Map(inBoard.map((entry) => [entry.qualification.slug, entry.qualification] as const)).values()];
  const levelParam = params.get("qualification");
  const level =
    levels.find((entry) => entry.slug === levelParam) ??
    levels.find((entry) => board === profile?.board && entry.slug === profile?.qualification) ??
    levels[0] ??
    null;
  const subjects = level ? inBoard.filter((entry) => entry.qualification.slug === level.slug) : [];
  const mine = new Set(profile?.subjects ?? []);

  const progressOf = (entry: FlashcardSubjectEntry) => entry.decks.map((deck) => deckProgress(deck.cards, byId.get(deck.id)));
  const all = catalog.flatMap(progressOf);
  const totals = flashcardTotals(all);
  const running = records.filter((record) => record.run && !isFinished(record.run) && record.run.index > 0 && catalog.some((entry) => entry.key === record.subjectKey)).slice(0, 3);
  const boardName = board ? getBoardBySlug(board).code : null;

  return (
    <div className="lpage lhub lfd">
      <PageHead title="Flashcards" lede="Revise key concepts and test your knowledge, topic by topic: flip each card, then say whether you knew it." />

      {running.length ? <ContinueRounds records={running} catalog={catalog} /> : null}

      {totals.started ? (
        <Section id="lfd-overall" title="Your flashcards" sample={totals.sample}>
          <div className="lfd-overall">
            <Meter value={totals.cards ? totals.rated / totals.cards : 0} label={`${totals.rated} of ${totals.cards} cards rated`} />
            <p className="lfd-overall__text pc-tabular">
              {totals.rated} of {totals.cards} cards rated in {totals.started} of {totals.decks} topics · {totals.know} know it · {totals.learning} still learning
            </p>
          </div>
        </Section>
      ) : null}

      {!board ? (
        <Section id="lfd-board" title="Choose your exam board">
          <EmptyNote title="Flashcards are listed by exam board" action={<BoardLinks boards={boardsWithDecks} />}>
            Pick the board you study for, then your level and subject.
          </EmptyNote>
        </Section>
      ) : !inBoard.length ? (
        <Section id="lfd-board" title={`${boardName} flashcards`}>
          <EmptyNote title={`No flashcards for ${boardName} yet`} action={<BoardLinks boards={boardsWithDecks} />}>
            The prototype has sample decks for some subjects of other boards.
          </EmptyNote>
        </Section>
      ) : (
        <Section id="lfd-subjects" title={`${boardName} · ${level?.name ?? ""}`}>
          {levels.length > 1 ? (
            <nav className="lfd-levels" aria-label="Level">
              <ul>
                {levels.map((entry) => (
                  <li key={entry.slug}>
                    <Link
                      className="ltw__chip"
                      href={routes.learnFlashcardDecks({ board, qualification: entry.slug })}
                      aria-current={entry.slug === level?.slug ? "page" : undefined}
                      scroll={false}
                    >
                      {entry.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
          <ul className="lhome-grid lhsub-grid lfd-grid">
            {subjects.map((entry) => (
              <SubjectCard key={entry.key} entry={entry} progress={progressOf(entry)} mine={mine.has(entry.key)} />
            ))}
          </ul>
        </Section>
      )}

      <SampleFootnote>
        Sample flashcards: original synthetic cards written for the prototype, on a sample topic list, not reviewed by a teacher or examiner and not
        endorsed by any exam board. Know it and Still learning are how sure you felt, not a measure of mastery. Ratings stay in this browser tab.
      </SampleFootnote>
    </div>
  );
}

function BoardLinks({ boards }: { boards: readonly BoardSlug[] }) {
  return (
    <>
      {boards.map((slug) => (
        <Link key={slug} className="btn btn--neutral btn--sm" href={routes.learnFlashcardDecks({ board: slug })}>
          {getBoardBySlug(slug).code} flashcards
        </Link>
      ))}
    </>
  );
}

function SubjectCard({ entry, progress, mine }: { entry: FlashcardSubjectEntry; progress: readonly DeckProgress[]; mine: boolean }) {
  const titleId = useId();
  const totals = flashcardTotals(progress);
  return (
    <li className="lhcard lhsub lfd-card">
      <p className="lhcard__cat">
        {entry.qualification.name}
        {mine ? <span className="tag">My subject</span> : null}
      </p>
      <h3 className="mlib-card__title" id={titleId}>
        {entry.subject.name}
      </h3>
      <p className="mlib-card__meta pc-tabular">
        {[entry.subject.code, `${entry.decks.length} topic${entry.decks.length === 1 ? "" : "s"}`, `${entry.cards} cards`].filter(Boolean).join(" · ")}
      </p>
      <div className={totals.started ? "lhsub__progress" : "lhsub__progress lhsub__progress--none"}>
        {totals.started ? (
          <>
            <Meter value={totals.cards ? totals.rated / totals.cards : 0} label={`${totals.rated} of ${totals.cards} cards rated`} />
            <span className="pc-tabular">
              {totals.started} of {totals.decks} topics started · {totals.rated} of {totals.cards} cards rated
              {totals.sample ? (
                <>
                  {" "}
                  <span className="tag tag--amber">Sample</span>
                </>
              ) : null}
            </span>
          </>
        ) : (
          <span>Not started</span>
        )}
      </div>
      <div className="lhcard__actions">
        <Link className="btn btn--neutral btn--sm mlib-stretch" href={routes.learnSubjectFlashcards(entry.board, entry.qualification.slug, entry.subject.slug)} aria-describedby={titleId}>
          <Layers width={16} height={16} strokeWidth={2} aria-hidden="true" />
          Open flashcards
        </Link>
      </div>
    </li>
  );
}

/** Rounds left part-way (this tab), so the student can carry on where they stopped. */
function ContinueRounds({ records, catalog }: { records: readonly DeckRecord[]; catalog: readonly FlashcardSubjectEntry[] }) {
  return (
    <Section id="lfd-continue" title="Continue where you stopped" sample={records.some((record) => record.sample)}>
      <ul className="ltools">
        {records.map((record) => {
          const entry = catalog.find((item) => item.key === record.subjectKey);
          const run = record.run!;
          return (
            <li key={record.id}>
              <Link className="ltool" href={record.href}>
                <Layers className="ltool__icon" width={20} height={20} strokeWidth={1.8} aria-hidden="true" />
                <span className="ltool__text">
                  <span className="ltool__label">{record.title}</span>
                  <span className="ltool__sub pc-tabular">
                    {entry ? `${entry.label} · ${entry.qualification.name} · ` : ""}card {run.index + 1} of {run.order.length}
                  </span>
                </span>
                <ArrowRight className="ltool__go" width={16} height={16} strokeWidth={2} aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
