import { runningPass } from "@/data/learner-access";
import type { AccessStateId } from "@/data/pro-sessions";
import { resultsHref } from "@/lib/assessment/links";
import { subjectParts } from "@/lib/mcq/links";
import { HAS_MCQ, HAS_TESTS, HAS_TOPICAL_PAPERS, hasFlag, topicOf, topicContent, type ProgressCatalog } from "@/lib/progress/catalog";
import { routes } from "@/lib/routes";
import type { PlanTask, TaskKind } from "./model";

/*
 * Where a task's Start button goes (Phase 1B.9E): the exact note, video, question set, deck, mock,
 * test builder or results page it names, worked out when shown so it follows the current content and
 * access. Pages that know how to return (flashcards, topical questions, mocks) get the planner as
 * `from`; the rest return with the browser's Back, which keeps the planner's week and day in its URL.
 */

export type TaskLink =
  | { readonly status: "open"; readonly href: string }
  /** A Pro resource without a running pass: the task stays, with what is open instead. */
  | { readonly status: "pro"; readonly alternative: { readonly label: string; readonly href: string } | null }
  /** The resource is not in the prototype for this subject (or the task is the student's own). */
  | { readonly status: "none" };

export const PRO_KINDS: ReadonlySet<TaskKind> = new Set(["video", "questions"]);

export function taskLink(task: PlanTask, catalog: ProgressCatalog, access: AccessStateId, from: string | null, hasAttempt: (id: string) => boolean = () => true): TaskLink {
  const { board, qualification, subject } = subjectParts(task.subjectKey);
  const topic = topicOf(catalog, task.subjectKey, task.topicId);
  const content = topic ? topicContent(catalog, task.subjectKey, topic.id) : {};
  const pro = runningPass(access);
  const open = (href: string): TaskLink => ({ status: "open", href });
  switch (task.kind) {
    case "notes":
      return topic && content.note ? open(routes.learnTopic(board, qualification, subject, topic.slug, { view: "notes" })) : { status: "none" };
    case "video":
      if (!topic || !content.video) return { status: "none" };
      if (!pro) return { status: "pro", alternative: content.note ? { label: "Read the note instead", href: routes.learnTopic(board, qualification, subject, topic.slug, { view: "notes" }) } : null };
      return open(routes.learnTopic(board, qualification, subject, topic.slug, { view: "video" }));
    case "questions":
      if (!topic || !content.written) return { status: "none" };
      if (!pro)
        return {
          status: "pro",
          alternative:
            content.mcq && hasFlag(catalog, task.subjectKey, HAS_MCQ)
              ? { label: "Practise MCQs instead", href: routes.mcqPractice(board, qualification, subject, { set: "topic", topic: topic.id }) }
              : hasFlag(catalog, task.subjectKey, HAS_TOPICAL_PAPERS)
                ? { label: "Topical past papers instead", href: routes.topic(board, qualification, subject, topic.slug) }
                : null,
        };
      return open(routes.learnPractice(board, qualification, subject, topic.slug, { from }));
    case "mcq":
      return topic && content.mcq && hasFlag(catalog, task.subjectKey, HAS_MCQ) ? open(routes.mcqPractice(board, qualification, subject, { set: "topic", topic: topic.id })) : { status: "none" };
    case "papers":
      return topic && hasFlag(catalog, task.subjectKey, HAS_TOPICAL_PAPERS) ? open(routes.topic(board, qualification, subject, topic.slug)) : { status: "none" };
    case "flashcards":
      return topic && content.deck ? open(routes.learnFlashcards(board, qualification, subject, topic.slug, { from })) : { status: "none" };
    case "mistakes":
      return open(routes.learnSubjectProgress(board, qualification, subject, { view: "mistakes", topic: task.topicId }));
    case "test":
      return hasFlag(catalog, task.subjectKey, HAS_TESTS) ? open(`${routes.learnTests(board, qualification, subject, { topic: task.topicId })}#tb-build`) : { status: "none" };
    case "mock": {
      const mock = catalog.subjects[task.subjectKey]?.mocks?.find((m) => m.id === task.resourceId);
      return mock?.slug ? open(routes.learnMock(board, qualification, subject, mock.slug, { from })) : { status: "none" };
    }
    case "results": {
      const href = task.resourceId && hasAttempt(task.resourceId) ? resultsHref({ id: task.resourceId, subjectKey: task.subjectKey }) : null;
      return href ? open(href) : { status: "none" };
    }
    default:
      return { status: "none" };
  }
}

/** A task's kinds a student can add by hand for a topic: those with a resource open to them now. */
export function kindsForTopic(catalog: ProgressCatalog, subjectKey: string, topicId: string | null, access: AccessStateId): TaskKind[] {
  if (!topicId) return ["own"];
  const content = topicContent(catalog, subjectKey, topicId);
  const pro = runningPass(access);
  const kinds: TaskKind[] = [];
  if (content.note) kinds.push("notes");
  if (content.video && pro) kinds.push("video");
  if (content.mcq && hasFlag(catalog, subjectKey, HAS_MCQ)) kinds.push("mcq");
  if (content.written && pro) kinds.push("questions");
  if (hasFlag(catalog, subjectKey, HAS_TOPICAL_PAPERS)) kinds.push("papers");
  if (content.deck) kinds.push("flashcards");
  kinds.push("mistakes");
  if (hasFlag(catalog, subjectKey, HAS_TESTS) && (content.mcq || content.written)) kinds.push("test");
  kinds.push("own");
  return kinds;
}

/** The resource a hand-added task of this kind points at (note, deck or video id), if any. */
export function resourceFor(catalog: ProgressCatalog, subjectKey: string, topicId: string | null, kind: TaskKind): string | null {
  if (!topicId) return null;
  const content = topicContent(catalog, subjectKey, topicId);
  if (kind === "notes") return content.note?.id ?? null;
  if (kind === "flashcards") return content.deck?.id ?? null;
  if (kind === "video") return content.video?.id ?? null;
  return null;
}
