"use client";

import { CourseCover, keepWordsWhole } from "@/components/courses/course-card";
import { Meter } from "@/components/learner/parts";
import { PACK_ICONS } from "@/components/products/pack-icons";
import { getBoardBySlug, isBoardSlug } from "@/data/boards";
import { getBoardTerms } from "@/data/curriculum";
import { resolveSubject } from "@/data/learner";
import { formatDay } from "@/lib/calendar-date";
import { COURSE_STATE_LABELS, type CourseView, type ProductView } from "@/lib/library/sources";
import { routes } from "@/lib/routes";
import { Package } from "lucide-react";
import Link from "next/link";
import { AccessTag } from "./entry-row";

/** "CAIE · IGCSE · 0625", from a subject key (also for subjects no longer in the catalog). */
function metaLine(subjectKey: string, fallbackCode?: string | null): string {
  const subject = resolveSubject(subjectKey);
  if (!subject) {
    const [board, , slug] = subjectKey.split("/");
    return [isBoardSlug(board) ? getBoardBySlug(board).code : board, slug?.split("-").pop()].filter(Boolean).join(" · ");
  }
  const showCode = Boolean(getBoardTerms(subject.board).codeTerm && subject.subject.code);
  return [subject.boardCode, subject.qualification.name, showCode ? subject.subject.code : fallbackCode].filter(Boolean).join(" · ");
}

/**
 * The pack cover: composed like the course covers (UI_GUIDELINES §5): the code and subject set in
 * type, and the pack type with its icon along the bottom. The design-asset pack has no study-pack
 * artwork, so nothing is drawn that isn't the product's own information. Decorative.
 */
function PackCover({ view }: { view: ProductView }) {
  const subject = resolveSubject(view.product.subjectKey);
  const showCode = Boolean(subject && getBoardTerms(subject.board).codeTerm && subject.subject.code);
  const Icon = (view.product.type && PACK_ICONS[view.product.type]) || Package;
  const big = showCode ? subject!.subject.code! : (subject?.subject.name ?? view.product.title.split(" ")[0]);
  return (
    <div className="cc__cover mlib-cover mlib-cover--pack" aria-hidden="true">
      <span className="cc__code">{big}</span>
      {showCode ? <span className="cc__subject">{subject!.subject.name}</span> : subject ? <span className="cc__subject">{subject.boardCode}</span> : null}
      <span className="mlib-cover__type">
        <Icon width={18} height={18} strokeWidth={2} />
        {view.product.category}
      </span>
      <span className="tag tag--amber mlib-cover__sample">Sample</span>
    </div>
  );
}

/**
 * An owned study pack: cover, type, title, board · qualification · code, the papers chosen and the
 * session it covers, its access tag and sample terms, then Open (the whole card) and, only where the
 * sample's rights allow it, Download, which is not connected in the prototype.
 */
export function ProductCard({ view, downloadNoteId }: { view: ProductView; downloadNoteId: string }) {
  const { product, entry } = view;
  const titleId = `${product.id}-title`;
  return (
    <li className="mlib-card" data-off={entry.access.status === "unavailable" || entry.access.status === "expired" || undefined}>
      <PackCover view={view} />
      <div className="mlib-card__body">
        <p className="mlib-card__cat">{product.category}</p>
        <h3 className="mlib-card__title" id={titleId}>
          {product.title}
        </h3>
        <p className="mlib-card__meta">{metaLine(product.subjectKey)}</p>
        <dl className="mlib-card__facts">
          {product.variations.length ? (
            <div>
              <dt>Papers</dt>
              <dd>{product.variations.join(", ")}</dd>
            </div>
          ) : null}
          <div>
            <dt>Covers</dt>
            <dd>{product.session}</dd>
          </div>
          <div>
            <dt>Bought</dt>
            <dd>{formatDay(product.purchasedOn)} (sample)</dd>
          </div>
        </dl>
        <p className="mlib-card__status">
          <AccessTag entry={entry} />
          <span>{product.terms}</span>
        </p>
      </div>
      <div className="mlib-card__actions">
        {entry.action ? (
          <Link className="btn btn--neutral btn--sm mlib-stretch" href={entry.action.href} aria-describedby={titleId}>
            {entry.action.label}
          </Link>
        ) : entry.secondary ? (
          <Link className="btn btn--neutral btn--sm" href={entry.secondary.href}>
            {entry.secondary.label}
          </Link>
        ) : null}
        {product.download && entry.access.status === "open" ? (
          <button type="button" className="btn btn--neutral btn--sm mlib-card__dl" disabled aria-describedby={`${titleId} ${downloadNoteId}`}>
            Download
          </button>
        ) : entry.access.status === "open" ? (
          <span className="mlib-card__online">Online only</span>
        ) : null}
      </div>
    </li>
  );
}

/**
 * An owned course: the approved image-first cover and card text (category, title, board ·
 * qualification · code), then lesson progress (this tab's, or the sample's, tagged), the access
 * source and terms, and Start, Continue (the last lesson, at its saved place) or Watch again.
 */
export function OwnedCourseCard({ view }: { view: CourseView }) {
  const { course, owned, entry } = view;
  const titleId = `${owned.id}-title`;
  const cover = course ? { art: course.art, board: { slug: course.board }, subject: { code: course.code ?? undefined, name: course.subjectName } } : null;
  return (
    <li className="mlib-card mlib-card--course" data-off={entry.access.status === "unavailable" || undefined}>
      {cover ? <CourseCover course={cover} className="mlib-cover" /> : <div className="cc__cover mlib-cover" aria-hidden="true" />}
      <div className="mlib-card__body">
        <p className={`cc__cat${owned.category === "crash-courses" ? " cc__cat--crash" : ""}`}>{owned.categoryLabel}</p>
        <h3 className="mlib-card__title" id={titleId}>
          {keepWordsWhole(owned.title)}
        </h3>
        <p className="mlib-card__meta">{metaLine(owned.subjectKey)}</p>
        {course ? (
          <div className="mlib-card__progress">
            <p className="mlib-card__state">
              <span>{COURSE_STATE_LABELS[view.state]}</span>
              {view.progressSource === "sample" ? <span className="tag tag--amber">Sample progress</span> : null}
            </p>
            {view.total ? <Meter value={view.done / view.total} label={`${view.done} of ${view.total} lessons${view.progressSource === "sample" ? " (sample)" : ""}`} /> : null}
            <p className="mlib-card__ptext">{entry.progress?.text}</p>
            {view.next && view.state === "in-progress" ? <p className="mlib-card__next">Lesson {view.next.number}: {view.next.title}</p> : null}
          </div>
        ) : null}
        <p className="mlib-card__status">
          <AccessTag entry={entry} />
          <span>{owned.terms}</span>
        </p>
      </div>
      <div className="mlib-card__actions">
        {entry.action ? (
          <Link className={`btn btn--sm mlib-stretch ${view.state === "completed" ? "btn--neutral" : "btn--primary"}`} href={entry.action.href} aria-describedby={titleId}>
            {entry.action.label}
          </Link>
        ) : (
          <Link className="btn btn--neutral btn--sm" href={routes.help("courses")}>
            Course help
          </Link>
        )}
        {course ? (
          <Link className="mlib-card__link" href={routes.course(course.slug)}>
            Course details<span className="sr-only">: {owned.title}</span>
          </Link>
        ) : null}
      </div>
    </li>
  );
}
