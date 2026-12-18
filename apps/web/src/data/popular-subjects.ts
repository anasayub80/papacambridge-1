import type { BoardSlug } from "./boards";

/*
 * Popular subjects, shown first in the plans page's subject list under "Popular Subjects", the rest under
 * "Other Subjects" (owner brief "Checkout Flow & Predicted Papers", 18 Dec 2026: "data-driven and manageable in the
 * future rather than hardcoded into the UI").
 *
 * PROVISIONAL (18 Dec 2026): PapaCambridge holds no sales, traffic or enrolment figures, so this is not a ranking.
 * Each list names the widely taken core subjects of a board's qualification (mathematics, the sciences, computer
 * science, economics, business, accounting and English, where the board offers them), each by its curriculum slug
 * in `data/curriculum.ts`, in the order shown. The owner or Basit should confirm or replace every list; changing one
 * changes only this file. A slug the curriculum no longer holds is skipped, never shown (`test/popular-subjects`
 * checks every one), and a qualification with no list shows its subjects as one list, as before.
 *
 * Keyed by board, then the curriculum qualification a plan level covers (CAIE's AS Level, A Level and Both AS & A
 * Level all use "as-a-level").
 */
export const POPULAR_SUBJECTS: Readonly<Partial<Record<BoardSlug, Readonly<Record<string, readonly string[]>>>>> = {
  caie: {
    "o-level": [
      "mathematics-syllabus-d-4024",
      "additional-mathematics-4037",
      "physics-5054",
      "chemistry-5070",
      "biology-5090",
      "computer-science-2210",
      "economics-2281",
      "business-studies-7115",
      "accounting-7707",
      "english-language-1123",
    ],
    igcse: [
      "mathematics-0580",
      "additional-mathematics-0606",
      "physics-0625",
      "chemistry-0620",
      "biology-0610",
      "computer-science-0478",
      "economics-0455",
      "business-studies-0450",
      "accounting-0452",
      "first-language-english-0500",
      "english-as-a-second-language-0510",
    ],
    "as-a-level": [
      "mathematics-9709",
      "further-mathematics-9231",
      "physics-9702",
      "chemistry-9701",
      "biology-9700",
      "computer-science-9618",
      "economics-9708",
      "business-9609",
      "accounting-9706",
      "english-language-9093",
      "psychology-9990",
    ],
  },
  edexcel: {
    gcse: ["mathematics-1ma1", "physics-1ph0", "chemistry-1ch0", "biology-1bi0", "combined-science-1sc0", "computer-science-1cp2", "business-1bs0", "english-language-1en0"],
    "international-gcse": [
      "mathematics-a-4ma1",
      "physics-4ph1",
      "chemistry-4ch1",
      "biology-4bi1",
      "computer-science-4cp0",
      "economics-4ec1",
      "business-4bs1",
      "accounting-4ac1",
      "english-language-b-4eb1",
    ],
    "a-level": ["mathematics-9ma0", "physics-9ph0", "chemistry-9ch0", "biology-a-salters-nuffield-9bn0", "economics-a-9ec0", "business-9bs0", "psychology-9ps0", "english-language-9en0"],
    "international-a-level": ["mathematics-yma01", "physics-yph11", "chemistry-ych11", "biology-ybi11", "economics-yec11", "business-ybs11", "accounting-yac11", "psychology-yps01"],
  },
  aqa: {
    gcse: ["mathematics-8300", "physics-8463", "chemistry-8462", "biology-8461", "combined-science-trilogy-8464", "computer-science-8525", "business-8132", "english-language-8700"],
    "as-a-level": ["mathematics-7357", "further-mathematics-7367", "physics-7408", "chemistry-7405", "biology-7402", "computer-science-7517", "economics-7136", "psychology-7182"],
  },
  ocr: {
    gcse: [
      "mathematics-j560",
      "physics-a-gateway-science-j249",
      "chemistry-a-gateway-science-j248",
      "biology-a-gateway-science-j247",
      "combined-science-a-gateway-science-j250",
      "computer-science-j277",
      "business-j204",
      "english-language-j351",
    ],
    "as-a-level": ["mathematics-a-h240", "further-mathematics-a-h245", "physics-a-h556", "chemistry-a-h432", "biology-a-h420", "computer-science-h446", "economics-h460", "psychology-h567"],
  },
  ib: {
    dp: ["mathematics-analysis-and-approaches", "mathematics-applications-and-interpretation", "physics", "chemistry", "biology", "computer-science", "economics", "business-management"],
  },
  wjec: {
    gcse: ["mathematics", "physics", "chemistry", "biology", "science-double-award", "computer-science", "business", "english-language"],
    "as-a-level": ["mathematics", "further-mathematics", "physics", "chemistry", "biology", "computer-science", "economics", "business"],
  },
  ccea: {
    gcse: ["mathematics", "further-mathematics", "physics", "chemistry", "biology", "science-double-award", "business-studies", "english-language"],
    "as-a-level": ["mathematics", "further-mathematics", "physics", "chemistry", "biology", "economics", "business-studies", "english-literature"],
  },
  sqa: {
    "national-5": ["mathematics", "applications-of-mathematics", "physics", "chemistry", "biology", "computing-science", "business-management", "english"],
    higher: ["mathematics", "applications-of-mathematics", "physics", "chemistry", "biology", "computing-science", "business-management", "english"],
    "advanced-higher": ["mathematics", "physics", "chemistry", "biology", "computing-science", "economics", "business-management", "english"],
  },
};

/** The popular subjects' curriculum slugs for a board's qualification, in the order shown; none where no list is held. */
export function popularSubjectIds(board: BoardSlug, qualification: string): readonly string[] {
  return POPULAR_SUBJECTS[board]?.[qualification] ?? [];
}
