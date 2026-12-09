import { assembledPaper } from "./loaders";
import type { McqKey } from "./model";
import { splitQuestionId } from "./registry";

/*
 * The local synthetic marking adapter (Phase 1B.3): answer keys and written explanations for the
 * prototype's generated papers. The solver imports this module lazily, only when a practice answer
 * is checked, an answer is revealed or a paper is submitted, so an active exam attempt never asks
 * for keys. It is NOT a security boundary: anything in a browser can be inspected. Production
 * replaces it with server-side marking that withholds unreleased keys (deferred acceptance gate,
 * DEVELOPMENT_PLAN 1B.3 and BLUEPRINT §3).
 */

export async function loadKeys(questionIds: readonly string[]): Promise<ReadonlyMap<string, McqKey>> {
  const byPaper = new Map<string, string[]>();
  for (const id of questionIds) {
    const split = splitQuestionId(id);
    if (split) byPaper.set(split.paperId, [...(byPaper.get(split.paperId) ?? []), id]);
  }
  const keys = new Map<string, McqKey>();
  await Promise.all(
    [...byPaper.entries()].map(async ([paperId, ids]) => {
      const paper = await assembledPaper(paperId);
      const wanted = new Set(ids);
      for (const key of paper.keys) if (wanted.has(key.questionId)) keys.set(key.questionId, key);
    }),
  );
  return keys;
}
