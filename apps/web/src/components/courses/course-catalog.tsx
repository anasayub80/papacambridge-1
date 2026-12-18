"use client";

import { OwnedStrip } from "@/components/my-library/owned-strip";
import { FilterSelect } from "@/components/papers/filter-select";
import { BoardPrompt, BoardView } from "@/components/board/board-prompt";
import { useBoard, useBoardParam } from "@/context/board-provider";
import { isBoardSlug, type ExamBoardCandidate } from "@/data/boards";
import { filterCourses, getListedCourseSummaries, subjectKey, type CourseFilters } from "@/data/course-list";
import {
  COURSE_CATEGORIES,
  getCourseCategory,
  isCourseCategory,
  type CourseCategoryId,
  type CourseSummary,
} from "@/data/course-model";
import { getBoardTerms } from "@/data/curriculum";
import { replaceSearchParams, useSearchNavigationKey } from "@/lib/url-state";
import { EmptyState, ErrorState, Skeleton, useRadioGroup } from "@papacambridge/ui";
import { Search, X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useId, useMemo, useRef, useState } from "react";
import { CourseCard } from "./course-card";

type CategoryChoice = CourseCategoryId | "all";
const CATEGORY_VALUES: readonly CategoryChoice[] = ["all", ...COURSE_CATEGORIES.map((c) => c.id)];
const FILTER_KEYS = ["category", "board", "qualification", "subject", "code", "q"] as const;

/** URL → filters. Unknown or mismatched values are dropped, so any shared link still renders. */
export function readCourseFilters(params: { get(name: string): string | null }): CourseFilters {
  const courses = getListedCourseSummaries();
  const category = params.get("category");
  const board = params.get("board");
  const boardOk = isBoardSlug(board) ? board : undefined;
  const qualification = params.get("qualification");
  const subject = params.get("subject");
  const code = params.get("code")?.trim().toUpperCase();
  const q = params.get("q")?.trim().slice(0, 80);
  return {
    ...(isCourseCategory(category) ? { category } : {}),
    ...(boardOk ? { board: boardOk } : {}),
    ...(boardOk && qualification && courses.some((c) => c.board.slug === boardOk && c.qualification.slug === qualification)
      ? { qualification }
      : {}),
    ...(subject && courses.some((c) => subjectKey(c) === subject) ? { subject } : {}),
    ...(code && courses.some((c) => c.subject.code === code) ? { code } : {}),
    ...(q ? { q } : {}),
  };
}

function uniqueOptions<T extends string>(entries: readonly { value: T; label: string }[]) {
  const seen = new Map<T, string>();
  for (const entry of entries) if (!seen.has(entry.value)) seen.set(entry.value, entry.label);
  return [...seen].map(([value, label]) => ({ value, label }));
}

type PreviewState = "ready" | "loading" | "error";

/**
 * The course catalog: search, category pills with counts, board → qualification → subject → code
 * filters, all held in the URL (replaced in place, so refresh, Back and shared links keep them).
 * With every category shown, results are grouped under one heading per category, in the owner's
 * order. Only courses in one of the three categories are listed (`getListedCourseSummaries`).
 */
export function CourseCatalog() {
  const params = useSearchParams();
  useBoardParam(params.get("board"));
  const { selectedBoard } = useBoard();
  const navigation = useSearchNavigationKey();
  // `board-view` keeps one screen of height while the board is read (the prompt shows a quiet
  // placeholder then), so the note and footer below never move when the courses arrive (QA-11).
  return (
    <BoardView>
      {selectedBoard ? (
        // Re-mounted per board: a level, subject or code chosen for one board never carries over.
        // And per link to this page (the header's Courses menu), which reads its filters afresh.
        <BoardCourseCatalog key={`${selectedBoard.slug}:${navigation}`} board={selectedBoard} />
      ) : (
        <BoardPrompt lede="Courses are listed for one exam board at a time." />
      )}
    </BoardView>
  );
}

/** The chosen board's courses only (owner brief, 14 Dec 2026): no board filter, no other board's course. */
function BoardCourseCatalog({ board }: { board: ExamBoardCandidate }) {
  const params = useSearchParams();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const courses = useMemo(() => getListedCourseSummaries().filter((course) => course.board.slug === board.slug), [board.slug]);
  const [filters, setFilters] = useState<CourseFilters>(() => ({ ...readCourseFilters(params), board: board.slug }));
  const [previewState, setPreviewState] = useState<PreviewState>("ready");

  const update = (patch: Partial<CourseFilters>, delay = 0) => {
    const next: Record<string, unknown> = { ...filters, ...patch, board: board.slug };
    // Narrower filters belong to the wider one: a new board clears its qualification and code.
    if ("board" in patch && patch.board !== filters.board) delete next.qualification;
    if (("board" in patch && patch.board !== filters.board) || ("qualification" in patch) || ("subject" in patch)) {
      if (!("code" in patch)) delete next.code;
    }
    for (const key of Object.keys(next)) if (next[key] === undefined || next[key] === "") delete next[key];
    const clean = next as CourseFilters;
    setFilters(clean);
    replaceSearchParams(
      Object.fromEntries(FILTER_KEYS.map((key) => [key, (key === "q" ? clean.q?.trim() : clean[key]) || null])),
      delay,
    );
  };
  const clearAll = () => update({ category: undefined, qualification: undefined, subject: undefined, code: undefined, q: undefined });

  const categoryRadio = useRadioGroup<CategoryChoice>({
    values: CATEGORY_VALUES,
    value: filters.category ?? "all",
    onChange: (next) => update({ category: next === "all" ? undefined : next }),
  });

  // Options come from the courses that match the wider filters, so no option leads to nothing.
  const qualifications = useMemo(() => {
    return uniqueOptions(
      filterCourses(courses, { board: filters.board }).map((c) => ({ value: c.qualification.slug, label: c.qualification.name })),
    );
  }, [courses, filters.board]);
  const subjects = useMemo(
    () =>
      uniqueOptions(
        filterCourses(courses, { board: filters.board, qualification: filters.qualification, category: filters.category })
          .map((c) => ({ value: subjectKey(c), label: c.subject.name }))
          .sort((a, b) => a.label.localeCompare(b.label)),
      ),
    [courses, filters.board, filters.qualification, filters.category],
  );
  const codes = useMemo(
    () =>
      uniqueOptions(
        filterCourses(courses, {
          board: filters.board,
          qualification: filters.qualification,
          subject: filters.subject,
          category: filters.category,
        }).flatMap((c) => (c.subject.code ? [{ value: c.subject.code, label: c.subject.code }] : [])),
      ),
    [courses, filters.board, filters.qualification, filters.subject, filters.category],
  );
  const codeLabel = (filters.board && getBoardTerms(filters.board).codeTerm) || "Code";

  const matching = useMemo(() => filterCourses(courses, filters), [courses, filters]);
  const categoryCounts = useMemo(() => {
    const base = filterCourses(courses, { ...filters, category: undefined });
    const counts = new Map<CategoryChoice, number>([["all", base.length]]);
    for (const course of base) if (course.category) counts.set(course.category, (counts.get(course.category) ?? 0) + 1);
    return counts;
  }, [courses, filters]);
  // A chosen category that has no course at all, whatever the other filters say.
  const emptyCategory =
    filters.category && !courses.some((course) => course.category === filters.category) ? getCourseCategory(filters.category) : null;
  const groups = COURSE_CATEGORIES.map((category) => ({
    category,
    courses: matching.filter((course) => course.category === category.id),
  })).filter((group) => group.courses.length > 0);

  const active = FILTER_KEYS.filter((key) => key !== "board" && (key === "q" ? filters.q?.trim() : filters[key])).length;

  return (
    <section aria-label="Courses" className="ccat">
      <OwnedStrip board={board.slug} only="courses" />
      <div className="pp__tools">
        <form role="search" className="pg__search-form pp__search" onSubmit={(event) => event.preventDefault()}>
          <label htmlFor={inputId} className="pg__label">
            Find a course
          </label>
          <div className="field">
            <Search width={20} height={20} strokeWidth={2} aria-hidden="true" />
            <input
              ref={inputRef}
              id={inputId}
              type="search"
              value={filters.q ?? ""}
              onChange={(event) => update({ q: event.target.value }, 250)}
              placeholder="e.g. Physics or 0625"
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="search"
            />
            {filters.q ? (
              <button
                type="button"
                className="gx__clear"
                onClick={() => {
                  update({ q: undefined });
                  inputRef.current?.focus();
                }}
                aria-label="Clear course search"
              >
                <X width={18} height={18} strokeWidth={2} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </form>

        <div role="radiogroup" aria-label="Course category" className="srch__kinds">
          {CATEGORY_VALUES.map((value) => (
            <button
              key={value}
              type="button"
              {...categoryRadio(value)}
              onClick={() => update({ category: value === "all" ? undefined : value })}
              className="pill-link"
            >
              <span>{value === "all" ? "All courses" : COURSE_CATEGORIES.find((c) => c.id === value)!.title}</span>
              <span className="sr-only">, </span>
              <span className="count">{categoryCounts.get(value) ?? 0}</span>
            </button>
          ))}
        </div>

        <div className="pp__filters" role="group" aria-label="Filter courses">
          {qualifications.length > 1 || filters.qualification ? (
            <FilterSelect
              label="Qualification"
              allLabel="All"
              value={filters.qualification}
              options={qualifications}
              onChange={(qualification) => update({ qualification })}
            />
          ) : null}
          {subjects.length > 1 || filters.subject ? (
            <FilterSelect
              label="Subject"
              allLabel="All subjects"
              value={filters.subject}
              options={subjects}
              onChange={(subject) => update({ subject })}
            />
          ) : null}
          {codes.length > 1 || filters.code ? (
            <FilterSelect
              label={codeLabel}
              allLabel="All codes"
              value={filters.code}
              options={codes}
              onChange={(code) => update({ code })}
            />
          ) : null}
          {active > 0 ? (
            <button type="button" className="pp__clear" onClick={clearAll}>
              Clear filters
            </button>
          ) : null}
        </div>
        <p className="ccat__hint">
          <span>
            Showing <b>{board.code}</b> courses. Change the board from the board button in the header.
          </span>
        </p>
      </div>

      <p aria-live="polite" className="srch__status pc-tabular pp__status">
        {previewState === "ready" && matching.length > 0
          ? `${matching.length} sample ${board.code} ${matching.length === 1 ? "course" : "courses"}`
          : ""}
      </p>

      {previewState === "loading" ? (
        <div role="status" aria-label="Loading courses">
          <ul className="cgrid" aria-hidden="true">
            {Array.from({ length: 6 }, (_, i) => (
              <li key={i} className="cc cc--ghost">
                <Skeleton className="cc__cover" />
                <div className="cc__body">
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-5 w-4/5" />
                  <Skeleton className="h-4 w-1/2" />
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : previewState === "error" ? (
        <ErrorState
          title="Courses couldn't load"
          description="Check your connection and try again. Your search and filters are kept."
          onRetry={() => setPreviewState("ready")}
        />
      ) : matching.length === 0 ? (
        emptyCategory ? (
          // A category from the Courses menu with no course in it yet (owner, 12 Dec 2026).
          <EmptyState
            title={`No ${emptyCategory.title} yet`}
            description="No course of this kind exists yet. Which courses PapaCambridge offers is not decided."
            action={
              <button type="button" onClick={clearAll} className="btn btn--outline btn--sm">
                See all courses
              </button>
            }
          />
        ) : (
          <EmptyState
            title={
              courses.length === 0
                ? `No sample courses for ${board.code}`
                : filters.q
                  ? `No courses match “${filters.q.trim()}”`
                  : "No courses match these filters"
            }
            description="Which courses PapaCambridge offers is not decided. Clear the filters to see every sample course."
            action={
              <button type="button" onClick={clearAll} className="btn btn--outline btn--sm">
                Clear filters
              </button>
            }
          />
        )
      ) : (
        groups.map(({ category, courses: list }) => (
          <section key={category.id} className="ccat__group" aria-labelledby={`cat-${category.id}`}>
            <div className="ccat__head">
              <h2 id={`cat-${category.id}`} className="pg-h2">
                {category.title}
              </h2>
              <p className="pg-sub">{category.description}</p>
            </div>
            <ul className="cgrid">
              {list.map((course: CourseSummary) => (
                <CourseCard key={course.slug} course={course} />
              ))}
            </ul>
          </section>
        ))
      )}

      {process.env.PC_FIXTURES === "1" ? (
        <p className="dir__qa">
          <span>Preview states:</span>
          <button
            type="button"
            onClick={() => {
              setPreviewState("loading");
              window.setTimeout(() => setPreviewState("ready"), 900);
            }}
          >
            Loading
          </button>
          <span aria-hidden="true">·</span>
          <button type="button" onClick={() => setPreviewState((s) => (s === "error" ? "ready" : "error"))}>
            {previewState === "error" ? "Restore" : "Error"}
          </button>
        </p>
      ) : null}
    </section>
  );
}
