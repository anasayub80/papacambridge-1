"use client";

import type { AssistSession } from "@/components/workspace/assistant/assistant-session";
import { videoSession } from "@/components/workspace/assistant/video-session";
import type { RevisionNote } from "@/data/learning/model";
import type { VideoResource } from "@/data/video/model";
import { studyContext } from "@/lib/assistant/context";
import type { TopicLinks } from "@/lib/assistant/samples";
import { suggestedActions } from "@/lib/assistant/suggest";

/*
 * The study assistant's session in the topic workspace (Phase 1B.7): the revision note (or one of
 * its sections, after "Ask about this section"), or the topic video with its chapters. Built from
 * what the page already holds; the assistant answers from the note itself.
 */

export interface TopicAssistantInput {
  readonly subjectKey: string;
  readonly syllabusVersion: string;
  readonly subjectLabel: string;
  readonly topic: { readonly id: string; readonly name: string };
  readonly subtopicId: string | null;
  readonly view: "notes" | "video" | "questions";
  readonly note: RevisionNote | null;
  readonly video: VideoResource | null;
  /** The note section the student asked about, or null for the whole note. */
  readonly focus: string | null;
  readonly onUnfocus: () => void;
  /** The chapter the video view starts at. */
  readonly chapter: string | null;
  readonly links: TopicLinks;
  /** A topical question's place in the questions view, for chapters that solve one. */
  readonly questionHref: (topicQuestionId: string) => string;
}

export function topicAssistantSession(input: TopicAssistantInput): AssistSession | null {
  const { note, video, topic, subjectKey } = input;
  const base = { subjectKey, syllabusVersion: input.syllabusVersion, topicId: topic.id, subtopicId: input.subtopicId };

  if (input.view === "video" && video) {
    return videoSession({
      kind: "video",
      video,
      title: video.title,
      detail: `${input.subjectLabel} · ${topic.name}`,
      chapter: input.chapter,
      note,
      links: input.links,
      questionHref: input.questionHref,
      backLabel: "Back to the video",
    });
  }

  if (!note) return null;
  const section = input.focus ? note.sections.find((entry) => entry.id === input.focus) : undefined;
  const context = studyContext({
    kind: section ? "note-section" : "note",
    mode: "reading",
    title: section ? `${note.title} · ${section.title}` : note.title,
    detail: `${input.subjectLabel} · revision note`,
    ref: { ...base, subtopicId: section?.subtopicId ?? input.subtopicId, resource: { type: "note", id: note.id, version: note.version }, noteSection: section?.id ?? null },
  });
  return {
    context,
    material: { kind: "note", subjectKey, topicId: topic.id, note, links: input.links },
    offered: suggestedActions(context),
    backLabel: "Back to the note",
    subject: section ? "this section" : "this note",
    ...(section ? { scope: { label: "Ask about the whole note instead", run: input.onUnfocus } } : {}),
  };
}
