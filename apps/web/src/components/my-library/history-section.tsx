"use client";

import { EmptyNote, Section } from "@/components/learner/parts";
import { filterEntries, groupByDay, NO_FILTERS, TYPE_LABELS, type LibraryEntry, type LibraryType } from "@/lib/library/model";
import { routes } from "@/lib/routes";
import Link from "next/link";
import { EntryRow } from "./entry-row";
import { facets, FilterBar, type ChipOption } from "./filters";
import { failureText, NoMatch, resultText, useShowMore } from "./list-parts";
import type { SectionProps } from "./my-library";
import { useUrlFilters } from "./use-filters";

const HISTORY_ORDER: readonly LibraryType[] = ["exam", "mcq", "note", "topical", "flashcards", "lesson", "video", "paper", "product"];
const statusOf = (entry: LibraryEntry) => (entry.done ? "finished" : "unfinished");

/**
 * History: what the student studied in this tab (MCQ attempts, notes, topical question sets,
 * flashcard rounds, course lessons and videos), newest first and grouped by day, each with Resume or Review.
 * The sample student also sees the labelled sample activity. Nothing is invented for other accounts,
 * and opening a past paper is not recorded (the reader keeps no history).
 */
export function HistorySection({ data, catalog, state, onRetry }: SectionProps) {
  const [filters, setFilters] = useUrlFilters();
  const entries = data.history.items;
  const shown = filterEntries(entries, filters, data.now, { statusOf });
  const { shown: limit, more } = useShowMore(shown.length, 30);
  const present = HISTORY_ORDER.filter((type) => entries.some((entry) => entry.type === type));
  const chips: ChipOption[] = [
    { value: "", label: "All", count: entries.length },
    ...present.map((type) => ({ value: type, label: TYPE_LABELS[type], count: entries.filter((entry) => entry.type === type).length })),
  ];
  const groups = groupByDay(shown.slice(0, limit), data.now);
  const failed = data.history.status === "error";
  const sample = entries.some((entry) => entry.sample);

  return (
    <Section
      id="lib-history"
      title="History"
      sample={sample}
      state={failed ? "error" : state}
      onRetry={failed ? () => data.retry("history") : onRetry}
      errorText={failureText("Your study history", failed)}
    >
      {!entries.length ? (
        <EmptyNote title="No study history yet" action={<Link className="btn btn--neutral btn--sm" href={routes.learnSubjects()}>Go to my subjects</Link>}>
          Multiple-choice attempts, revision notes, topical question sets, flashcard rounds and course lessons you open will be listed here.
        </EmptyNote>
      ) : (
        <>
          <FilterBar
            searchLabel="Search your study history"
            filters={filters}
            onChange={setFilters}
            chips={{ label: "Activity type", key: "type", options: chips }}
            facetList={facets(entries, filters, catalog, ["when", "board", "qual", "subject", "status"])}
            resultText={resultText(shown.length, entries.length, "item")}
          />
          {!shown.length ? (
            <NoMatch what="history items" onClear={() => setFilters(NO_FILTERS)} />
          ) : (
            groups.map((group) => (
              <section key={group.id} className="mlib-day" aria-labelledby={`lib-day-${group.id}`}>
                <h3 className="mlib-group__title" id={`lib-day-${group.id}`}>
                  {group.label}
                </h3>
                <ul className="mlib-rows">
                  {group.items.map((entry) => (
                    <EntryRow key={entry.key} entry={entry} catalog={catalog} now={data.now} showWhen="activity" />
                  ))}
                </ul>
              </section>
            ))
          )}
          {more}
          <p className="mlib-note">From this browser tab only. Past papers you read aren&rsquo;t listed: the paper reader doesn&rsquo;t record them yet.</p>
        </>
      )}
    </Section>
  );
}
