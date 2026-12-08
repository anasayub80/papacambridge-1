import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { TopicPager } from "@/components/library/topic-list";
import { slugify } from "@/data/curriculum";
import { hasPastPapers } from "@/data/past-papers";
import { getTopic, getTopics, hasRevisionNotes, hasTopicalPapers, neighbourTopics } from "@/data/topics";
import { routes } from "@/lib/routes";
import { resolveSubject, subjectCrumbs, subjectEyebrow, subjectLabel } from "@/lib/subject-page";
import { ArrowLeft, ChevronRight, FileText, ListTree, PenLine } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

type Props = PageProps<"/boards/[board]/[qualification]/[subject]/revision-notes/[topic]">;

function resolve(b: string, q: string, s: string, t: string) {
  const found = resolveSubject(b, q, s);
  if (!found || !hasRevisionNotes(found.subject)) return null;
  const topic = getTopic(found.subject, t);
  return topic ? { ...found, topic } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { board, qualification, subject, topic } = await params;
  const found = resolve(board, qualification, subject, topic);
  if (!found) return {};
  return {
    title: `${found.topic.name} notes · ${subjectLabel(found.subject)} ${found.board.code} ${found.qualification.name}`,
    description: `Revision notes layout for ${found.topic.name}, ${found.board.code} ${found.qualification.name} ${subjectLabel(found.subject)}.`,
  };
}

/**
 * A note's reading layout: sections per subtopic with an "On this page" list. No note text is
 * written yet, so each section says so instead of showing invented content.
 */
export default async function RevisionNotePage({ params }: Props) {
  const { board: b, qualification: q, subject: s, topic: t } = await params;
  const found = resolve(b, q, s, t);
  if (!found) notFound();

  const { board, qualification, subject, topic } = found;
  const notesHref = routes.notes(board.slug, qualification.slug, subject.slug);
  const number = getTopics(subject).findIndex((item) => item.slug === topic.slug) + 1;
  const { previous, next } = neighbourTopics(subject, topic.slug);
  const sections = topic.subtopics.map((name) => ({ name, id: `section-${slugify(name)}` }));

  const practice = [
    hasTopicalPapers(subject)
      ? {
          label: `${topic.name} questions`,
          sub: "Past-paper questions on this topic",
          href: routes.topic(board.slug, qualification.slug, subject.slug, topic.slug),
          Icon: ListTree,
        }
      : null,
    hasPastPapers(subject)
      ? {
          label: "Yearly past papers",
          sub: "Full papers by year and series",
          href: routes.pastPapers(board.slug, qualification.slug, subject.slug),
          Icon: FileText,
        }
      : null,
  ].filter((item) => item !== null);

  return (
    <PageContainer>
      <PageIntro
        crumbs={subjectCrumbs(found, [{ label: "Revision notes", href: notesHref }, { label: topic.name }])}
        eyebrow={`${subjectEyebrow(found)} · Topic ${number}`}
        title={topic.name}
      >
        <p className="ph__meta">
          <span className="tag tag--amber">Sample layout</span>
          <span className="sample-note">The note for this topic is not written yet.</span>
        </p>
      </PageIntro>

      <div className="ndoc">
        <nav className="ndoc__toc" aria-labelledby="toc-heading">
          <p id="toc-heading" className="ndoc__toc-h">
            On this page
          </p>
          <ol>
            {sections.map((section) => (
              <li key={section.id}>
                <a href={`#${section.id}`}>{section.name}</a>
              </li>
            ))}
          </ol>
        </nav>

        <article className="ndoc__body" aria-label={`${topic.name} notes`}>
          {sections.map((section, index) => (
            <section key={section.id} id={section.id} className="ndoc__sec" aria-labelledby={`${section.id}-h`}>
              <h2 id={`${section.id}-h`} className="ndoc__h">
                <span className="ndoc__n pc-tabular" aria-hidden="true">
                  {number}.{index + 1}
                </span>
                {section.name}
              </h2>
              <p className="ndoc__todo">
                <PenLine width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
                <span>Not written yet. This section&rsquo;s note will appear here.</span>
              </p>
            </section>
          ))}

          {practice.length > 0 ? (
            <section className="ndoc__sec" aria-labelledby="practice-heading">
              <h2 id="practice-heading" className="ndoc__h">
                Practise this topic
              </h2>
              <ul className="cards cards--2">
                {practice.map(({ label, sub, href, Icon }) => (
                  <li key={href}>
                    <Link href={href} className="card-link card-link--compact">
                      <Icon className="card-link__ic" width={24} height={24} strokeWidth={1.7} aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="card-link__title block">{label}</span>
                        <span className="card-link__sub">{sub}</span>
                      </span>
                      <ChevronRight className="card-link__go shrink-0" width={20} height={20} strokeWidth={2} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </article>
      </div>

      <TopicPager
        previous={previous}
        next={next}
        href={(other) => routes.note(board.slug, qualification.slug, subject.slug, other.slug)}
      />

      <Link href={notesHref} className="pg__back">
        <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
        <span>All {subjectLabel(subject)} notes</span>
      </Link>

      <PrototypeNote>
        Prototype: the topic and its sections are sample data, not the board&rsquo;s topic list. No revision note
        content has been written or reviewed.
      </PrototypeNote>
    </PageContainer>
  );
}
