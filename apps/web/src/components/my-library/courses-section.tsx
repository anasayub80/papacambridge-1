"use client";

import { EmptyNote, Section } from "@/components/learner/parts";
import { useLearner } from "@/components/learner/learner-context";
import { filterEntries, NO_FILTERS, type LibraryEntry } from "@/lib/library/model";
import { COURSE_STATE_LABELS, type CourseState } from "@/lib/library/sources";
import { routes } from "@/lib/routes";
import Link from "next/link";
import { useMemo } from "react";
import { OwnedCourseCard } from "./cards";
import { facets, FilterBar, type ChipOption } from "./filters";
import { contextGroups, failureText, NoMatch, resultText } from "./list-parts";
import type { SectionProps } from "./my-library";
import { useUrlFilters } from "./use-filters";

const STATES: readonly CourseState[] = ["in-progress", "not-started", "completed"];

/**
 * My courses: bought courses (samples) with their lesson progress. Progress is this tab's own when
 * the student has opened the course player, otherwise the sample's (tagged "Sample progress");
 * Continue reopens the last lesson at its saved place. Nothing here writes progress.
 */
export function CoursesSection({ data, catalog, state, onRetry }: SectionProps) {
  const { profile } = useLearner();
  const [filters, setFilters] = useUrlFilters();
  const views = data.courses.items;
  const byKey = useMemo(() => new Map(views.map((view) => [view.entry.key, view])), [views]);
  const entries = useMemo(() => views.map((view) => view.entry), [views]);
  const statusOf = (entry: LibraryEntry) => byKey.get(entry.key)!.state;
  const shown = filterEntries(entries, filters, data.now, { statusOf }).map((entry) => byKey.get(entry.key)!);
  const chips: ChipOption[] = [
    { value: "", label: "All", count: views.length },
    ...STATES.map((value) => ({ value, label: COURSE_STATE_LABELS[value], count: views.filter((view) => view.state === value).length })),
  ];
  const groups = contextGroups(shown, (view) => view.entry.subjectKey, profile?.board ?? null, profile?.qualification ?? null);
  const failed = data.courses.status === "error";

  return (
    <Section
      id="lib-courses"
      title="My courses"
      sample={views.length > 0}
      state={failed ? "error" : state}
      onRetry={failed ? () => data.retry("courses") : onRetry}
      errorText={failureText("Your courses", failed)}
      rows={4}
    >
      {!views.length ? (
        <EmptyNote title="No courses yet" action={<Link className="btn btn--neutral btn--sm" href={routes.courses()}>Browse courses</Link>}>
          Courses you buy appear here, with your place in each one.
        </EmptyNote>
      ) : (
        <>
          <FilterBar
            searchLabel="Search your courses"
            filters={filters}
            onChange={setFilters}
            chips={{ label: "Course progress", key: "status", options: chips }}
            facetList={facets(entries, filters, catalog, ["board", "qual", "subject"])}
            resultText={resultText(shown.length, views.length, "course")}
          />
          {!shown.length ? (
            <NoMatch what="courses" onClear={() => setFilters(NO_FILTERS)} />
          ) : (
            groups.map((group) => (
              <div key={group.id} className="mlib-group">
                {group.label ? <h3 className="mlib-group__title">{group.label}</h3> : null}
                <ul className="mlib-grid" aria-label={group.label ?? "Courses"}>
                  {group.items.map((view) => (
                    <OwnedCourseCard key={view.owned.id} view={view} />
                  ))}
                </ul>
              </div>
            ))
          )}
          <p className="mlib-note">
            Courses bought separately (samples). Which course videos a Student Plan will include isn&rsquo;t decided yet, so none are listed as included.
          </p>
        </>
      )}
    </Section>
  );
}
