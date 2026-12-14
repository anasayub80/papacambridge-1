"use client";

import { COURSE_ART, CourseCard } from "@/components/courses/course-card";
import { useBoard } from "@/context/board-provider";
import type { BoardSlug } from "@/data/boards";
import { getCourseSummaries, getFeaturedCourses } from "@/data/course-list";
import type { CourseSummary as Course } from "@/data/course-model";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type FocusEvent } from "react";
import type { ArtName } from "./theme-art";

const artOf = (course: Course): ArtName => COURSE_ART[course.art];

/**
 * Row order: one course per artwork in turn (catalogue order within each artwork), so covers that
 * share artwork are as far apart as the number of artworks allows and never sit side by side.
 */
function spaceOutArt(courses: readonly Course[]) {
  const groups = new Map<ArtName, Course[]>();
  for (const course of courses) {
    const key = artOf(course);
    groups.set(key, [...(groups.get(key) ?? []), course]);
  }
  const lists = [...groups.values()];
  const rows: Course[] = [];
  for (let i = 0; rows.length < courses.length; i++) {
    for (const list of lists) {
      const course = list[i];
      if (course) rows.push(course);
    }
  }
  return rows;
}

/**
 * The chosen board's courses only (owner brief, 14 Dec 2026): its featured courses, else all of its
 * courses; none until a board is chosen.
 */
function coursesFor(board: BoardSlug | null): Course[] {
  if (!board) return [];
  const featured = getFeaturedCourses().filter((course) => course.board.slug === board);
  return spaceOutArt(featured.length ? featured : getCourseSummaries().filter((course) => course.board.slug === board));
}

const reducedMotion = () =>
  typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Course cards in a horizontal row, on the reference carousel pattern: a native scroll
 * row with snapping (touch, trackpad and Shift+wheel), the round previous/next buttons and the
 * thin progress bar. The buttons sit in a row under the cards (on cards this size, overlaid
 * arrows would cover the text) and only show when the row overflows; at either end the button
 * is marked disabled but keeps focus. Cards are links, so Tab walks through them and the row
 * brings each focused card fully into view. Nothing pins or takes over the page scroll.
 */
export function CourseShowcase() {
  const { selectedBoard, selectedBoardSlug, boardKnown } = useBoard();
  const COURSES = useMemo(() => coursesFor(selectedBoardSlug), [selectedBoardSlug]);
  const track = useRef<HTMLUListElement>(null);
  const bar = useRef<HTMLElement>(null);
  // Until JavaScript has measured the row, the controls stay hidden (they would do nothing).
  const [edge, setEdge] = useState({ start: true, end: true, scrollable: false });

  const update = useCallback(() => {
    const el = track.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const p = max > 1 ? Math.min(1, Math.max(0, el.scrollLeft / max)) : 0;
    if (bar.current) bar.current.style.transform = `scaleX(${p})`;
    setEdge((was) => {
      const now = { start: el.scrollLeft <= 2, end: el.scrollLeft >= max - 2, scrollable: max > 1 };
      return was.start === now.start && was.end === now.end && was.scrollable === now.scrollable ? was : now;
    });
  }, []);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    update();
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(onScroll) : null;
    ro?.observe(el);
    // Thumbnails are lazy; ArtLoader (on the homepage) starts the visible theme's copies after load.
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      ro?.disconnect();
    };
    // The row mounts or changes when a board is chosen or changed.
  }, [update, COURSES]);

  /** Moves by the number of whole cards in view (at least one); snapping settles the position. */
  const step = (dir: 1 | -1) => {
    if (dir === -1 ? edge.start : edge.end) return;
    const el = track.current;
    const card = el?.querySelector<HTMLElement>(".cc");
    if (!el || !card) return;
    const style = getComputedStyle(el);
    const gap = parseFloat(style.columnGap) || 16;
    const pad = parseFloat(style.paddingLeft) || 0;
    const per = card.offsetWidth + gap;
    const inView = Math.max(1, Math.floor((el.clientWidth - pad * 2 + gap) / per));
    el.scrollBy({ left: dir * per * inView, behavior: reducedMotion() ? "auto" : "smooth" });
  };

  /**
   * Chrome only scrolls a focused element that is less than about 32px visible, so Tab could
   * leave a card mostly cut off at the edge. After the browser's own focus scroll (next frame),
   * this moves the row to the nearest snap position that shows the whole card.
   */
  const revealFocused = (event: FocusEvent<HTMLUListElement>) => {
    const card = (event.target as HTMLElement).closest<HTMLElement>(".cc");
    requestAnimationFrame(() => {
      const el = track.current;
      if (!el || !card) return;
      const pad = parseFloat(getComputedStyle(el).paddingLeft) || 0;
      const box = el.getBoundingClientRect();
      const lo = box.left + pad;
      const hi = box.right - pad;
      const r = card.getBoundingClientRect();
      if (r.left >= lo - 1 && r.right <= hi + 1) return;
      let left: number;
      if (r.left < lo) {
        left = el.scrollLeft + r.left - lo; // its own snap position: its start at the left padding
      } else {
        const need = el.scrollLeft + r.right - hi;
        const snaps = [...el.querySelectorAll<HTMLElement>(".cc")].map(
          (c) => el.scrollLeft + c.getBoundingClientRect().left - lo,
        );
        left = snaps.find((s) => s >= need - 1) ?? el.scrollWidth;
      }
      el.scrollTo({ left, behavior: reducedMotion() ? "auto" : "smooth" });
    });
  };

  if (!COURSES.length) {
    return (
      <div className="wrap">
        {boardKnown ? (
          <p className="state ccar__none">
            {selectedBoard
              ? `There are no sample courses for ${selectedBoard.code} yet.`
              : "Choose your exam board at the top of the page to see its courses."}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="ccar">
      <ul className="ccar__track" id="course-track" ref={track} aria-label="Sample courses" onFocus={revealFocused}>
        {COURSES.map((course) => (
          <CourseCard key={course.slug} course={course} />
        ))}
      </ul>
      <div className="wrap ccar__foot" hidden={!edge.scrollable}>
        <div className="ccar__nav">
          <div className="hscroll__bar ccar__bar" aria-hidden="true">
            <i ref={bar} />
          </div>
          <button
            type="button"
            className="carousel__btn ccar__btn"
            aria-label="Previous courses"
            aria-controls="course-track"
            aria-disabled={edge.start}
            onClick={() => step(-1)}
          >
            <ChevronLeft width={22} height={22} strokeWidth={2} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="carousel__btn ccar__btn"
            aria-label="Next courses"
            aria-controls="course-track"
            aria-disabled={edge.end}
            onClick={() => step(1)}
          >
            <ChevronRight width={22} height={22} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
