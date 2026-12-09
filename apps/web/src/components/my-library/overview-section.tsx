"use client";

import { EmptyNote, Section } from "@/components/learner/parts";
import { plural } from "@/data/pro-sessions";
import { dedupeEntries, filterEntries, NO_FILTERS, SECTION_LABELS, WHEN_FILTERS, type LibraryEntry, type LibrarySection } from "@/lib/library/model";
import { lessonCourse } from "@/lib/library/sources";
import { routes } from "@/lib/routes";
import { AlertCircle, ArrowRight } from "lucide-react";
import Link from "next/link";
import { EntryRow } from "./entry-row";
import { FilterBar } from "./filters";
import { failureText, NoMatch, useShowMore } from "./list-parts";
import type { SectionProps } from "./my-library";
import { useUrlFilters } from "./use-filters";
import type { SourceId } from "./use-library";

const SOURCES = ["products", "courses", "saved", "history"] as const satisfies readonly SourceId[];

/**
 * Overview: one search across the whole library, what to pick up next (unfinished courses and study,
 * newest first) and a line per section. An account with nothing yet gets the ways to start, and no
 * invented activity.
 */
export function OverviewSection({ data, catalog, state, onRetry }: SectionProps) {
  const [filters, setFilters] = useUrlFilters();
  const products = data.products.items.map((view) => view.entry);
  const courses = data.courses.items;
  // A course the student owns is listed once, as the course, not again as its last lesson.
  const ownedSlugs = new Set(courses.map((view) => view.owned.courseSlug));
  const history = data.history.items.filter((entry) => !ownedSlugs.has(lessonCourse(entry) ?? ""));
  const all = dedupeEntries<LibraryEntry>([...history, ...courses.map((view) => view.entry), ...products, ...data.saved.items]);
  const query = filters.q.trim();
  const found = query ? filterEntries(all, { ...NO_FILTERS, q: filters.q }, data.now) : [];
  const { shown: limit, more } = useShowMore(found.length);

  const resume = dedupeEntries<LibraryEntry>([
    ...courses.filter((view) => view.state === "in-progress").map((view) => view.entry),
    ...history.filter((entry) => !entry.done && entry.action && entry.access.status === "open"),
  ]).slice(0, 4);

  const week = WHEN_FILTERS.find((filter) => filter.value === "7d")!;
  const thisWeek = filterEntries(data.history.items, { ...NO_FILTERS, when: week.value }, data.now).length;
  const summary: readonly { readonly id: LibrarySection; readonly text: string }[] = [
    {
      id: "products",
      text: products.length
        ? `${plural(products.length, "study pack")} · ${products.filter((entry) => entry.access.status === "open").length} ready to open`
        : "No study packs yet",
    },
    {
      id: "courses",
      text: courses.length ? `${plural(courses.length, "course")} · ${courses.filter((view) => view.state === "in-progress").length} in progress` : "No courses yet",
    },
    { id: "saved", text: data.saved.items.length ? plural(data.saved.items.length, "saved item") : "Nothing saved yet" },
    { id: "history", text: data.history.items.length ? `${plural(data.history.items.length, "item")} · ${thisWeek} in the last 7 days` : "No study history yet" },
  ];
  const empty = !all.length;
  const failed = SOURCES.filter((id) => data[id].status === "error");

  return (
    <>
      {empty && !query ? null : (
        <FilterBar
          searchLabel="Search your library"
          filters={filters}
          onChange={setFilters}
          facetList={[]}
          resultText={query ? (found.length ? plural(found.length, "result") : "") : ""}
        />
      )}
      {failed.length ? (
        <div className="lsec__error mlib-partial" role="alert">
          <AlertCircle width={20} height={20} strokeWidth={1.9} aria-hidden="true" />
          <p>
            <b>Part of your library didn&rsquo;t load</b> ({failed.map((id) => SECTION_LABELS[id]).join(", ")}). The rest is below.
          </p>
          <button type="button" className="btn btn--neutral btn--sm" onClick={() => failed.forEach((id) => data.retry(id))}>
            Try again
          </button>
        </div>
      ) : null}
      {query ? (
        <Section id="lib-results" title={`Results for “${query}”`} state={state} onRetry={onRetry} errorText={failureText("Your library", false)}>
          {found.length ? (
            <ul className="mlib-rows" aria-label="Search results">
              {found.slice(0, limit).map((entry) => (
                <EntryRow key={entry.key} entry={entry} catalog={catalog} now={data.now} showWhen={entry.activityAt ? "activity" : entry.savedAt ? "saved" : undefined} />
              ))}
            </ul>
          ) : (
            <NoMatch what="items" onClear={() => setFilters(NO_FILTERS)} />
          )}
          {more}
        </Section>
      ) : empty ? (
        <Section id="lib-start" title="Your library is empty" state={state} onRetry={onRetry} errorText={failureText("Your library", false)}>
          <EmptyNote
            title="Nothing bought, saved or studied yet"
            action={
              <>
                <Link className="btn btn--primary btn--sm" href={routes.learnSubjects()}>
                  Go to my subjects
                </Link>
                <Link className="btn btn--neutral btn--sm" href={routes.products()}>
                  Browse study packs
                </Link>
                <Link className="btn btn--neutral btn--sm" href={routes.courses()}>
                  Browse courses
                </Link>
              </>
            }
          >
            What you buy, save and study appears here: study packs, courses, saved questions and notes, and your study history.
          </EmptyNote>
        </Section>
      ) : (
        <div className="lstack">
          <Section id="lib-resume" title="Pick up where you left off" sample={resume.some((entry) => entry.sample)} state={state} onRetry={onRetry} errorText={failureText("Pick up where you left off", false)}>
            {resume.length ? (
              <ul className="mlib-rows">
                {resume.map((entry) => (
                  <EntryRow key={entry.key} entry={entry} catalog={catalog} now={data.now} showWhen={entry.activityAt ? "activity" : undefined} />
                ))}
              </ul>
            ) : (
              <EmptyNote title="Nothing unfinished">Courses, notes and practice you start and don&rsquo;t finish appear here.</EmptyNote>
            )}
          </Section>
          <Section id="lib-sections" title="In your library" state={state} onRetry={onRetry} errorText={failureText("Your library summary", false)}>
            <ul className="mlib-sum">
              {summary.map((item) => (
                <li key={item.id}>
                  <Link className="mlib-sum__link" href={routes.learnLibrary(item.id)} scroll={false}>
                    <span className="mlib-sum__title">{SECTION_LABELS[item.id]}</span>
                    <span className="mlib-sum__text">{item.text}</span>
                    <ArrowRight className="mlib-sum__go" width={18} height={18} strokeWidth={2} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </Section>
        </div>
      )}
    </>
  );
}
