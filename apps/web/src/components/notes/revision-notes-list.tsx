import type { SuppliedNoteSubjectGroup, SuppliedNoteTopicSummary } from "@/lib/revision-notes/model";
import { BookOpen, ChevronRight, Sparkles } from "lucide-react";
import Link from "next/link";

/*
 * Server-safe listing components for supplied Revision Notes & Cheat Sheets.
 * Used on `/products?type=notes-and-books` and on Revision Notes product pages (`/products/[slug]`).
 */

function topicMetaLine(topic: SuppliedNoteTopicSummary): string {
  const parts = [
    topic.papers.length ? topic.papers.join(" & ") : null,
    `${topic.sectionCount} ${topic.sectionCount === 1 ? "section" : "sections"}`,
    topic.figureCount > 0 ? `${topic.figureCount} ${topic.figureCount === 1 ? "diagram" : "diagrams"}` : null,
    topic.hasCheatSheet ? "Cheat sheet included" : null,
  ].filter(Boolean);
  return parts.join(" · ");
}

/** Shown on a Revision Notes product page (`/products/caie-as-a-level-economics-9708-notes-and-books`). */
export function ProductRevisionNotesSection({
  group,
}: {
  group: SuppliedNoteSubjectGroup;
}) {
  if (group.topics.length === 0) return null;
  const byStage = new Map<string, SuppliedNoteTopicSummary[]>();
  for (const topic of group.topics) {
    const arr = byStage.get(topic.stage) ?? [];
    arr.push(topic);
    byStage.set(topic.stage, arr);
  }

  return (
    <section className="pg__block sp-pdp" aria-labelledby="rn-pdp-heading">
      <div className="sp-pdp__head">
        <div>
          <h2 id="rn-pdp-heading" className="pg-h2">
            Available revision notes &amp; cheat sheets
          </h2>
          <p className="sp-pdp__lede">
            {group.topics.length} {group.subjectName} {group.syllabusCode} topics ready to read online with diagrams,
            worked examples, quick checks, and matching cheat sheets.
          </p>
        </div>
      </div>

      {[...byStage.entries()].map(([stage, topics]) => (
        <div key={stage} className="rn-stage">
          <h3 className="rn-stage__title">{stage}</h3>
          <ul className="rows">
            {topics.map((topic) => (
              <li key={topic.id} className="sp-row">
                <div className="sp-row__main">
                  <BookOpen className="row-link__ic" width={20} height={20} strokeWidth={2} aria-hidden="true" />
                  <div className="row-link__txt">
                    <p className="row-link__title">
                      Topic {topic.topicNumber}: {topic.title}
                    </p>
                    <p className="row-link__sub">{topicMetaLine(topic)}</p>
                  </div>
                </div>
                <div className="sp-row__acts">
                  <Link href={topic.href} className="btn btn--primary btn--sm">
                    <BookOpen width={15} height={15} strokeWidth={2} aria-hidden="true" />
                    <span>Read notes</span>
                  </Link>
                  {topic.cheatSheetHref ? (
                    <Link href={topic.cheatSheetHref} className="btn btn--outline btn--sm">
                      <Sparkles width={15} height={15} strokeWidth={2} aria-hidden="true" />
                      <span>Cheat sheet</span>
                    </Link>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

/** Shown on `/products?type=notes-and-books` so reviewers and learners can jump straight into available notes. */
export function CatalogRevisionNotesSection({
  subjects,
}: {
  subjects: readonly SuppliedNoteSubjectGroup[];
}) {
  if (subjects.length === 0) return null;
  const totalTopics = subjects.reduce((sum, s) => sum + s.topics.length, 0);

  return (
    <section className="sp-cat" aria-labelledby="rn-cat-heading">
      <div className="sp-cat__head">
        <div>
          <h2 id="rn-cat-heading" className="sp-cat__title">
            Available Revision Notes &amp; Cheat Sheets
          </h2>
          <p className="sp-cat__lede">
            {totalTopics} {totalTopics === 1 ? "topic" : "topics"} across {subjects.length}{" "}
            {subjects.length === 1 ? "subject" : "subjects"} ready to read online.
          </p>
        </div>
      </div>
      <ul className="sp-cat__grid">
        {subjects.map((group) => (
          <li key={`${group.boardSlug}-${group.qualificationSlug}-${group.subjectSlug}`} className="sp-cat__card">
            <div className="sp-cat__top">
              <p className="sp-cat__eyebrow">
                {group.boardCode} {group.qualificationName} · {group.syllabusCode}
              </p>
              <h3 className="sp-cat__name">
                <Link href={group.productHref}>{group.subjectName}</Link>
              </h3>
              <p className="sp-cat__meta">
                {group.topics.length} topics · Full Notes + Cheat Sheets
              </p>
            </div>
            <ul className="sp-cat__papers" aria-label={`${group.subjectName} note topics`}>
              {group.topics.map((topic) => (
                <li key={topic.id}>
                  <Link href={topic.href} className="pill-link sp-cat__pill">
                    <span>Topic {topic.topicNumber}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link href={group.productHref} className="link-arrow sp-cat__all">
              <span>Browse all {group.topics.length} topics</span>
              <ChevronRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
