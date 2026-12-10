"use client";

import type { RevisionNote } from "@/data/learning/model";
import type { VideoResource } from "@/data/video/model";
import { studyContext } from "@/lib/assistant/context";
import type { TopicLinks } from "@/lib/assistant/samples";
import { suggestedActions } from "@/lib/assistant/suggest";
import type { AssistSession } from "./assistant-session";

/*
 * The study assistant's session for a video (Phase 1B.7E): the topic video in the topic workspace,
 * or a course lesson's video in the course player. The assistant doesn't watch the video: it
 * explains a chapter from the revision note section that chapter is mapped to, and points to the
 * question a chapter solves. A course purchase doesn't include the assistant (it is a Pro tool).
 */

export interface VideoSessionInput {
  readonly kind: "video" | "course-lesson";
  readonly video: VideoResource;
  /** The title the context bar shows (the lesson's, in a course). */
  readonly title: string;
  readonly detail: string;
  /** The chapter playing, or where the video starts. */
  readonly chapter: string | null;
  /** The topic's note when the page holds it; undefined: the assistant looks it up. */
  readonly note?: RevisionNote | null;
  readonly links: TopicLinks;
  /** Where to try a question a chapter solves, or null. */
  readonly questionHref: (topicQuestionId: string) => string | null;
  readonly lesson?: { readonly course: string; readonly lesson: string };
  readonly backLabel: string;
}

export function videoSession(input: VideoSessionInput): AssistSession {
  const { video } = input;
  const context = studyContext({
    kind: input.kind,
    mode: "watching",
    title: input.title,
    detail: input.detail,
    limitation: "The assistant doesn't watch the video. It explains a chapter from the note section the chapter covers.",
    ref: {
      subjectKey: video.subjectKey,
      syllabusVersion: video.syllabusVersion,
      topicId: video.topic?.topicId ?? null,
      subtopicId: video.topic?.subtopicId ?? null,
      resource: { type: "video", id: video.id, version: video.version },
      videos: [{ id: video.id, chapterId: input.chapter }],
      lesson: input.lesson ?? null,
    },
  });
  const chapters = video.chapters.map((chapter) => {
    const href = chapter.question?.topicQuestionId ? input.questionHref(chapter.question.topicQuestionId) : null;
    return {
      id: chapter.id,
      title: chapter.title,
      noteSection: chapter.noteSection ?? null,
      question: href ? { label: `Try ${chapter.title.toLowerCase()} yourself`, href } : null,
    };
  });
  return {
    context,
    material: { kind: "video", subjectKey: video.subjectKey, title: video.title, chapters, note: input.note, links: input.links },
    offered: suggestedActions(context, { question: chapters.some((chapter) => chapter.question) }),
    backLabel: input.backLabel,
    subject: input.kind === "course-lesson" ? "this lesson" : "this video",
    picker: video.chapters.length
      ? { param: "chapter", label: "Chapter", options: video.chapters.map((chapter) => ({ value: chapter.id, label: chapter.title })), value: input.chapter ?? video.chapters[0]!.id }
      : undefined,
  };
}

/** The chapter playing at a time (seconds), or null before the first. */
export function chapterAt(video: Pick<VideoResource, "chapters">, at: number): string | null {
  let current: string | null = null;
  for (const chapter of video.chapters) if (chapter.start <= at) current = chapter.id;
  return current;
}
