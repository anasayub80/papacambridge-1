import { packFactsFor } from "@/lib/content/packs";
import { Info } from "lucide-react";
import Link from "next/link";
import "@/app/review/review.css";

/**
 * The papers in a paper pack product, in local review mode only (real-content integration,
 * Batch G): each paper's pages, questions and marks, taken from the imported files. Renders nothing
 * in a normal or public build. Counts only; the papers themselves open in the review pages.
 */
export function PackFacts({ productSlug }: { productSlug: string }) {
  const facts = packFactsFor(productSlug);
  if (!facts) return null;
  return (
    <section className="pg__block rv-entry" aria-labelledby="pack-facts-heading">
      <h2 id="pack-facts-heading" className="pg-h2 rv-h2">
        Papers in this product
        <span className="tag tag--amber">
          <span className="sr-only">, </span>Review copy
        </span>
      </h2>
      <ul className="rows">
        {facts.papers.map((paper) => (
          <li key={paper.id}>
            <Link href={`${facts.reviewHref}/${paper.id}`} className="row-link">
              <span className="row-link__txt">
                <span className="row-link__title">{paper.label}</span>
                <span className="row-link__sub">
                  {[
                    `${paper.pages} pages`,
                    ...paper.sections.map((s) => `${s.title}: ${s.questions} questions, ${s.marks} marks`),
                    paper.markSchemes ? "mark schemes included" : "mark schemes incomplete",
                  ].join(" · ")}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="note rv-notice">
        <Info width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
        <span>
        Counted from the owner&rsquo;s files in local review mode only. Not reviewed by a teacher yet
        {facts.rightsToConfirm ? ", and the papers may contain exam-board material whose rights are not confirmed" : ""}. A
        normal or public build does not show this section.
        </span>
      </p>
    </section>
  );
}
