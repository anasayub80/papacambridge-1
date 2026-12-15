import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { getFacets, getPastPapers } from "@/data/past-papers";
import { notedTopicSlugs } from "@/data/topic-notes";
import { getTopics, hasSyllabusPage, hasTopicalPapers } from "@/data/topics";
import { routes } from "@/lib/routes";
import { resolveSubject, subjectCrumbs, subjectEyebrow, subjectLabel } from "@/lib/subject-page";
import { ArrowLeft, ChevronDown, ChevronRight, FileText, ScrollText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NOT_FOUND_METADATA } from "@/lib/not-found-metadata";

type Props = PageProps<"/boards/[board]/[qualification]/[subject]/syllabus">;

function resolve(b: string, q: string, s: string) {
  const found = resolveSubject(b, q, s);
  return found && hasSyllabusPage(found.subject) ? found : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { board, qualification, subject } = await params;
  const found = resolve(board, qualification, subject);
  if (!found) return NOT_FOUND_METADATA;
  const term = found.terms.syllabusTerm.toLowerCase();
  return {
    title: `${subjectLabel(found.subject)} ${term} · ${found.board.code} ${found.qualification.name}`,
    description: `Sample ${term} outline for ${found.board.code} ${found.qualification.name} ${subjectLabel(found.subject)}: topics and assessed components.`,
  };
}

/**
 * The subject's syllabus (in the board's term): topic outline, the components its sample papers
 * use, and an honest note about the document itself, which this prototype does not hold.
 */
export default async function SyllabusPage({ params }: Props) {
  const { board: b, qualification: q, subject: s } = await params;
  const found = resolve(b, q, s);
  if (!found) notFound();

  const { board, qualification, subject, terms } = found;
  const term = terms.syllabusTerm;
  const topics = getTopics(subject);
  const collection = getPastPapers(subject);
  const facets = collection ? getFacets(collection) : null;
  const components = collection
    ? [...new Set(collection.papers.map((paper) => paper.paper))].sort((a, c) =>
        a.localeCompare(c, undefined, { numeric: true }),
      )
    : [];
  // Only a topic with a written note (Phase 1B.4) links to one: there is no standalone notes section.
  const noted = notedTopicSlugs(subject);
  const topical = hasTopicalPapers(subject);

  const facts = [
    subject.code && terms.codeTerm ? { label: terms.codeTerm, value: subject.code } : null,
    subject.aliasCodes?.length ? { label: "Also listed as", value: subject.aliasCodes.join(", ") } : null,
    subject.tiers ? { label: terms.tierTerm, value: subject.tiers } : null,
    { label: "Topics", value: `${topics.length} (sample)` },
  ].filter((fact): fact is { label: string; value: string } => fact !== null);

  return (
    <PageContainer>
      <PageIntro
        crumbs={subjectCrumbs(found, [{ label: term }])}
        eyebrow={subjectEyebrow(found)}
        title={`${subject.name} ${term.toLowerCase()}`}
        description={`What the ${term.toLowerCase()} covers, topic by topic, and how it is assessed.`}
      >
        <dl className="facts pg__facts">
          {facts.map((fact) => (
            <div key={fact.label}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      </PageIntro>

      <section className="pg__block" aria-labelledby="outline-heading">
        <h2 id="outline-heading" className="pg-h2">
          Topics
        </h2>
        <ol className="olist">
          {topics.map((topic, index) => (
            <li key={topic.slug}>
              <details className="olist__item">
                <summary className="olist__sum">
                  <span className="tlist__num pc-tabular" aria-hidden="true">
                    {index + 1}
                  </span>
                  <span className="olist__name">{topic.name}</span>
                  <span className="olist__count">{topic.subtopics.length} subtopics</span>
                  <ChevronDown className="olist__chev" width={20} height={20} strokeWidth={2} aria-hidden="true" />
                </summary>
                <div className="olist__body">
                  <ul className="olist__subs">
                    {topic.subtopics.map((name) => (
                      <li key={name}>{name}</li>
                    ))}
                  </ul>
                  {noted.includes(topic.slug) || topical ? (
                    <p className="olist__links">
                      {noted.includes(topic.slug) ? (
                        <Link
                          className="link-arrow"
                          href={routes.note(board.slug, qualification.slug, subject.slug, topic.slug)}
                        >
                          Notes<span className="sr-only"> for {topic.name}</span>
                        </Link>
                      ) : null}
                      {topical ? (
                        <Link
                          className="link-arrow"
                          href={routes.topic(board.slug, qualification.slug, subject.slug, topic.slug)}
                        >
                          Questions<span className="sr-only"> on {topic.name}</span>
                        </Link>
                      ) : null}
                    </p>
                  ) : null}
                </div>
              </details>
            </li>
          ))}
        </ol>
      </section>

      {collection && components.length > 0 ? (
        <section className="pg__block" aria-labelledby="assessment-heading">
          <h2 id="assessment-heading" className="pg-h2">
            How it is assessed
          </h2>
          <p className="pg-sub">
            The {collection.componentTerm.toLowerCase()}s in the sample papers. Durations, marks and weightings are
            not in the sample data.
          </p>
          <ul className="rows pg__rows">
            {components.map((component) => {
              const tiers = [
                ...new Set(collection.papers.filter((p) => p.paper === component).flatMap((p) => (p.tier ? [p.tier] : []))),
              ];
              return (
                <li key={component}>
                  <Link
                    className="row-link"
                    href={routes.pastPapers(
                      board.slug,
                      qualification.slug,
                      subject.slug,
                      facets && facets.papers.length > 0 ? { paper: component } : {},
                    )}
                  >
                    <FileText className="row-link__ic" width={20} height={20} strokeWidth={1.9} aria-hidden="true" />
                    <span className="row-link__txt">
                      <span className="row-link__title">
                        {collection.componentTerm} {component}
                      </span>
                      <span className="row-link__sub">
                        {[tiers.join(" · "), "Sample past papers"].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    <ChevronRight className="runs__go" width={20} height={20} strokeWidth={2} aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <section className="pg__block" aria-labelledby="document-heading">
        <h2 id="document-heading" className="pg-h2">
          The {term.toLowerCase()} document
        </h2>
        <div className="state">
          <ScrollText width={28} height={28} strokeWidth={1.7} aria-hidden="true" />
          <p className="state__title">Not in this prototype</p>
          <p>
            Whether PapaCambridge shows {board.code}&rsquo;s {term.toLowerCase()} itself or links to {board.code} is not
            decided yet.
          </p>
        </div>
      </section>

      <Link href={routes.subject(board.slug, qualification.slug, subject.slug)} className="pg__back">
        <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
        <span>{subjectLabel(subject)} resources</span>
      </Link>

      <PrototypeNote>
        Prototype: the topics are sample data, not the board&rsquo;s {term.toLowerCase()}. Components come from the
        synthetic sample papers.
      </PrototypeNote>
    </PageContainer>
  );
}
