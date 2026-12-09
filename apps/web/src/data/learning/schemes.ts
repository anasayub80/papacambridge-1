import type { QuestionScheme } from "./model";

/*
 * Mark schemes, loaded only when a student reviews an answer (Phase 1B.4). Written questions'
 * schemes are each subject's own chunk; multiple-choice questions use the 1B.3 marking adapter's
 * keys and explanations, so both kinds review the same way. Like the MCQ adapter this is NOT a
 * security boundary (anything in a browser can be inspected); production marks and releases schemes
 * on the server (BLUEPRINT §3).
 */

const FAMILY: Readonly<Record<string, () => Promise<readonly QuestionScheme[]>>> = {
  physics: () => import("./physics/schemes").then((module) => module.PHYSICS_SCHEMES),
  biology: () => import("./biology/schemes").then((module) => module.BIOLOGY_SCHEMES),
};

/** Written question ids look like "tq:physics.motion:02"; anything else is a multiple-choice bank id. */
const familyOf = (id: string) => /^tq:([a-z]+)\./.exec(id)?.[1] ?? null;

export async function loadSchemes(questionIds: readonly string[], marks: Readonly<Record<string, number>>): Promise<ReadonlyMap<string, QuestionScheme>> {
  const out = new Map<string, QuestionScheme>();
  const families = [...new Set(questionIds.map(familyOf).filter((f): f is string => Boolean(f && FAMILY[f])))];
  const written = await Promise.all(families.map((family) => FAMILY[family]!()));
  const wanted = new Set(questionIds);
  for (const list of written) for (const scheme of list) if (wanted.has(scheme.questionId)) out.set(scheme.questionId, scheme);

  const mcqIds = questionIds.filter((id) => !familyOf(id));
  if (mcqIds.length) {
    const { loadKeys } = await import("../mcq/marking-adapter");
    const keys = await loadKeys(mcqIds);
    for (const [id, key] of keys) {
      const max = marks[id] ?? 1;
      out.set(id, {
        questionId: id,
        version: "mcq",
        parts: [{ partId: "q", max, points: [{ id: "key", marks: max, c: [`Option ${key.correct}`] }], correct: key.correct, answer: [`Option ${key.correct}`] }],
        explanation: key.explanation,
        worked: [],
        mistakes: [],
      });
    }
  }
  return out;
}
