/*
 * Which subjects have flashcard decks, without the decks (client-safe: global search reads it).
 * `flashcards-discovery.test.tsx` checks it against the registry, so the two never drift.
 *
 * - The 1B.4 sample decks (Physics 0625 and Biology 0610) ship in every build, as approved.
 * - The demo decks (owner brief, 17 Dec 2026: the brief's twelve CAIE subjects) are synthetic review
 *   content: they load only outside a default production build, written as the literal check below so
 *   the minifier drops them there (`data/learning/demo/index.ts` uses the same check).
 */

export const CORE_FLASHCARD_SUBJECTS: readonly string[] = ["caie/igcse/physics-0625", "caie/igcse/biology-0610"];

/** The brief's subjects, all in the catalogue (checked 17 Dec 2026), in its order: IGCSE, O Level, AS & A Level. */
export const DEMO_FLASHCARD_SUBJECTS: readonly string[] = [
  "caie/igcse/mathematics-0580",
  "caie/igcse/biology-0610",
  "caie/igcse/chemistry-0620",
  "caie/igcse/physics-0625",
  "caie/o-level/mathematics-syllabus-d-4024",
  "caie/o-level/biology-5090",
  "caie/o-level/chemistry-5070",
  "caie/o-level/physics-5054",
  "caie/as-a-level/mathematics-9709",
  "caie/as-a-level/biology-9700",
  "caie/as-a-level/chemistry-9701",
  "caie/as-a-level/physics-9702",
];

/** Subject keys with at least one deck in this build. */
export function flashcardSubjectKeys(): readonly string[] {
  if (process.env.NODE_ENV !== "production" || process.env.PC_FIXTURES === "1") {
    return [...new Set([...DEMO_FLASHCARD_SUBJECTS, ...CORE_FLASHCARD_SUBJECTS])];
  }
  return CORE_FLASHCARD_SUBJECTS;
}
