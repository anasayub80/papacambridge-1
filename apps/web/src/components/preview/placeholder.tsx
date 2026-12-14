"use client";

import { useBoard, useBoardPastPapersHref } from "@/context/board-provider";
import { isBoardSlug } from "@/data/boards";
import { getSubject } from "@/data/curriculum";
import { notBuiltPage, notBuiltPlanLine, type NotBuiltPage } from "@/data/not-built-pages";
import { routes } from "@/lib/routes";
import { ArrowLeft, Compass } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect } from "react";

function formatSlugPath(segments: string[]): string {
  return segments
    .map((s) => s.replace(/-/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase()))
    .join(" / ");
}

/** What a visitor is told about this link, or null when only the reviewer note applies. */
function getPlannedPhase(segments: string[]): string | null {
  const first = segments[0] ?? "";
  if (first === "courses" || segments.includes("courses")) {
    return "Courses are built (Phase 1A.5), but this old course link matches no sample course. Browse all courses instead.";
  }
  if (first === "boards" && segments.length === 5) {
    return "This subject has no sample data for this section yet, so there is nothing to list. Subjects with sample data link straight to their pages. Which subjects launch with what is an owner decision.";
  }
  return null;
}

/**
 * Delivery planning and the route path are notes for reviewers (QA-06, 14 Dec 2026): they show only
 * in the fixture environment, never to visitors.
 */
function ReviewerNote({ segments }: { segments: string[] }) {
  return (
    <>
      <p className="pv-page__note-h">Scheduled delivery slice</p>
      <p>Not scheduled yet (owner to decide).</p>
      <p className="pv-page__route">
        Route path: <code>/preview/{segments.join("/")}</code>
      </p>
    </>
  );
}

/** /preview/boards/<board>/<qualification>/<subject>/… links back to the real subject page. */
function getSubjectHref(segments: string[]): string | null {
  const [first, board, qualification, subject] = segments;
  if (first !== "boards" || !isBoardSlug(board) || !qualification || !subject) return null;
  return getSubject(board, qualification, subject) ? routes.subject(board, qualification, subject) : null;
}

export function PrototypePlaceholder() {
  const params = useParams<{ slug?: string[] }>();
  const slugParam = params.slug;
  const segments = Array.isArray(slugParam) ? slugParam : [];
  const boardFromPath =
    segments[0] === "boards" && isBoardSlug(segments[1]) ? segments[1] : null;
  const { selectedBoard, selectedBoardSlug, setBoardSlug } = useBoard();
  const pastPapersHref = useBoardPastPapersHref();

  // If navigating directly to /preview/boards/<boardSlug>/..., sync persisted board context
  useEffect(() => {
    if (boardFromPath) {
      setBoardSlug(boardFromPath);
    }
  }, [boardFromPath, setBoardSlug]);

  const page = notBuiltPage(segments);
  if (page) return <NotBuiltPlaceholder page={page} segments={segments} links={page.links({ slug: selectedBoardSlug, pastPapersHref })} />;

  const title = segments.length > 0 ? formatSlugPath(segments) : "Prototype Destination";
  const plannedPhase = getPlannedPhase(segments);
  const subjectHref = getSubjectHref(segments);

  return (
    <section className="ph ph--center pv-page" aria-labelledby="preview-heading">
      <div className="wrap ph__grid">
        <div className="ph__copy">
          <p className="ph__meta pv-page__tags">
            <span className="tag tag--amber">Prototype placeholder</span>
            {selectedBoard ? <span className="tag">Active board preserved: {selectedBoard.code}</span> : null}
          </p>
          <h1 id="preview-heading">{title}</h1>
          <p className="ph__lede">
            This page is a navigation placeholder for a later UI batch.{" "}
            {selectedBoard ? (
              <>
                Going back keeps your selected exam board (<strong>{selectedBoard.code}</strong>) and colour theme.
              </>
            ) : (
              "Going back keeps your colour theme."
            )}
          </p>

          {plannedPhase ? (
            <div className="note pv-page__note">
              <Compass width={20} height={20} strokeWidth={1.9} aria-hidden="true" />
              <div>
                <p>{plannedPhase}</p>
              </div>
            </div>
          ) : process.env.PC_FIXTURES === "1" ? (
            <div className="note pv-page__note">
              <Compass width={20} height={20} strokeWidth={1.9} aria-hidden="true" />
              <div>
                <ReviewerNote segments={segments} />
              </div>
            </div>
          ) : null}

          <div className="ph__ctas">
            {segments[0] === "courses" ? (
              <Link href={routes.courses()} className="btn btn--primary">
                <span>Browse all courses</span>
              </Link>
            ) : null}
            {subjectHref ? (
              <Link href={subjectHref} className="btn btn--primary">
                <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
                <span>Back to subject</span>
              </Link>
            ) : null}
            <Link href="/" className={subjectHref || segments[0] === "courses" ? "btn btn--outline" : "btn btn--primary"}>
              <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
              <span>{selectedBoard ? `Back to homepage (keep ${selectedBoard.code})` : "Back to homepage"}</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * A header destination that is not built yet (owner's menu, 12 Dec 2026): what it is, the plan that
 * includes it where PRODUCT says so, and the closest pages that exist. The same page pattern as above.
 */
function NotBuiltPlaceholder({ page, segments, links }: { page: NotBuiltPage; segments: string[]; links: ReturnType<NotBuiltPage["links"]> }) {
  const plan = notBuiltPlanLine(page);
  return (
    <section className="ph ph--center pv-page" aria-labelledby="preview-heading">
      <div className="wrap ph__grid">
        <div className="ph__copy">
          <p className="ph__meta pv-page__tags">
            <span className="tag tag--amber">Not available yet</span>
            {plan ? <span className="tag">{plan}</span> : null}
          </p>
          <h1 id="preview-heading">{page.title}</h1>
          <p className="ph__lede">{page.body}</p>

          {process.env.PC_FIXTURES === "1" ? (
            <div className="note pv-page__note">
              <Compass width={20} height={20} strokeWidth={1.9} aria-hidden="true" />
              <div>
                <ReviewerNote segments={segments} />
              </div>
            </div>
          ) : null}

          <div className="ph__ctas">
            {links.map((link, index) => (
              <Link key={link.href} href={link.href} className={index === 0 ? "btn btn--primary" : "btn btn--outline"}>
                <span>{link.label}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
