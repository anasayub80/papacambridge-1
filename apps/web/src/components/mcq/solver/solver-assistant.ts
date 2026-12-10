"use client";

import type { AssistSession } from "@/components/workspace/assistant/assistant-session";
import type { McqKey, McqQuestion } from "@/data/mcq/model";
import { studyContext } from "@/lib/assistant/context";
import type { TopicLinks } from "@/lib/assistant/samples";
import { suggestedActions } from "@/lib/assistant/suggest";

/*
 * The study assistant's session in the MCQ solver (Phase 1B.7C). Practice, before the answer is
 * shown: what the question asks and a hint from the note section its topic maps to, never the
 * answer. Once the answer is shown (a correct check, Flash Reveal, or a submitted attempt): the
 * student's choice against the reviewed explanation. An exam in progress has no session at all.
 */

export interface McqAssistantInput {
  readonly subjectKey: string;
  readonly question: McqQuestion;
  readonly number: number;
  /** "Paper 22 · May/June 2025" or the practice set's label. */
  readonly setLabel: string;
  /** The paper (or attempt, for a mixed set) the question is in. */
  readonly resourceId: string;
  readonly answerShown: boolean;
  /** Only once the answer is shown: the key and explanation. */
  readonly key: McqKey | null;
  readonly chosen: string | null;
  readonly topicTitle: string;
  readonly links: TopicLinks;
  readonly video: { readonly title: string; readonly href: string } | null;
}

export function mcqAssistantSession(input: McqAssistantInput): AssistSession {
  const { question, answerShown } = input;
  const context = studyContext({
    kind: "mcq",
    mode: answerShown ? "review" : "practice",
    title: `Question ${input.number}`,
    detail: `${input.setLabel} · ${answerShown ? "answer shown" : "before you check your answer"}`,
    ...(answerShown ? {} : { limitation: "While you're answering, the assistant gives a hint from the revision note, never the answer." }),
    ref: {
      subjectKey: input.subjectKey,
      topicId: question.topic.topicId,
      subtopicId: question.topic.subtopicId,
      resource: { type: "mcq-paper", id: input.resourceId, version: null },
      questionId: question.id,
    },
  });
  return {
    context,
    material: {
      kind: "mcq",
      subjectKey: input.subjectKey,
      questionId: question.id,
      number: input.number,
      topic: { topicId: question.topic.topicId, subtopicId: question.topic.subtopicId, title: input.topicTitle },
      // The key never reaches the assistant before the answer is shown.
      key: answerShown ? input.key : null,
      chosen: input.chosen,
      links: input.links,
      video: answerShown ? input.video : null,
    },
    offered: suggestedActions(context),
    backLabel: `Back to question ${input.number}`,
    subject: "this question",
  };
}
