import { ContentSkeleton } from "@/components/learner/session-gate";
import { PracticeWorkspace, type PracticeContext } from "@/components/learning/questions/practice-workspace";
import { getBoardBySlug } from "@/data/boards";
import { subjectLabel } from "@/data/learner";
import { topicQuestionSet } from "@/data/learning/registry";
import { summariseQuestion } from "@/data/learning/summary";
import { splitPaperId } from "@/data/mcq/registry";
import { topicalVideosForSubject } from "@/data/video/catalog";
import { routes } from "@/lib/routes";
import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import "@/app/content.css";
import "@/app/boards/[board]/[qualification]/[subject]/past-papers/[item]/workspace.css";
import "@/app/mcq/[board]/[qualification]/[subject]/solve/solver.css";
import { resolveStudyTopic, studyParams } from "../../../../../../../topic";

type Props = PageProps<"/learn/subjects/[board]/[qualification]/[subject]/topics/[topic]/practice">;

export const dynamicParams = true;
export const generateStaticParams = () => studyParams("practice");

/** Full window, like the reader: draw under notches and shrink with the on-screen keyboard. */
export const viewport: Viewport = { viewportFit: "cover", interactiveWidget: "resizes-content" };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { board, qualification, subject, topic } = await params;
  const found = resolveStudyTopic(board, qualification, subject, topic);
  return { title: found ? `${found.topic.name} questions · ${subjectLabel(found.subject)}` : "Topical questions" };
}

/**
 * Pro topical practice (Phase 1B.4). The server sends the topic's questions (written sample
 * questions and multiple-choice bank questions, without any mark scheme or key) and where each is
 * filed; the workspace reads the set, filters and position from the URL and this tab.
 */
export default async function TopicPracticePage({ params }: Props) {
  const { board, qualification, subject, topic } = await params;
  const found = resolveStudyTopic(board, qualification, subject, topic);
  if (!found) notFound();
  const set = await topicQuestionSet(found.subject, found.syllabus.id, found.topic.id);
  const b = getBoardBySlug(found.board);
  const paperHref: Record<string, string> = {};
  for (const q of set.questions) {
    const slug = q.source.kind === "synthetic" ? q.source.samplePaper : splitPaperId(q.source.paperId)?.paperSlug;
    if (slug) paperHref[q.id] = routes.paper(found.board, found.qualification.slug, found.subject.slug, slug);
  }
  const workspace = (view: "questions" | "notes", sub?: string) =>
    routes.learnTopic(found.board, found.qualification.slug, found.subject.slug, found.topic.slug, { view: view === "notes" ? null : view, sub });
  const context: PracticeContext = {
    subjectKey: found.key,
    subjectLabel: subjectLabel(found.subject),
    boardCode: b.code,
    qualificationName: found.qualification.name,
    topicId: found.topic.id,
    topicName: found.topic.name,
    subtopics: found.topic.subtopics.map((entry) => ({ id: entry.id, slug: entry.slug, name: entry.name })),
    questionsHref: workspace("questions"),
    notesHref: Object.fromEntries(found.topic.subtopics.map((entry) => [entry.slug, workspace("notes", entry.slug)])),
    paperHref,
    videos: topicalVideosForSubject(found.key).filter((video) =>
      [video.question?.topicQuestionId, ...video.chapters.map((chapter) => chapter.question?.topicQuestionId)].some((id) => id && set.questions.some((q) => q.id === id)),
    ),
  };
  return (
    <Suspense fallback={<ContentSkeleton label="Opening your questions" />}>
      <PracticeWorkspace
        context={context}
        questions={set.questions}
        stimuli={set.stimuli}
        summaries={set.questions.map((q) => summariseQuestion(q, set.stimuli))}
      />
    </Suspense>
  );
}
