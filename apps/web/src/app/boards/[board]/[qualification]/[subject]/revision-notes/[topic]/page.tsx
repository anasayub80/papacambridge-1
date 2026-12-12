import { planTag } from "@/data/learner-access";
import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { NoteArticle, NoteProvenance, noteMinutes, sectionAnchor, SUMMARY_ID } from "@/components/learning/notes/note-article";
import { TopicPager } from "@/components/library/topic-list";
import { slugify } from "@/data/curriculum";
import { subjectKey } from "@/data/learner";
import { deckFor, noteFor } from "@/data/learning/registry";
import { hasMcqContent } from "@/data/mcq/registry";
import { hasPastPapers } from "@/data/past-papers";
import { syllabusFor } from "@/data/syllabus";
import { getTopic, getTopics, hasRevisionNotes, hasTopicalPapers, neighbourTopics } from "@/data/topics";
import { findTopic } from "@/data/topic-resources";
import { routes } from "@/lib/routes";
import { resolveSubject, subjectCrumbs, subjectEyebrow, subjectLabel } from "@/lib/subject-page";
import { ArrowLeft, ChevronRight, FileText, Layers, ListChecks, ListTree, PenLine } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import "../../../../../../content.css";

type Props = PageProps<"/boards/[board]/[qualification]/[subject]/revision-notes/[topic]">;

function resolve(b: string, q: string, s: string, t: string) {
  const found = resolveSubject(b, q, s);
  if (!found || !hasRevisionNotes(found.subject)) return null;
  const topic = getTopic(found.subject, t);
  if (!topic) return null;
  // The written sample note (Phase 1B.4), found by the shared syllabus topic id.
  const key = subjectKey(found.board.slug, found.qualification.slug, found.subject.slug);
  const topicId = findTopic(syllabusFor(found.subject, key), topic.slug)?.id ?? null;
  const note = topicId ? noteFor(key, topicId) : null;
  return { ...found, topic, key, topicId, note };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { board, qualification, subject, topic } = await params;
  const found = resolve(board, qualification, subject, topic);
  if (!found) return {};
  return {
    title: `${found.topic.name} notes · ${subjectLabel(found.subject)} ${found.board.code} ${found.qualification.name}`,
    description: found.note
      ? `Sample revision note for ${found.topic.name}, ${found.board.code} ${found.qualification.name} ${subjectLabel(found.subject)}: original synthetic content for the prototype.`
      : `Revision notes layout for ${found.topic.name}, ${found.board.code} ${found.qualification.name} ${subjectLabel(found.subject)}.`,
  };
}

/**
 * A note's reading layout: sections per subtopic with an "On this page" list. Where the prototype
 * has a written sample note (Phase 1B.4: two Physics 0625 and two Biology 0610 topics) it renders
 * through the shared note article, labelled as original synthetic content; every other topic
 * still says its sections are not written, instead of showing invented content.
 */
export default async function RevisionNotePage({ params }: Props) {
  const { board: b, qualification: q, subject: s, topic: t } = await params;
  const found = resolve(b, q, s, t);
  if (!found) notFound();

  const { board, qualification, subject, topic, note, topicId, key } = found;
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

  if (note && topicId) {
    const learnHref = routes.learnTopic(board.slug, qualification.slug, subject.slug, topic.slug);
    const deck = deckFor(key, topicId);
    const study = [
      {
        label: "Topical questions with mark schemes",
        sub: `${planTag("topic-questions")} · answer, then mark yourself against the scheme`,
        href: routes.learnTopic(board.slug, qualification.slug, subject.slug, topic.slug, { view: "questions" }),
        Icon: ListChecks,
      },
      deck
        ? {
            label: `${deck.cards.length} flashcards`,
            sub: "Free · key terms, formulas and diagrams",
            href: routes.learnFlashcards(board.slug, qualification.slug, subject.slug, topic.slug),
            Icon: Layers,
          }
        : null,
      hasMcqContent(key)
        ? {
            label: "Multiple-choice practice",
            sub: "Free · marked as you go",
            href: routes.mcqPractice(board.slug, qualification.slug, subject.slug, { set: "topic", topic: topicId }),
            Icon: ListTree,
          }
        : null,
    ].filter((item) => item !== null);
    const cards = [...study, ...practice];
    return (
      <PageContainer>
        <PageIntro
          crumbs={subjectCrumbs(found, [{ label: "Revision notes", href: notesHref }, { label: topic.name }])}
          eyebrow={`${subjectEyebrow(found)} · Topic ${number}`}
          title={note.title}
        >
          <p className="ph__meta">
            <span className="tag tag--amber">Sample note</span>
            <span className="sample-note">
              About {noteMinutes(note.sections)} min · {note.sections.length} sections ·{" "}
              <Link href={learnHref}>Track your reading in My learning</Link>
            </span>
          </p>
        </PageIntro>

        <div className="ndoc">
          <nav className="ndoc__toc" aria-labelledby="toc-heading">
            <p id="toc-heading" className="ndoc__toc-h">
              On this page
            </p>
            <ol>
              {note.sections.map((section) => (
                <li key={section.id}>
                  <a href={`#${sectionAnchor("n-", section.id)}`}>{section.title}</a>
                </li>
              ))}
              <li>
                <a href={`#${sectionAnchor("n-", SUMMARY_ID)}`}>Key points</a>
              </li>
              <li>
                <a href="#practice-heading">Practise this topic</a>
              </li>
            </ol>
          </nav>

          <article className="ndoc__body" aria-label={`${topic.name} notes`}>
            <NoteProvenance />
            <NoteArticle note={note} number={number} />
            <section className="ndoc__sec" aria-labelledby="practice-heading">
              <h2 id="practice-heading" className="ndoc__h">
                Practise this topic
              </h2>
              <ul className="cards cards--2">
                {cards.map(({ label, sub, href, Icon }) => (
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
          Prototype: a sample note written for this preview. The topic list is sample data, not the board&rsquo;s, and
          the note has no author, reviewer or publication date because none exists yet.
        </PrototypeNote>
      </PageContainer>
    );
  }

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
