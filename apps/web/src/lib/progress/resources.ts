import type { AccessStateId } from "@/data/pro-sessions";
import { runningPass } from "@/data/learner-access";
import { subjectParts } from "@/lib/mcq/links";
import { routes } from "@/lib/routes";
import { HAS_MCQ, HAS_TESTS, HAS_TOPICAL_PAPERS, hasFlag, syllabusOf, topicContent, type ProgressCatalog } from "./catalog";

/*
 * What a student can open for a topic today (Phase 1B.9): only resources that exist in the
 * prototype for that subject and topic, and Pro resources only while a pass runs. Used by
 * Strengths & weaknesses, the Mistakes Center, Home and the study planner, so every surface offers
 * the same things. Nothing here grants or blocks access: links follow FEATURE_RULES' labels.
 */

export type ResourceKind = "notes" | "flashcards" | "video" | "questions" | "mcq" | "test" | "papers";

export interface TopicResourceLink {
  readonly kind: ResourceKind;
  readonly label: string;
  readonly href: string;
  /** "pro" resources are listed only while a pass runs. */
  readonly tier: "free" | "pro" | "undecided";
}

export const RESOURCE_LABELS: Readonly<Record<ResourceKind, string>> = {
  notes: "Revision notes",
  flashcards: "Flashcards",
  video: "Topic video",
  questions: "Topical questions",
  mcq: "MCQ practice",
  test: "Custom test",
  papers: "Topical past papers",
};

/** Every resource of the topic (or one of its subtopics) the student can open now, best first. */
export function topicLinks(
  catalog: ProgressCatalog,
  subjectKey: string,
  topicId: string,
  access: AccessStateId,
  subtopicId: string | null = null,
): TopicResourceLink[] {
  const syllabus = syllabusOf(catalog, subjectKey);
  const topic = syllabus?.topics.find((t) => t.id === topicId);
  if (!topic) return [];
  const sub = subtopicId ? (topic.subtopics.find((s) => s.id === subtopicId) ?? null) : null;
  const { board, qualification, subject } = subjectParts(subjectKey);
  const content = topicContent(catalog, subjectKey, topicId);
  const pro = runningPass(access);
  const links: TopicResourceLink[] = [];
  if (content?.note) links.push({ kind: "notes", label: RESOURCE_LABELS.notes, href: routes.learnTopic(board, qualification, subject, topic.slug, { view: "notes", sub: sub?.slug }), tier: "undecided" });
  if (content?.mcq && hasFlag(catalog, subjectKey, HAS_MCQ))
    links.push({ kind: "mcq", label: RESOURCE_LABELS.mcq, href: routes.mcqPractice(board, qualification, subject, { set: "topic", topic: topic.id, sub: sub?.id }), tier: "free" });
  if (content?.written && pro) links.push({ kind: "questions", label: RESOURCE_LABELS.questions, href: routes.learnPractice(board, qualification, subject, topic.slug, { sub: sub?.slug }), tier: "pro" });
  if (content?.deck) links.push({ kind: "flashcards", label: RESOURCE_LABELS.flashcards, href: routes.learnFlashcards(board, qualification, subject, topic.slug, { sub: sub?.slug }), tier: "free" });
  if (content?.video && pro) links.push({ kind: "video", label: RESOURCE_LABELS.video, href: routes.learnTopic(board, qualification, subject, topic.slug, { view: "video" }), tier: "pro" });
  if (hasFlag(catalog, subjectKey, HAS_TESTS) && (content?.mcq || content?.written))
    links.push({ kind: "test", label: RESOURCE_LABELS.test, href: routes.learnTests(board, qualification, subject, { topic: topic.id }), tier: "undecided" });
  if (hasFlag(catalog, subjectKey, HAS_TOPICAL_PAPERS))
    links.push({ kind: "papers", label: RESOURCE_LABELS.papers, href: routes.topic(board, qualification, subject, topic.slug, { sub: sub?.name }), tier: "free" });
  return links;
}

/** Practice links only (questions, MCQ, tests, topical papers): what "Practise" offers. */
export function practiceLinks(links: readonly TopicResourceLink[]): TopicResourceLink[] {
  return links.filter((link) => link.kind === "mcq" || link.kind === "questions" || link.kind === "test" || link.kind === "papers");
}

/** Learning links (notes, flashcards, video): what "Revise" offers. */
export function learnLinks(links: readonly TopicResourceLink[]): TopicResourceLink[] {
  return links.filter((link) => link.kind === "notes" || link.kind === "flashcards" || link.kind === "video");
}
