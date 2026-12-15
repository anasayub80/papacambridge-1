import { FreeAccessGate } from "@/components/access/free-access";
import { PageIntro } from "@/components/discovery/page-intro";
import { PaperWorkspace } from "@/components/workspace/paper-workspace";
import { getBoardBySlug, isBoardSlug } from "@/data/boards";
import { getBoardTerms, getQualification, getSubject } from "@/data/curriculum";
import { freeAccessOffer } from "@/data/free-access-offers";
import {
  findPastPaperItem,
  getPastPapers,
  isDocKind,
  paperHeading,
  seriesLabel,
  type DocKind,
} from "@/data/past-papers";
import { subjectKey } from "@/data/learner";
import { syllabusFor } from "@/data/syllabus";
import { noteFor } from "@/data/learning/registry";
import { mcqPaperFor } from "@/data/mcq/catalog";
import { loadPaperContent } from "@/data/mcq/loaders";
import { videosForPaper } from "@/data/video/catalog";
import type { MappedQuestion } from "@/lib/assistant/samples/respond";
import { topicSlugOf } from "@/lib/video/links";
import { routes } from "@/lib/routes";
import { freeSubjectOf, resourceDescription, subjectCrumbs, subjectEyebrow, subjectLabel } from "@/lib/subject-page";
import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import "@/app/video.css";
import "@/app/assistant.css";
import "./workspace.css";
import { NOT_FOUND_METADATA } from "@/lib/not-found-metadata";

type Props = PageProps<"/boards/[board]/[qualification]/[subject]/past-papers/[item]">;

function resolve(boardParam: string, qualificationParam: string, subjectParam: string, itemParam: string) {
  if (!isBoardSlug(boardParam)) return null;
  const qualification = getQualification(boardParam, qualificationParam);
  const subject = getSubject(boardParam, qualificationParam, subjectParam);
  if (!qualification || !subject) return null;
  const collection = getPastPapers(subject);
  const item = collection ? findPastPaperItem(collection, itemParam) : null;
  if (!collection || !item) return null;
  return { board: getBoardBySlug(boardParam), qualification, subject, collection, item };
}

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const docParam = (value: string | string[] | undefined): DocKind | null => {
  const raw = first(value);
  return isDocKind(raw) ? raw : null;
};

/** The reader fills the screen: draw under notches, and shrink with the on-screen keyboard.
 *  Merged with the root layout's viewport (width, scale and theme colours come from there). */
export const viewport: Viewport = {
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { board, qualification, subject, item } = await params;
  const found = resolve(board, qualification, subject, item);
  if (!found) return NOT_FOUND_METADATA;
  const { collection } = found;
  const code = found.subject.code ? ` ${found.subject.code}` : "";
  const what =
    found.item.type === "paper"
      ? (found.item.paper.identifier ?? paperHeading(collection, found.item.paper))
      : collection.rules.docs[found.item.doc.kind].label;
  return {
    title: `${what} · ${found.subject.name}${code} ${seriesLabel(found.item.group)}`,
    description: resourceDescription(`${what}, ${seriesLabel(found.item.group)}, to read online with its mark scheme,`, found, "Sample document in this prototype."),
    alternates: { canonical: routes.paper(found.board.slug, found.qualification.slug, found.subject.slug, item) },
  };
}

export default async function PaperReaderPage({ params, searchParams }: Props) {
  const { board: b, qualification: q, subject: s, item: i } = await params;
  const query = await searchParams;
  const found = resolve(b, q, s, i);
  if (!found) notFound();
  // Solution videos for this paper (1B.6): metadata only; the player and media load on Play.
  const key = subjectKey(found.board.slug, found.qualification.slug, found.subject.slug);
  const videos = found.item.type === "paper" ? videosForPaper(key, i) : [];
  const syllabus = videos.length ? syllabusFor(found.subject, key) : null;
  const videoTopics: Record<string, { name: string; href: string }> = {};
  for (const video of videos) {
    const topic = video.topic ? syllabus?.topics.find((entry) => entry.id === video.topic!.topicId) : undefined;
    if (topic) videoTopics[topic.id] = { name: topic.name, href: routes.learnTopic(found.board.slug, found.qualification.slug, found.subject.slug, topicSlugOf(topic.id)) };
  }

  // The study assistant's question map (1B.7): prepared multiple-choice papers only, by topic tag.
  const mcq = found.item.type === "paper" ? mcqPaperFor(found.subject, i) : null;
  const mapped: MappedQuestion[] = [];
  if (mcq) {
    const content = await loadPaperContent(mcq.id);
    const topics = syllabusFor(found.subject, key).topics;
    const solveHref = routes.mcqPaper(found.board.slug, found.qualification.slug, found.subject.slug, mcq.paperSlug);
    for (const question of content.questions) {
      const topic = topics.find((entry) => entry.id === question.topic.topicId);
      const sub = topic?.subtopics.find((entry) => entry.id === question.topic.subtopicId);
      if (!topic) continue;
      const section = noteFor(key, topic.id)?.sections.find((entry) => entry.subtopicId === question.topic.subtopicId);
      const topicHref = routes.learnTopic(found.board.slug, found.qualification.slug, found.subject.slug, topicSlugOf(topic.id));
      mapped.push({
        number: question.number,
        topic: topic.name,
        subtopic: sub?.name ?? topic.name,
        noteHref: noteFor(key, topic.id) ? `${topicHref}${section ? `#n-${section.id}` : ""}` : null,
        solveHref,
        video: videos.some((video) => video.question?.number === question.number || video.chapters.some((chapter) => chapter.question?.number === question.number)),
      });
    }
  }

  const workspace = (
    <PaperWorkspace
      board={found.board.slug}
      qualificationSlug={found.qualification.slug}
      qualificationName={found.qualification.name}
      subjectSlug={found.subject.slug}
      itemSlug={i}
      initialDoc={docParam(query.doc)}
      initialView={first(query.view) === "split" ? "split" : "single"}
      initialSide={docParam(query.side)}
      videos={videos}
      initialWatch={first(query.watch) ?? null}
      videoTopics={videoTopics}
      mappedQuestions={mapped}
    />
  );
  // Series documents (grade thresholds, examiner reports…) are never counted; a question paper is,
  // once, with its mark scheme, while a free limit applies (owner brief, 14 Dec 2026).
  if (found.item.type !== "paper") return workspace;
  const subject = { ...found, terms: getBoardTerms(found.board.slug) };
  const heading = found.item.paper.identifier ?? paperHeading(found.collection, found.item.paper);
  const listing = routes.pastPapers(found.board.slug, found.qualification.slug, found.subject.slug);
  return (
    <FreeAccessGate
      meter="past-papers"
      subject={freeSubjectOf(found)}
      item={i}
      offer={freeAccessOffer(found.board.slug, found.qualification.slug, found.subject.slug, "past-papers")}
      intro={
        <PageIntro
          crumbs={subjectCrumbs(subject, [{ label: "Past papers", href: listing }, { label: heading }])}
          eyebrow={subjectEyebrow(subject)}
          title={heading}
          description={seriesLabel(found.item.group)}
        />
      }
      back={{ label: `All ${subjectLabel(found.subject)} past papers`, href: listing }}
    >
      {workspace}
    </FreeAccessGate>
  );
}
