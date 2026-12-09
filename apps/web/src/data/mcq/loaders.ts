import type { AssembledPaper } from "./content/kit";
import type { McqPaperContent, McqQuestion, McqStimulus } from "./model";
import { isSupportedPaper, mcqSubjectRule, splitPaperId, splitQuestionId } from "./registry";

/*
 * Loads prepared MCQ papers on demand (Phase 1B.3). Each subject family's generator is its own
 * chunk, so a biology paper never loads the physics bank and no route loads every subject. The
 * presentation loaders return questions without keys; keys and explanations come only from
 * `marking-adapter.ts`, which the solver imports when a practice answer is checked or a paper is
 * submitted. Both read the same in-memory paper: a browser prototype cannot keep keys secret, and
 * production marks on the server instead (BLUEPRINT §3).
 */

const cache = new Map<string, Promise<AssembledPaper>>();

/** "2025-mj-22" → paper "2", variant 2, year 2025 (the CAIE identifiers the registry covers). */
function parseSlug(slug: string): { year: number; paper: string; variant: number } | null {
  const match = /^(\d{4})-[a-z]+-(\d)(\d)$/.exec(slug);
  return match ? { year: Number(match[1]), paper: match[2]!, variant: Number(match[3]) } : null;
}

export function isPreparedPaperId(paperId: string): boolean {
  const split = splitPaperId(paperId);
  const parsed = split ? parseSlug(split.paperSlug) : null;
  return Boolean(split && parsed && isSupportedPaper(split.subjectKey, parsed));
}

/** Internal: the generated paper with its keys. Exported for the marking adapter only. */
export function assembledPaper(paperId: string): Promise<AssembledPaper> {
  const cached = cache.get(paperId);
  if (cached) return cached;
  const split = splitPaperId(paperId);
  const rule = split ? mcqSubjectRule(split.subjectKey) : null;
  if (!split || !rule || !isPreparedPaperId(paperId)) return Promise.reject(new Error(`No prepared MCQ content for ${paperId}`));
  const promise =
    rule.family === "physics"
      ? import("./content/physics").then((module) => module.buildPhysicsPaper(paperId, rule.questions))
      : import("./content/biology").then((module) => module.buildBiologyPaper(paperId, rule.questions));
  // A failed chunk load can be retried.
  promise.catch(() => cache.delete(paperId));
  cache.set(paperId, promise);
  return promise;
}

export async function loadPaperContent(paperId: string): Promise<McqPaperContent> {
  return (await assembledPaper(paperId)).content;
}

export interface QuestionSet {
  readonly questions: readonly McqQuestion[];
  readonly stimuli: readonly McqStimulus[];
}

/** Questions by id, in the given order, with the shared material they need (any mix of papers). */
export async function loadQuestionSet(questionIds: readonly string[]): Promise<QuestionSet> {
  const paperIds = [...new Set(questionIds.map((id) => splitQuestionId(id)?.paperId).filter((id): id is string => Boolean(id)))];
  const papers = await Promise.all(paperIds.map((id) => loadPaperContent(id)));
  const byId = new Map(papers.flatMap((paper) => paper.questions.map((q) => [q.id, q] as const)));
  const questions = questionIds.map((id) => byId.get(id)).filter((q): q is McqQuestion => Boolean(q));
  const stimulusIds = new Set(questions.map((q) => q.stimulusId).filter(Boolean));
  const stimuli = papers.flatMap((paper) => paper.stimuli.filter((s) => stimulusIds.has(s.id)));
  return { questions, stimuli };
}

/**
 * Prepared questions of a subject on one topic (topical practice sets): one from each paper in
 * turn, newest paper first, so a set mixes papers instead of repeating one paper's run.
 * Shared-material questions are left out, so a set never shows half a pair.
 */
export async function topicQuestionIds(paperIds: readonly string[], topicId: string, subtopicId: string | null, limit: number): Promise<string[]> {
  const papers = await Promise.all(paperIds.map((id) => loadPaperContent(id)));
  const queues = papers.map((paper) =>
    paper.questions
      .filter((q) => !q.stimulusId && q.topic.topicId === topicId && (!subtopicId || q.topic.subtopicId === subtopicId))
      .map((q) => q.id),
  );
  // Papers share templates, so each paper starts at a different position: the set varies the kind of
  // question as well as the paper.
  const ids: string[] = [];
  for (let round = 0; ids.length < limit && queues.some((queue) => queue.length > round); round++) {
    queues.forEach((queue, index) => {
      if (ids.length < limit && round < queue.length) ids.push(queue[(round + index) % queue.length]!);
    });
  }
  return ids;
}
