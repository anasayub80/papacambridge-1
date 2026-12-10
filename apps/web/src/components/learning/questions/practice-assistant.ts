"use client";

import type { AssistSession } from "@/components/workspace/assistant/assistant-session";
import type { QuestionScheme, TopicQuestion } from "@/data/learning/model";
import { studyContext } from "@/lib/assistant/context";
import { GUIDED_QUESTION_IDS } from "@/lib/assistant/sample-index";
import type { ResourceLink } from "@/lib/assistant/reply";
import type { TopicLinks } from "@/lib/assistant/samples";
import { suggestedActions } from "@/lib/assistant/suggest";
import type { QuestionAttempt } from "@/lib/learning/records";

/*
 * The study assistant's session in topic practice (Phase 1B.7C/D). Before an answer is reviewed
 * (practice mode): what the question asks, progressive hints and guided steps, never the answer
 * or a mark. After review: the method, the marking points, the student's own missed points and,
 * for a written part, sample answer feedback that never changes their marks. The page adds the
 * buttons that act on it (Review answer, Compare with mark scheme, Try again) as `controls`.
 */

export interface PracticeAssistantInput {
  readonly subjectKey: string;
  readonly syllabusVersion: string;
  readonly topicName: string;
  readonly question: TopicQuestion;
  readonly number: number;
  readonly attempt: QuestionAttempt;
  readonly scheme: QuestionScheme | null;
  /** A written part the student asked for feedback on, or null. */
  readonly feedbackPart: string | null;
  readonly links: TopicLinks;
}

export function practiceAssistantSession(input: PracticeAssistantInput): AssistSession {
  const { question, attempt, scheme } = input;
  const reviewed = attempt.reviewed;
  const part = reviewed && input.feedbackPart ? (question.parts.find((entry) => entry.id === input.feedbackPart) ?? null) : null;
  const partScheme = part ? (scheme?.parts.find((entry) => entry.partId === part.id) ?? null) : null;
  const marking = Boolean(part && partScheme && scheme);
  const resource = { type: "question-set" as const, id: question.topicId, version: question.version };
  const context = studyContext({
    kind: marking ? "written-answer" : question.kind === "mcq" ? "mcq" : "topic-question",
    mode: reviewed ? "review" : "practice",
    title: marking && part ? `Question ${input.number}${part.label ? ` ${part.label}` : ""}` : `Question ${input.number}`,
    detail: `${input.topicName} · ${reviewed ? "answer reviewed" : "before you check your answer"}`,
    ...(reviewed ? {} : { limitation: "While you're answering, the assistant gives hints and steps, never the answer or a mark." }),
    ref: {
      subjectKey: input.subjectKey,
      syllabusVersion: input.syllabusVersion,
      topicId: question.topicId,
      subtopicId: question.topic.subtopicId,
      resource,
      questionId: question.id,
      partId: marking && part ? part.id : null,
    },
  });
  const chosen: Record<string, string> = {};
  for (const [partId, answer] of Object.entries(attempt.answers)) if (answer.choice) chosen[partId] = answer.choice;
  const markingLinks: ResourceLink[] = input.links.note ? [{ kind: "note", label: "Revise this in the note", href: input.links.note }] : [];

  const base: AssistSession = {
    context,
    material: { kind: "question", subjectKey: input.subjectKey, question, scheme, awarded: reviewed ? attempt.awarded : null, chosen, links: input.links },
    offered: suggestedActions(context, { guided: GUIDED_QUESTION_IDS.includes(question.id) }),
    backLabel: `Back to question ${input.number}`,
    subject: marking ? "your answer" : "this question",
  };
  if (!marking || !part || !partScheme || !scheme) return base;
  return {
    ...base,
    marking: {
      subjectKey: input.subjectKey,
      question: { id: question.id, version: question.version, number: input.number, label: `Question ${input.number}` },
      part: { id: part.id, label: part.label, marks: part.marks, response: part.response },
      scheme: partScheme,
      schemeRequest: scheme,
      answer: attempt.answers[part.id]?.text ?? "",
      links: markingLinks,
    },
  };
}
