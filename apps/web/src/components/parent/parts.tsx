"use client";

import { formatDay } from "@/lib/calendar-date";
import { Select } from "@papacambridge/ui/select";
import { ChevronDown, CircleCheck, CircleDashed, CircleHelp, EyeOff, RotateCw, TriangleAlert } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import type { CourseCompletion } from "@/data/parent/model";
import { portalTitle } from "./nav-config";
import { CATEGORY_LABELS, courseShare, courseText, type Category, type CategoryMix, type FilterOption } from "./overview-model";
import { useSectionStatus } from "./parent-context";

const WEEKDAY = new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: "UTC" });
const WEEKDAY_SHORT = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" });
const toUtc = (date: string) => Date.parse(`${date}T00:00:00Z`);

/**
 * The tab title for a portal page. Next streams the route's metadata into the page after it renders,
 * which puts the route's generic <title> back, so the title is applied again whenever the head
 * changes while the page is shown. `null` leaves the route's title alone (while a child loads).
 */
export function usePortalTitle(title: string | null) {
  useEffect(() => {
    if (!title) return;
    const apply = () => {
      if (document.title !== title) document.title = title;
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [title]);
}

/** The tab title for a route file that renders no portal component of its own (the portal 404). */
export function PortalTitle({ parts }: { parts: string[] }) {
  usePortalTitle(portalTitle(...parts));
  return null;
}

/** "Thursday 10 December 2026": dates are written out, never relative alone. */
export function longDay(date: string): string {
  return `${WEEKDAY.format(toUtc(date))} ${formatDay(date)}`;
}

/** A dated item's when: "10 December 2026", or "week of 7 December 2026" when only its week is shared (`weekOnly`). */
export function whenText(item: { readonly day: string; readonly weekOnly?: true }): string {
  return item.weekOnly ? `week of ${formatDay(item.day)}` : formatDay(item.day);
}

/** As `whenText`, with the weekday: "Thursday 10 December 2026", or "Week of 7 December 2026". */
export function whenLong(item: { readonly day: string; readonly weekOnly?: true }): string {
  return item.weekOnly ? `Week of ${formatDay(item.day)}` : longDay(item.day);
}

export function weekdayName(date: string): string {
  return WEEKDAY.format(toUtc(date));
}

/** "Thu": the week strip's day letters. */
export function weekdayShort(date: string): string {
  return WEEKDAY_SHORT.format(toUtc(date));
}

/** The page heading block: eyebrow, title (focused after a route change by the shell), lede. */
export function PageHead({
  eyebrow,
  title,
  titleId,
  lede,
  tags,
  children,
}: {
  eyebrow?: ReactNode;
  title: string;
  /** The heading's id, when something else moves focus to it (the plan journey's step 1). */
  titleId?: string;
  lede?: ReactNode;
  tags?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="gd-head">
      {eyebrow ? <p className="gd-head__eyebrow">{eyebrow}</p> : null}
      <div className="gd-head__row">
        <h1 id={titleId} className="gd-head__title" tabIndex={-1} data-page-title="">
          {title}
        </h1>
        {tags ? <span className="gd-head__tags">{tags}</span> : null}
      </div>
      {lede ? <p className="gd-head__lede">{lede}</p> : null}
      {children}
    </header>
  );
}

/** Marks synthetic content. Every sample family view carries one. */
export function SampleTag({ children = "Sample" }: { children?: ReactNode }) {
  return <span className="tag tag--amber">{children}</span>;
}

const CATEGORY_ICONS = { "needs-practice": TriangleAlert, developing: CircleDashed, stronger: CircleCheck, insufficient: CircleHelp } as const;

/** A practice category as words with an icon: the student's 1B.9 tag, never colour alone and never a grade. */
export function CategoryTag({ category }: { category: Category }) {
  const Icon = CATEGORY_ICONS[category];
  return (
    <span className="gd-cat" data-category={category}>
      <Icon width={14} height={14} strokeWidth={2} aria-hidden="true" />
      {CATEGORY_LABELS[category]}
    </span>
  );
}

/**
 * The 1B.9 category mix as a segmented bar, one segment per topic count. Hidden from assistive
 * technology: its words (`mixText`) always sit beside it, and it is only drawn when practice is shared.
 */
export function CategoryBar({ mix }: { mix: CategoryMix }) {
  return (
    <span className="gd-bar" aria-hidden="true">
      {mix.map((part) => (
        <span key={part.category} className="gd-bar__seg" data-category={part.category} style={{ flexGrow: part.topics }} />
      ))}
    </span>
  );
}

/**
 * A course's lessons watched in words, with an honest fill only when the number of lessons is known;
 * otherwise the count alone (1D.4: no invented percentages). The fill is decorative: the words say it.
 */
export function CourseMeter({ course }: { course: CourseCompletion }) {
  const share = courseShare(course);
  return (
    <span className="gd-meter">
      <span className="gd-meter__text">{courseText(course)}</span>
      {share !== null ? (
        <span className="gd-meter__track" aria-hidden="true">
          <span className="gd-meter__fill" style={{ width: `${Math.round(share * 100)}%` }} />
        </span>
      ) : (
        <span className="gd-meter__note">Number of lessons not available</span>
      )}
    </span>
  );
}

/** Skeleton lines for a section while it loads (the section's own, never the page's). */
export function SectionSkeleton({ rows = 3, label }: { rows?: number; label: string }) {
  return (
    <div role="status" aria-busy="true" aria-label={`Loading ${label}`} className="gd-skel">
      {Array.from({ length: rows }, (_, index) => (
        <span key={index} className="gd-skel__row" aria-hidden="true">
          <span className="gd-skel__line pc-shimmer" style={{ width: `${62 - index * 9}%` }} />
          <span className="gd-skel__line gd-skel__line--sub pc-shimmer" style={{ width: `${40 - index * 5}%` }} />
        </span>
      ))}
    </div>
  );
}

/**
 * A section of a guardian page that loads and fails on its own (UI_GUIDELINES §5): its title stays,
 * its body shows a skeleton, an error with Try again, or the content. After Try again, focus moves
 * to the section's title so it is not lost with the button.
 */
export function DataSection({
  id,
  title,
  action,
  failsInPreview,
  skeletonRows = 3,
  className,
  children,
}: {
  id: string;
  title: string;
  action?: ReactNode;
  failsInPreview?: boolean;
  skeletonRows?: number;
  className?: string;
  children: () => ReactNode;
}) {
  const { status, retry } = useSectionStatus(failsInPreview);
  const heading = useRef<HTMLHeadingElement>(null);
  const retried = useRef(false);
  useEffect(() => {
    if (retried.current && status === "ready") {
      retried.current = false;
      heading.current?.focus();
    }
  }, [status]);
  const titleId = `${id}-title`;
  return (
    <section className={className ? `gd-sec ${className}` : "gd-sec"} aria-labelledby={titleId}>
      <div className="gd-sec__head">
        <h2 id={titleId} className="gd-sec__title" ref={heading} tabIndex={-1}>
          {title}
        </h2>
        {action && status === "ready" ? <span className="gd-sec__action">{action}</span> : null}
      </div>
      {status === "loading" ? (
        <SectionSkeleton rows={skeletonRows} label={title.toLowerCase()} />
      ) : status === "error" ? (
        <div className="gd-fail" role="alert">
          <p className="gd-fail__text">
            <b>{title} didn’t load.</b> The rest of the page still works.
          </p>
          <button
            type="button"
            className="btn btn--outline btn--sm"
            onClick={() => {
              retried.current = true;
              retry();
            }}
          >
            <RotateCw width={16} height={16} strokeWidth={2} aria-hidden="true" />
            Try again
          </button>
        </div>
      ) : (
        children()
      )}
    </section>
  );
}

/**
 * What a guardian may see and what stays the student's (the approved matrix, 1D.1 §5), in plain words.
 * The first list is the most a guardian can see, never what a given child shares (1D.7 PQA-008): each
 * child chooses, and their own cards say what is not shared.
 */
export function WhatYouSee({ headingLevel = 2 }: { headingLevel?: 2 | 3 }) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <div className="gd-see">
      <div className="gd-see__col">
        <Heading className="gd-see__title">The most you can see</Heading>
        <ul className="gd-see__list">
          <li>Their name, exam board, level and subjects</li>
          <li>How their practice is going in each topic, in the same words they see: Needs practice, Developing, Stronger or Not enough practice yet</li>
          <li>Mock and practice test results, with marks from the answer key and marks they gave themselves kept apart</li>
          <li>Course lessons and videos watched, and topic notes completed</li>
          <li>Which days they studied each week and what they finished, never times of day or how long</li>
        </ul>
      </div>
      <div className="gd-see__col">
        <Heading className="gd-see__title">Stays with your child</Heading>
        <ul className="gd-see__list">
          <li>Their answers, working, notes and highlights</li>
          <li>Conversations with the study assistant</li>
          <li>Their study plan, mistakes list and what they read or searched</li>
          <li>Their purchases, email address, sign-in and devices</li>
        </ul>
      </div>
    </div>
  );
}

/**
 * A category the student does not share with this guardian (G21): said plainly in its place, never
 * an empty zero or "nothing yet", which would read as no study.
 */
export function NotShared({ name, what }: { name: string; what: string }) {
  return (
    <p className="gd-ns">
      <EyeOff className="gd-ns__icon" width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
      <span>
        <b>{what}: not shared.</b> {name} chooses what to share with you.
      </span>
    </p>
  );
}

/**
 * The kinds of finished item this list leaves out because their own category isn't shared (owner decision,
 * 18 Dec 2026): each says "not shared", in the approved neutral words, rather than a zero.
 */
export function FinishedNotShared({ name, sources }: { name: string; sources: readonly string[] }) {
  if (!sources.length) return null;
  return (
    <div className="gd-ns-list">
      {sources.map((what) => (
        <NotShared key={what} name={name} what={what} />
      ))}
    </div>
  );
}

/** Practice on PapaCambridge is never an official, examiner, predicted or board grade (1D.1 §5). */
export function PracticeNote({ children }: { children?: ReactNode }) {
  return (
    <p className="gd-note">
      Practice on PapaCambridge, not official, predicted or exam board grades.{children ? <> {children}</> : null}
    </p>
  );
}

/** A filter pill: its label is the control's name, the choice its value (the site's themed select). Results (1D.5) and Notifications (1D.6). */
export function FilterPill<V extends string>({
  id,
  label,
  allLabel,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  allLabel: string;
  value: V | "all";
  options: readonly FilterOption<V>[];
  onChange: (value: V | "all") => void;
}) {
  const items = [{ value: "all", label: allLabel }, ...options.map((option) => ({ value: option.value as string, label: `${option.label} (${option.count})` }))];
  const current = options.find((option) => option.value === value);
  return (
    <Select
      id={id}
      className="gd-fsel"
      data-set={current ? "" : undefined}
      aria-label={label}
      value={value}
      options={items}
      onValueChange={(raw) => onChange(raw === "all" ? "all" : (options.find((option) => option.value === raw)?.value ?? "all"))}
    >
      <span className="gd-fsel__k" aria-hidden="true">
        {label}
      </span>
      <span className="gd-fsel__v">{current?.label ?? allLabel}</span>
      <ChevronDown className="gd-fsel__chev" width={16} height={16} strokeWidth={2} aria-hidden="true" />
    </Select>
  );
}
