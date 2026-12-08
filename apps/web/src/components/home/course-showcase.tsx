"use client";

import { getBoardTerms } from "@/data/curriculum";
import { SYNTHETIC_COURSES, type SyntheticCoursePreview } from "@/data/synthetic-catalog";
import { ChevronLeft, ChevronRight, Play } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FocusEvent, type ReactNode } from "react";
import { ThemeArt, type ArtName } from "./theme-art";

/**
 * Course covers. The design-asset pack has no 16:9 course art: its course extracts are ~296×71px
 * strips (and two 188px frames with baked-in play buttons, not used). So each 16:9 cover is
 * composed: the code and subject set in type, and the pack's artwork at about its native size,
 * either as a band along the bottom (the strips, top and left edges feathered) or as a spot on the
 * right (the books illustration). Covers that share artwork are kept apart in the row.
 */
type Cover = { art: ArtName; fit: "band" | "spot" };
const COVER_BY_KIND: Record<SyntheticCoursePreview["visualKind"], Cover> = {
  math: { art: "courseMaths", fit: "band" },
  physics: { art: "coursePhysics", fit: "band" },
  biology: { art: "courseBiology", fit: "band" },
};
const COVER_BY_COURSE: Partial<Record<string, Cover>> = {
  // A past-paper course: the books, past paper and video illustration.
  "course-solving-9709": { art: "studyBooks", fit: "spot" },
};

function coverOf(course: SyntheticCoursePreview): Cover {
  return COVER_BY_COURSE[course.id] ?? COVER_BY_KIND[course.visualKind];
}

/**
 * Row order: one course per artwork in turn (catalogue order within each artwork), so covers that
 * share artwork are as far apart as the number of artworks allows and never sit side by side.
 */
function spaceOutArt(courses: readonly SyntheticCoursePreview[]) {
  const groups = new Map<ArtName, SyntheticCoursePreview[]>();
  for (const course of courses) {
    const key = coverOf(course).art;
    groups.set(key, [...(groups.get(key) ?? []), course]);
  }
  const lists = [...groups.values()];
  const rows: SyntheticCoursePreview[] = [];
  for (let i = 0; rows.length < courses.length; i++) {
    for (const list of lists) {
      const course = list[i];
      if (course) rows.push(course);
    }
  }
  return rows;
}

const COURSES = spaceOutArt(SYNTHETIC_COURSES);

/**
 * Keeps hyphenated words ("Past-Paper", "Pre-Exam") whole, so titles only break between words.
 * The rest stays in as few text nodes as possible, spaces included: Chrome leaves whitespace-only
 * text nodes out of an accessible name, which would run the link's words together.
 */
function keepWordsWhole(title: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let text = "";
  title.split(/(\s+)/).forEach((part, i) => {
    if (!part.includes("-")) {
      text += part;
      return;
    }
    if (text) nodes.push(text);
    text = "";
    nodes.push(
      <span className="cc__nb" key={i}>
        {part}
      </span>,
    );
  });
  if (text) nodes.push(text);
  return nodes;
}

/** Course categories as students read them. */
const CATEGORY_LABEL: Record<SyntheticCoursePreview["category"], string> = {
  "Past-Paper Solving": "Past Paper Course",
  "Crash Course": "Crash Course",
};

/** "Mathematics 0580 — Past-Paper Solving" → "Mathematics". */
function subjectOf(course: SyntheticCoursePreview) {
  const head = course.title.split(" — ")[0] ?? course.title;
  return course.syllabusCode ? head.replace(course.syllabusCode, "").trim() : head.trim();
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
  }, [update]);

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

  return (
    <div className="ccar">
      <ul className="ccar__track" id="course-track" ref={track} aria-label="Sample courses" onFocus={revealFocused}>
        {COURSES.map((course) => {
          const codeTerm = getBoardTerms(course.boardSlug).codeTerm;
          const cover = coverOf(course);
          const subject = subjectOf(course);
          const showCode = Boolean(codeTerm && course.syllabusCode);
          const titleId = `${course.id}-title`;
          const catId = `${course.id}-cat`;
          const metaId = `${course.id}-meta`;
          return (
            <li className="cc" key={course.id}>
              <Link
                className="cc__link"
                href={course.href}
                aria-labelledby={titleId}
                aria-describedby={`${catId} ${metaId}`}
              >
                <div className="cc__cover" aria-hidden="true">
                  <span className="cc__code">{showCode ? course.syllabusCode : subject}</span>
                  {showCode ? <span className="cc__subject">{subject}</span> : null}
                  <span className={`cc__art cc__art--${cover.fit}`}>
                    <ThemeArt name={cover.art} className="cc__img" />
                  </span>
                  <span className="cc__play">
                    <Play width={16} height={16} strokeWidth={2.2} />
                  </span>
                </div>
                <div className="cc__body">
                  <p className={`cc__cat${course.category === "Crash Course" ? " cc__cat--crash" : ""}`} id={catId}>
                    {CATEGORY_LABEL[course.category]}
                  </p>
                  <h3 className="cc__title" id={titleId}>
                    {keepWordsWhole(course.title)}
                  </h3>
                  <p className="cc__meta" id={metaId}>
                    {course.boardCode} · {course.qualification}
                    {showCode ? (
                      <>
                        {" · "}
                        <span className="sr-only">{codeTerm}</span> {course.syllabusCode}
                      </>
                    ) : null}
                  </p>
                </div>
              </Link>
            </li>
          );
        })}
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
