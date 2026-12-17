"use client";

import { keepWordsWhole } from "@/components/courses/course-card";
import { CourseCover, libraryCourseCover } from "@/components/courses/course-cover";
import { Meter } from "@/components/learner/parts";
import { ProductCover, type CoverSource } from "@/components/store/product-cover";
import { getBoardBySlug, isBoardSlug } from "@/data/boards";
import { getBoardTerms } from "@/data/curriculum";
import { resolveSubject } from "@/data/learner";
import { aiMarkingOffered, aiMarkingPapers } from "@/lib/access/ai-marking-access";
import { formatDay } from "@/lib/calendar-date";
import { COURSE_STATE_LABELS, type CourseView, type ProductView } from "@/lib/library/sources";
import { routes } from "@/lib/routes";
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
 * The pack's own cover: the storefront's `ProductCover`, the same artwork as the catalog, at the
 * card's full width (sizes in app/covers.css); a solved purchase's in its type's colour and name. A
 * withdrawn pack whose subject is gone keeps its board, name and category. Decorative; the page and
 * each card say the purchases are samples.
 */
function PackCover({ view }: { view: ProductView }) {
  const { product } = view;
  const subject = resolveSubject(product.subjectKey);
  const [board] = product.subjectKey.split("/");
  const cover: CoverSource = {
    type: product.type ?? "",
    typeTitle: product.category,
    boardCode: subject?.boardCode ?? (isBoardSlug(board) ? getBoardBySlug(board).code : (board ?? "")),
    qualification: { name: subject?.qualification.name ?? "" },
    subject: { name: subject?.subject.name ?? product.title, ...(subject?.subject.code ? { code: subject.subject.code } : {}) },
    ...(product.solvedType ? { solvedType: product.solvedType } : {}),
  };
  return <ProductCover product={cover} className="mlib-pack" />;
}

/**
 * An owned study pack: cover, type, title, board · qualification · code, the papers chosen and the
 * session it covers, its access tag and sample terms, then Open (the whole card) and, only where the
 * sample's rights allow it, Download, which is not connected in the prototype. `compact` (learner
 * Home, 14 Dec 2026) keeps the cover, the card's text, its access tag and Open: the facts, terms
 * and Download stay on My Library.
 */
export function ProductCard({ view, downloadNoteId = "", compact = false }: { view: ProductView; downloadNoteId?: string; compact?: boolean }) {
  const { product, entry } = view;
  const titleId = `${product.id}-title`;
  // AI marking comes with the purchase (owner brief §4, 14 Dec 2026): named only while its access is
  // open and only for the Answer Online papers it covers. Nothing to switch on.
  const aiPapers =
    aiMarkingOffered() && entry.access.status === "open" && product.type
      ? aiMarkingPapers({ type: product.type, subjectKey: product.subjectKey, coverage: product.paperCoverage ?? null })
      : [];
  return (
    <li className="mlib-card" data-off={entry.access.status === "unavailable" || entry.access.status === "expired" || undefined}>
      <PackCover view={view} />
      <div className="mlib-card__body">
        <p className="mlib-card__cat">{product.category}</p>
        <h3 className="mlib-card__title" id={titleId}>
          {product.title}
        </h3>
        <p className="mlib-card__meta">{metaLine(product.subjectKey)}</p>
        {compact ? null : (
          <dl className="mlib-card__facts">
            {product.variations.length ? (
              <div>
                <dt>Papers</dt>
                <dd>{product.variations.join(", ")}</dd>
              </div>
            ) : null}
            {product.session ? (
              <div>
                <dt>Covers</dt>
                <dd>{product.session}</dd>
              </div>
            ) : null}
            <div>
              <dt>Bought</dt>
              <dd>{formatDay(product.purchasedOn)} (sample)</dd>
            </div>
            {aiPapers.length ? (
              <div>
                <dt>AI marking</dt>
                <dd>Included on Answer Online for {aiPapers.map((paper) => paper.label).join(", ")}</dd>
              </div>
            ) : null}
          </dl>
        )}
        <p className="mlib-card__status">
          <AccessTag entry={entry} />
          {compact ? null : <span>{product.terms}</span>}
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
        {compact ? null : product.download && entry.access.status === "open" ? (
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
 * An owned course: the shared course cover (`CourseCover`) and card text (category, title, board ·
 * qualification · code), then lesson progress (this tab's, or the sample's, tagged), the access
 * source and terms, and Start, Continue (the last lesson, at its saved place) or Watch again.
 */
export function OwnedCourseCard({ view }: { view: CourseView }) {
  const { course, owned, entry } = view;
  const titleId = `${owned.id}-title`;
  return (
    <li className="mlib-card mlib-card--course" data-off={entry.access.status === "unavailable" || undefined}>
      {course ? <CourseCover cover={libraryCourseCover(course)} className="mlib-cover" /> : <div className="cc__cover mlib-cover" aria-hidden="true" />}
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
