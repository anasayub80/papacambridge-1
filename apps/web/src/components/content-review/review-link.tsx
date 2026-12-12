import { contentReviewEnabled } from "@/lib/content/review";
import { subjectContent } from "@/lib/content/store";
import { routes } from "@/lib/routes";
import type { BoardSlug } from "@/data/boards";
import { ChevronRight, FileSearch } from "lucide-react";
import Link from "next/link";
import "@/app/review/review.css";

/**
 * In local review mode only, a link from a subject page to the content imported for it. Renders
 * nothing in every normal and public build (review mode is always off there), so no imported title
 * or count reaches a public page.
 */
export function ContentReviewLink({ board, qualification, subject }: { board: BoardSlug; qualification: string; subject: string }) {
  if (!contentReviewEnabled()) return null;
  const content = subjectContent(board, qualification, subject);
  if (!content) return null;
  const papers = content.packs.reduce((sum, pack) => sum + pack.papers.length, 0);
  const counts = [
    papers ? `${papers} papers` : null,
    content.notes.length ? `${content.notes.length} ${content.notes.length === 1 ? "note" : "notes"}` : null,
    content.solved.length ? `${content.solved.length} solved ${content.solved.length === 1 ? "set" : "sets"}` : null,
  ].filter(Boolean);
  return (
    <section className="pg__block rv-entry" aria-labelledby="content-review-heading">
      <h2 id="content-review-heading" className="pg-h2">
        Content review
      </h2>
      <ul className="rows">
      <li>
        <Link href={routes.contentReview(board, qualification, subject)} className="row-link">
          <FileSearch className="row-link__ic" width={20} height={20} strokeWidth={2} aria-hidden="true" />
          <span className="row-link__txt">
            <span className="row-link__title">
              Imported content to review
              <span className="tag tag--amber">
                  <span className="sr-only">, </span>Local review mode
                </span>
            </span>
            <span className="row-link__sub">{counts.join(" · ")}. Shown on this computer only, never in a public build.</span>
          </span>
          <ChevronRight className="runs__go" width={20} height={20} strokeWidth={2} aria-hidden="true" />
        </Link>
      </li>
      </ul>
    </section>
  );
}
