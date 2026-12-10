import type { BoardSlug } from "@/data/boards";
import type { VideoResource } from "@/data/video/model";
import { routes } from "@/lib/routes";

/*
 * Where a video opens (Phase 1B.6). There is no separate video page: a paper's videos open in the
 * reader's solution panel, a topic video in the topic workspace, a course lesson in the course
 * player. These builders are the only place that knows it.
 */

export function subjectParts(subjectKey: string): { board: BoardSlug; qualification: string; subject: string } | null {
  const [board, qualification, subject] = subjectKey.split("/");
  return board && qualification && subject ? { board: board as BoardSlug, qualification, subject } : null;
}

/** "physics.motion" → "motion": the topic's URL slug (shared syllabus ids are `${family}.${slug}`). */
export function topicSlugOf(topicId: string): string {
  return topicId.slice(topicId.indexOf(".") + 1);
}

/** The reader's `watch` value: "q3" for a question (its own video or its chapter), "1" for the start. */
export function watchParam(video: Pick<VideoResource, "kind" | "question" | "chapters">, chapterId?: string | null): string {
  if (video.kind === "question-explanation" && video.question) return `q${video.question.number}`;
  const chapter = chapterId ? video.chapters.find((entry) => entry.id === chapterId) : undefined;
  return chapter?.question && !chapter.question.part ? `q${chapter.question.number}` : "1";
}

/** The page that opens a video in its own workspace, at a chapter when one is given. */
export function videoHref(video: VideoResource, chapterId?: string | null): string | null {
  const parts = subjectParts(video.subjectKey);
  if (!parts) return null;
  const { board, qualification, subject } = parts;
  if (video.paper && (video.kind === "paper-solution" || video.kind === "question-explanation")) {
    return routes.paper(board, qualification, subject, video.paper.item, { watch: watchParam(video, chapterId) });
  }
  if (video.kind === "topic-revision" && video.topic) {
    return routes.learnTopic(board, qualification, subject, topicSlugOf(video.topic.topicId), { view: "video", chapter: chapterId ?? null });
  }
  const lesson = video.lessons[0];
  return lesson ? routes.coursePlayer(lesson.course, lesson.lesson) : null;
}
