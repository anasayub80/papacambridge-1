import { McqWorkspace, type SolverContext } from "@/components/mcq/solver/workspace";
import { getBoardBySlug, isBoardSlug } from "@/data/boards";
import { getQualification, getSubject } from "@/data/curriculum";
import { subjectKey } from "@/data/learner";
import { deckFor, noteFor } from "@/data/learning/registry";
import { mcqPapersForSubject } from "@/data/mcq/catalog";
import { mcqSubjectRule } from "@/data/mcq/registry";
import { mcqTopicNames } from "@/data/mcq/topics";
import { mcqVideosForSubject } from "@/data/video/catalog";
import { safeReturnPath } from "@/lib/pro-links";
import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import "../../../../../content.css";
import "../../../../../boards/[board]/[qualification]/[subject]/past-papers/[item]/workspace.css";
import "./solver.css";

type Props = PageProps<"/mcq/[board]/[qualification]/[subject]/solve">;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** Full window, like the reader: draw under notches and shrink with the on-screen keyboard. */
export const viewport: Viewport = {
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export const metadata: Metadata = {
  title: "Solving · multiple-choice practice",
  robots: { index: false },
};

/**
 * The MCQ workspace (Phase 1B.3). The attempt lives in this browser tab, so the server sends only
 * the subject's context (papers, topic names, conditions); the workspace finds the attempt itself.
 */
export default async function McqSolvePage({ params, searchParams }: Props) {
  const { board: b, qualification: q, subject: s } = await params;
  const query = await searchParams;
  if (!isBoardSlug(b)) notFound();
  const qualification = getQualification(b, q);
  const subject = getSubject(b, q, s);
  if (!qualification || !subject) notFound();
  const key = subjectKey(b, q, s);
  const rule = mcqSubjectRule(key);
  const papers = mcqPapersForSubject(subject);
  if (!rule || !papers.length) notFound();
  const attempt = first(query.attempt);
  const questionParam = Number(first(query.q));

  const ctx: SolverContext = {
    board: b,
    qualification: q,
    subject: s,
    subjectKey: key,
    subjectLabel: `${subject.name} ${subject.code ?? ""}`.trim(),
    boardCode: getBoardBySlug(b).code,
    qualificationName: qualification.name,
    calculator: rule.calculator,
    papers,
    topicNames: mcqTopicNames(subject),
    noteTopics: Object.keys(mcqTopicNames(subject)).filter((topicId) => noteFor(key, topicId) !== null),
    cardTopics: Object.keys(mcqTopicNames(subject)).filter((topicId) => deckFor(key, topicId) !== null),
    videos: mcqVideosForSubject(key),
  };

  return (
    <McqWorkspace
      ctx={ctx}
      attemptId={attempt && /^[a-z0-9]{4,40}$/.test(attempt) ? attempt : null}
      initialQuestion={Number.isInteger(questionParam) && questionParam > 0 ? questionParam : null}
      from={safeReturnPath(first(query.from))}
    />
  );
}
