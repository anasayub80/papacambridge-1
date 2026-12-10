import type { ProgressCatalog } from "@/lib/progress/catalog";
import { topicContent } from "@/lib/progress/catalog";
import type { AnswerRecord, Evidence } from "@/lib/progress/evidence";
import { deriveAllMistakes, isActive } from "@/lib/progress/mistakes";
import type { PlanTask, TaskKind } from "./model";

/*
 * Whether a task is done (Phase 1B.9F). A task counts as done from the records only when the
 * record names the same resource (or the same topic, for question practice) and comes after the
 * task was added; opening something else in the subject never ticks a task. Ticking a task
 * yourself is always possible and is shown apart. Nothing here awards marks or mastery.
 */

export type Completion = { readonly by: "records"; readonly at: number; readonly detail: string } | { readonly by: "you"; readonly at: number } | null;

/** How many answers in the topic make a practice task done (or all the topic has, if fewer). */
export const MCQ_TASK_ANSWERS = 5;
export const QUESTION_TASK_ANSWERS = 3;
export const MISTAKE_TASK_ANSWERS = 3;

/** What each kind needs before the records show it done (also shown on the task). */
export const VERIFY_RULES: Readonly<Record<TaskKind, string | null>> = {
  notes: "Done when this topic's note is marked complete",
  video: "Done when the video counts as watched",
  mcq: `Done after ${MCQ_TASK_ANSWERS} multiple-choice answers in this topic are submitted`,
  questions: `Done after ${QUESTION_TASK_ANSWERS} topical questions in this topic are answered`,
  papers: null,
  flashcards: "Done when you finish a round of this topic's flashcards",
  mistakes: `Done after you answer ${MISTAKE_TASK_ANSWERS} of these mistakes again`,
  test: "Done when a custom test with this topic is submitted",
  mock: "Done when you submit this mock",
  results: "Done when every answer in it is marked",
  own: null,
};

const answered = (answer: AnswerRecord) => answer.state !== "unanswered";

/** Completion from the records (or null), for one task. */
export function recordCompletion(task: PlanTask, evidence: Evidence, catalog: ProgressCatalog): Completion {
  const since = (at: number) => at >= task.addedAt;
  const inTopic = (answer: AnswerRecord) => answer.subjectKey === task.subjectKey && answer.topicId === task.topicId && since(answer.at) && answered(answer);
  const content = task.topicId ? topicContent(catalog, task.subjectKey, task.topicId) : {};
  switch (task.kind) {
    case "notes": {
      const record = evidence.activity.find((a) => a.kind === "note" && a.subjectKey === task.subjectKey && a.topicId === task.topicId && a.complete && since(a.at));
      return record ? { by: "records", at: record.at, detail: "Note complete" } : null;
    }
    case "flashcards": {
      const record = evidence.activity.find((a) => a.kind === "flashcards" && a.subjectKey === task.subjectKey && a.topicId === task.topicId && a.roundAt && since(a.roundAt));
      return record?.roundAt ? { by: "records", at: record.roundAt, detail: "Round finished" } : null;
    }
    case "video": {
      const record = evidence.activity.find((a) => a.kind === "video" && a.ref === task.resourceId && a.complete && since(a.at));
      return record ? { by: "records", at: record.at, detail: "Video watched" } : null;
    }
    case "mcq": {
      const answers = evidence.answers.filter((a) => (a.origin === "mcq-practice" || a.origin === "mcq-exam") && inTopic(a));
      const need = Math.max(1, Math.min(MCQ_TASK_ANSWERS, content.mcq ?? MCQ_TASK_ANSWERS));
      const distinct = new Set(answers.map((a) => a.questionId));
      return distinct.size >= need ? { by: "records", at: answers[answers.length - 1]!.at, detail: `${distinct.size} answers submitted` } : null;
    }
    case "questions": {
      const answers = evidence.answers.filter((a) => a.origin === "topical" && inTopic(a));
      const need = Math.max(1, Math.min(QUESTION_TASK_ANSWERS, content.written ?? QUESTION_TASK_ANSWERS));
      const distinct = new Set(answers.map((a) => a.questionId));
      return distinct.size >= need ? { by: "records", at: answers[answers.length - 1]!.at, detail: `${distinct.size} questions answered` } : null;
    }
    case "test": {
      const answer = evidence.answers.find((a) => a.origin === "custom" && inTopic(a));
      return answer ? { by: "records", at: answer.at, detail: "Custom test submitted" } : null;
    }
    case "mistakes": {
      const before = evidence.answers.filter((a) => a.at < task.addedAt && a.subjectKey === task.subjectKey && (!task.topicId || a.topicId === task.topicId));
      const open = deriveAllMistakes(before).mistakes.filter(isActive);
      if (!open.length) return null;
      const keys = new Set(open.map((m) => `${m.questionId}@${m.contentVersion}`));
      const retried = evidence.answers.filter((a) => since(a.at) && a.state === "marked" && keys.has(`${a.questionId}@${a.contentVersion}`));
      const distinct = new Set(retried.map((a) => `${a.questionId}@${a.contentVersion}`));
      const need = Math.min(MISTAKE_TASK_ANSWERS, keys.size);
      return distinct.size >= need ? { by: "records", at: retried[retried.length - 1]!.at, detail: `${distinct.size} answered again` } : null;
    }
    case "mock": {
      const sitting = evidence.sittings.find((s) => s.ref === task.resourceId && since(s.at));
      return sitting ? { by: "records", at: sitting.at, detail: "Mock submitted" } : null;
    }
    case "results": {
      const answers = evidence.answers.filter((a) => a.attemptId === task.resourceId);
      if (!answers.length || answers.some((a) => a.state === "pending")) return null;
      const last = Math.max(...answers.map((a) => a.at));
      return { by: "records", at: last, detail: "All answers marked" };
    }
    default:
      return null;
  }
}

/** Records first (they can't be undone by a tick), then the student's own tick. */
export function completion(task: PlanTask, evidence: Evidence, catalog: ProgressCatalog): Completion {
  return recordCompletion(task, evidence, catalog) ?? (task.doneAt !== null ? { by: "you", at: task.doneAt } : null);
}

/** Completion of every task, by id. */
export function completions(tasks: readonly PlanTask[], evidence: Evidence, catalog: ProgressCatalog): Map<string, Completion> {
  return new Map(tasks.map((task) => [task.id, completion(task, evidence, catalog)] as const));
}
