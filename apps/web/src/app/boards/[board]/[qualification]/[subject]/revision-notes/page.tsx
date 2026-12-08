import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { TopicList } from "@/components/library/topic-list";
import { getTopics, hasRevisionNotes } from "@/data/topics";
import { routes } from "@/lib/routes";
import { resolveSubject, subjectCrumbs, subjectEyebrow, subjectLabel } from "@/lib/subject-page";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

type Props = PageProps<"/boards/[board]/[qualification]/[subject]/revision-notes">;

function resolve(b: string, q: string, s: string) {
  const found = resolveSubject(b, q, s);
  return found && hasRevisionNotes(found.subject) ? found : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { board, qualification, subject } = await params;
  const found = resolve(board, qualification, subject);
  if (!found) return {};
  return {
    title: `${subjectLabel(found.subject)} revision notes · ${found.board.code} ${found.qualification.name}`,
    description: `Revision notes layout for ${found.board.code} ${found.qualification.name} ${subjectLabel(found.subject)}, topic by topic.`,
  };
}

export default async function RevisionNotesPage({ params }: Props) {
  const { board: b, qualification: q, subject: s } = await params;
  const found = resolve(b, q, s);
  if (!found) notFound();

  const { board, qualification, subject, terms } = found;
  const topics = getTopics(subject);

  return (
    <PageContainer>
      <PageIntro
        crumbs={subjectCrumbs(found, [{ label: "Revision notes" }])}
        eyebrow={subjectEyebrow(found)}
        title={`${subject.name} revision notes`}
        description={`Notes that follow the ${terms.syllabusTerm.toLowerCase()} topic by topic. This prototype shows how they are organised; the notes themselves are not written yet.`}
      />

      <section className="pg__block" aria-labelledby="topics-heading">
        <h2 id="topics-heading" className="pg-h2">
          Topics <small>{topics.length}</small>
        </h2>
        <TopicList
          topics={topics}
          label={`${subject.name} revision notes by topic`}
          href={(topic) => routes.note(board.slug, qualification.slug, subject.slug, topic.slug)}
          detail={(topic) => `${topic.subtopics.length} sections · Not written yet`}
        />
      </section>

      <Link href={routes.subject(board.slug, qualification.slug, subject.slug)} className="pg__back">
        <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
        <span>{subjectLabel(subject)} resources</span>
      </Link>

      <PrototypeNote>
        Prototype: these topics are sample data, not the board&rsquo;s topic list. Who writes the notes, how they are
        reviewed and whether they are free is not decided.
      </PrototypeNote>
    </PageContainer>
  );
}
