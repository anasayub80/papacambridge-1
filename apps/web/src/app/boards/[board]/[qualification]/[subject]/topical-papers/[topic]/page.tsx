import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { TopicPager } from "@/components/library/topic-list";
import { TopicQuestions } from "@/components/library/topic-questions";
import { getPastPapers } from "@/data/past-papers";
import { getTopic, getTopicalQuestions, hasRevisionNotes, hasTopicalPapers, neighbourTopics } from "@/data/topics";
import { routes } from "@/lib/routes";
import { resolveSubject, subjectCrumbs, subjectEyebrow, subjectLabel } from "@/lib/subject-page";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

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
  if (!found) return {};
  return {
    title: `${found.topic.name} · ${subjectLabel(found.subject)} topical papers`,
    description: `Sample past-paper questions on ${found.topic.name} for ${found.board.code} ${found.qualification.name} ${subjectLabel(found.subject)}.`,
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
        {hasRevisionNotes(subject) ? (
          <p className="ph__meta">
            <Link href={routes.note(board.slug, qualification.slug, subject.slug, topic.slug)} className="link-arrow">
              Revision notes for this topic
            </Link>
          </p>
        ) : null}
      </PageIntro>

      <TopicQuestions
        board={board.slug}
        qualificationSlug={qualification.slug}
        subjectSlug={subject.slug}
        topicSlug={topic.slug}
      />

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
