import { FreeUseNote } from "@/components/access/free-access";
import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { RelatedResources } from "@/components/discovery/related-resources";
import { freeAccessOffer } from "@/data/free-access-offers";
import { TopicList } from "@/components/library/topic-list";
import { getPastPapers } from "@/data/past-papers";
import { countQuestionsByTopic, getTopics, hasTopicalPapers } from "@/data/topics";
import { routes } from "@/lib/routes";
import { freeSubjectOf, resolveSubject, resourceDescription, subjectCrumbs, subjectEyebrow, subjectLabel } from "@/lib/subject-page";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NOT_FOUND_METADATA } from "@/lib/not-found-metadata";

type Props = PageProps<"/boards/[board]/[qualification]/[subject]/topical-papers">;

function resolve(b: string, q: string, s: string) {
  const found = resolveSubject(b, q, s);
  if (!found || !hasTopicalPapers(found.subject)) return null;
  const collection = getPastPapers(found.subject);
  return collection ? { ...found, collection } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { board, qualification, subject } = await params;
  const found = resolve(board, qualification, subject);
  if (!found) return NOT_FOUND_METADATA;
  return {
    title: `${subjectLabel(found.subject)} topical papers · ${found.board.code} ${found.qualification.name}`,
    description: resourceDescription("Past-paper questions grouped by topic", found, `${getTopics(found.subject).length} topics. Sample questions in this prototype.`),
    alternates: { canonical: routes.topical(found.board.slug, found.qualification.slug, found.subject.slug) },
  };
}

export default async function TopicalPapersPage({ params }: Props) {
  const { board: b, qualification: q, subject: s } = await params;
  const found = resolve(b, q, s);
  if (!found) notFound();

  const { board, qualification, subject, collection } = found;
  const topics = getTopics(subject);
  const counts = countQuestionsByTopic(collection);

  return (
    <PageContainer>
      <PageIntro
        crumbs={subjectCrumbs(found, [{ label: "Topical papers" }])}
        eyebrow={subjectEyebrow(found)}
        title={`${subject.name} topical papers`}
        description="Past-paper questions grouped by topic. Pick a topic to see its questions, then open the question paper or mark scheme."
      />

      <section className="pg__block" aria-labelledby="topics-heading">
        <h2 id="topics-heading" className="pg-h2">
          Topics <small>{topics.length}</small>
        </h2>
        <FreeUseNote meter="topical-papers" subject={freeSubjectOf(found)} offer={freeAccessOffer(board.slug, qualification.slug, subject.slug, "topical-papers")} />
        <TopicList
          topics={topics}
          label={`${subject.name} topics`}
          href={(topic) => routes.topic(board.slug, qualification.slug, subject.slug, topic.slug)}
          detail={(topic) => {
            const n = counts.get(topic.slug) ?? 0;
            return `${topic.subtopics.length} subtopics · ${n} sample ${n === 1 ? "question" : "questions"}`;
          }}
        />
      </section>

      <RelatedResources found={found} current="topical-papers" />

      <Link href={routes.subject(board.slug, qualification.slug, subject.slug)} className="pg__back">
        <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
        <span>{subjectLabel(subject)} resources</span>
      </Link>

      <PrototypeNote>
        Prototype: the topics and the questions placed in them are sample data. They are not the board&rsquo;s topic
        list, and they do not describe what any paper contains.
      </PrototypeNote>
    </PageContainer>
  );
}
