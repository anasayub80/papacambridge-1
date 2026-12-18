import { ContentSkeleton } from "@/components/learner/session-gate";
import { FlashcardStudy, type FlashcardContext } from "@/components/learning/flashcards/flashcard-study";
import { getBoardBySlug } from "@/data/boards";
import { subjectLabel } from "@/data/learner";
import { deckFor, noteFor } from "@/data/learning/registry";
import { routes } from "@/lib/routes";
import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import "@/app/content.css";
import "@/app/mcq/[board]/[qualification]/[subject]/solve/solver.css";
import { resolveStudyTopic, studyParams } from "../../../../../../../topic";

type Props = PageProps<"/learn/subjects/[board]/[qualification]/[subject]/topics/[topic]/flashcards">;

export const dynamicParams = true;
export const generateStaticParams = () => studyParams("flashcards");

export const viewport: Viewport = { viewportFit: "cover" };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { board, qualification, subject, topic } = await params;
  const found = resolveStudyTopic(board, qualification, subject, topic);
  return { title: found ? `${found.topic.name} flashcards · ${subjectLabel(found.subject)}` : "Flashcards" };
}

/**
 * Flashcard study for a topic (Phase 1B.4; flashcards proposed as Free). The sample deck is sent
 * with the page; the run, position and ratings live in this tab.
 */
export default async function TopicFlashcardsPage({ params }: Props) {
  const { board, qualification, subject, topic } = await params;
  const found = resolveStudyTopic(board, qualification, subject, topic);
  if (!found) notFound();
  const deck = deckFor(found.key, found.topic.id);
  const b = getBoardBySlug(found.board);
  const topicHref = (params: { view?: string | null; sub?: string | null } = {}) =>
    routes.learnTopic(found.board, found.qualification.slug, found.subject.slug, found.topic.slug, params);
  const context: FlashcardContext = {
    subjectKey: found.key,
    subjectLabel: subjectLabel(found.subject),
    boardCode: b.code,
    qualificationName: found.qualification.name,
    topicId: found.topic.id,
    topicName: found.topic.name,
    subtopics: found.topic.subtopics.map((entry) => ({ id: entry.id, slug: entry.slug, name: entry.name })),
    topicHref: topicHref(),
    noteHref: topicHref(),
    noteSections: noteFor(found.key, found.topic.id)?.sections.map((section) => section.id) ?? [],
    decksHref: routes.learnSubjectFlashcards(found.board, found.qualification.slug, found.subject.slug),
    questionsHref: Object.fromEntries([
      ["", topicHref({ view: "questions" })],
      ...found.topic.subtopics.map((entry) => [entry.slug, topicHref({ view: "questions", sub: entry.slug })]),
    ]),
    deckHref: routes.learnFlashcards(found.board, found.qualification.slug, found.subject.slug, found.topic.slug),
  };
  return (
    <Suspense fallback={<ContentSkeleton label="Opening your flashcards" />}>
      <FlashcardStudy context={context} deck={deck} />
    </Suspense>
  );
}
