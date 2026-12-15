import { FreeAccessGate } from "@/components/access/free-access";
import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { freeAccessOffer } from "@/data/free-access-offers";
import { TopicPager } from "@/components/library/topic-list";
import { TopicQuestions } from "@/components/library/topic-questions";
import { getPastPapers } from "@/data/past-papers";
import { topicNote } from "@/data/topic-notes";
import { getTopic, getTopicalQuestions, hasTopicalPapers, neighbourTopics } from "@/data/topics";
import { routes } from "@/lib/routes";
import { freeSubjectOf, resolveSubject, resourceDescription, subjectCrumbs, subjectEyebrow, subjectLabel } from "@/lib/subject-page";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NOT_FOUND_METADATA } from "@/lib/not-found-metadata";

type Props = PageProps<"/boards/[board]/[qualification]/[subject]/topical-papers/[topic]">;

function resolve(b: string, q: string, s: string, t: string) {
  const found = resolveSubject(b, q, s);
  if (!found || !hasTopicalPapers(found.subject)) return null;
  const collection = getPastPapers(found.subject);
  const topic = getTopic(found.subject, t);
  return collection && topic ? { ...found, collection, topic } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { board, qualification, subject, topic } = await params;
  const found = resolve(board, qualification, subject, topic);
  if (!found) return NOT_FOUND_METADATA;
  return {
    title: `${found.topic.name} · ${subjectLabel(found.subject)} topical papers`,
    description: resourceDescription(`Past-paper questions on ${found.topic.name}, with their question papers and mark schemes,`, found, "Sample questions in this prototype."),
    alternates: { canonical: routes.topic(found.board.slug, found.qualification.slug, found.subject.slug, found.topic.slug) },
  };
}

/** Rendered per request, so a shared or refreshed filtered URL arrives filtered. */
export default async function TopicPage({ params, searchParams }: Props) {
  const { board: b, qualification: q, subject: s, topic: t } = await params;
  await searchParams;
  const found = resolve(b, q, s, t);
  if (!found) notFound();

  const { board, qualification, subject, collection, topic } = found;
  const questions = getTopicalQuestions(collection).filter((question) => question.topic === topic.slug);
  const years = questions.map((question) => question.paper.year);
  const topicalHref = routes.topical(board.slug, qualification.slug, subject.slug);
  const { previous, next } = neighbourTopics(subject, topic.slug);

  return (
    <PageContainer>
      <PageIntro
        crumbs={subjectCrumbs(found, [{ label: "Topical papers", href: topicalHref }, { label: topic.name }])}
        eyebrow={subjectEyebrow(found)}
        title={topic.name}
        description={`${questions.length} sample questions from ${Math.min(...years)}–${Math.max(...years)} papers. Open the question paper or its ${collection.rules.docs.ms.label.toLowerCase()} in the reader.`}
      >
        {topicNote(subject, topic.slug) ? (
          <p className="ph__meta">
            <Link href={routes.note(board.slug, qualification.slug, subject.slug, topic.slug)} className="link-arrow">
              Revision notes for this topic
            </Link>
          </p>
        ) : null}
      </PageIntro>

      {/* The topic's questions are the free part a limit may cover (owner brief, 14 Dec 2026): the page,
          its title and its links stay the same for everyone; past the limit the list is replaced. */}
      <FreeAccessGate
        meter="topical-papers"
        subject={freeSubjectOf(found)}
        item={topic.slug}
        offer={freeAccessOffer(board.slug, qualification.slug, subject.slug, "topical-papers")}
      >
        <TopicQuestions
          board={board.slug}
          qualificationSlug={qualification.slug}
          subjectSlug={subject.slug}
          topicSlug={topic.slug}
        />
      </FreeAccessGate>

      <TopicPager
        previous={previous}
        next={next}
        href={(other) => routes.topic(board.slug, qualification.slug, subject.slug, other.slug)}
      />

      <Link href={topicalHref} className="pg__back">
        <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
        <span>All {subjectLabel(subject)} topics</span>
      </Link>

      <PrototypeNote>
        Prototype: this topic, its subtopics and the question numbers are sample data. The papers open the same
        synthetic sample PDFs as the past-paper listing.
      </PrototypeNote>
    </PageContainer>
  );
}
