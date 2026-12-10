import { practiceAssistantSession } from "@/components/learning/questions/practice-assistant";
import type { AssistSession } from "@/components/workspace/assistant/assistant-session";
import type { QuestionScheme, TopicQuestion } from "@/data/learning/model";
import { studyContext } from "@/lib/assistant/context";
import type { TopicLinks as AssistTopicLinks } from "@/lib/assistant/samples/respond";
import type { ExamAttempt } from "@/lib/assessment/attempt";
import type { QuestionAttempt } from "@/lib/learning/records";

/*
 * The study assistant in an exam review (Phase 1B.8C). Never during the exam: the workspace only
 * builds a session once the attempt is submitted. It reuses the 1B.7 practice session (the method,
 * the marking points, "Explain my mistake", and sample-answer feedback on the parts that have
 * prewritten sample answers) with the attempt as its resource, so a review's conversation is its
 * own and its feedback is filed as "mock-exam". Feedback is an estimate beside the student's own
 * marks: it never changes them, the attempt or progress.
 */

export interface ExamAssistInput {
  readonly attempt: ExamAttempt;
  readonly subjectKey: string;
  readonly syllabusVersion: string;
  readonly topicName: string;
  readonly question: TopicQuestion;
  readonly number: number;
  /** The question's answers and the student's own marking, as the review shows them. */
  readonly marking: QuestionAttempt;
  readonly scheme: QuestionScheme | null;
  /** A written part the student asked for sample feedback on, or null. */
  readonly feedbackPart: string | null;
  readonly links: AssistTopicLinks;
}

export function examAssistantSession(input: ExamAssistInput): AssistSession {
  const built = practiceAssistantSession({
    subjectKey: input.subjectKey,
    syllabusVersion: input.syllabusVersion,
    topicName: input.topicName,
    question: input.question,
    number: input.number,
    attempt: input.marking,
    scheme: input.scheme,
    feedbackPart: input.feedbackPart,
    links: input.links,
  });
  const { attempt } = input;
  const context = studyContext({
    kind: built.context.kind,
    mode: "review",
    title: built.context.title,
    detail: `${input.topicName} · ${attempt.assessment.type === "mock" ? "mock exam" : "test"} review`,
    ref: { ...built.context.ref, resource: { type: "assessment", id: attempt.assessment.id, version: attempt.assessment.version } },
  });
  const panelId = `xq-${input.number}-ps`;
  return {
    ...built,
    context,
    backLabel: `Back to question ${input.number}`,
    controls: input.scheme
      ? {
          "open-scheme": {
            label: "Compare with mark scheme",
            run: () => {
              const panel = document.getElementById(panelId);
              panel?.scrollIntoView({ block: "start" });
              panel?.querySelector<HTMLElement>("h3, h4, [tabindex='-1']")?.focus({ preventScroll: true });
            },
          },
        }
      : undefined,
    ...(built.marking ? { marking: { ...built.marking, assessment: "mock-exam" as const } } : {}),
  };
}
