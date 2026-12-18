export type BoardSlug =
  | "caie"
  | "edexcel"
  | "aqa"
  | "ocr"
  | "ib"
  | "wjec"
  | "ccea"
  | "sqa";

export interface ExamBoardCandidate {
  readonly slug: BoardSlug;
  readonly code: string;
  readonly name: string;
  readonly region: string;
  readonly qualifications: readonly string[];
  readonly sampleCodes: readonly string[];
  readonly seriesPattern: string;
  readonly legacyStatus: "Existing CAIE core" | "Candidate multi-board expansion";
}

export const DEFAULT_BOARD_SLUG: BoardSlug = "caie";
export const BOARD_STORAGE_KEY = "pc_selected_board";

/**
 * Candidate exam boards identified in Phase 0 discovery (PHASE_0_DISCOVERY_PLAN.md).
 * Prototype candidates only — final launch board coverage requires owner confirmation.
 */
export const EXAM_BOARDS: readonly ExamBoardCandidate[] = [
  {
    slug: "caie",
    code: "CAIE",
    name: "Cambridge Assessment International Education",
    region: "International",
    qualifications: ["IGCSE", "O Level", "AS & A Level", "Pre-U"],
    sampleCodes: ["0580", "0610", "0625", "9709"],
    seriesPattern: "February March · May June · October November",
    legacyStatus: "Existing CAIE core",
  },
  {
    slug: "edexcel",
    code: "Edexcel",
    name: "Pearson Edexcel",
    region: "UK & International",
    qualifications: ["GCSE", "International GCSE", "A Level", "International A Level"],
    sampleCodes: ["4BI1", "4MA1", "1MA1", "9MA0"],
    seriesPattern: "January · May June · October November",
    legacyStatus: "Candidate multi-board expansion",
  },
  {
    slug: "aqa",
    code: "AQA",
    name: "Assessment and Qualifications Alliance",
    region: "England, Wales & NI",
    qualifications: ["GCSE", "AS & A Level"],
    sampleCodes: ["8461", "8300", "7402", "7408"],
    seriesPattern: "May June · November",
    legacyStatus: "Candidate multi-board expansion",
  },
  {
    slug: "ocr",
    code: "OCR",
    name: "Oxford, Cambridge and RSA Examinations",
    region: "United Kingdom",
    qualifications: ["GCSE", "AS & A Level"],
    sampleCodes: ["J247", "J560", "H420", "H556"],
    seriesPattern: "May June",
    legacyStatus: "Candidate multi-board expansion",
  },
  {
    slug: "ib",
    code: "IB",
    name: "International Baccalaureate",
    region: "International",
    qualifications: ["Diploma Programme (SL / HL)", "MYP"],
    sampleCodes: ["AA HL", "AI SL", "BIO HL", "PHY HL"],
    seriesPattern: "May · November",
    legacyStatus: "Candidate multi-board expansion",
  },
  {
    slug: "wjec",
    code: "WJEC",
    name: "WJEC / Eduqas",
    region: "Wales & England",
    qualifications: ["GCSE", "AS & A Level"],
    sampleCodes: ["3300", "3400", "1400"],
    seriesPattern: "Summer · Winter",
    legacyStatus: "Candidate multi-board expansion",
  },
  {
    slug: "ccea",
    code: "CCEA",
    name: "Council for the Curriculum, Examinations & Assessment",
    region: "Northern Ireland",
    qualifications: ["GCSE", "GCE AS & A Level"],
    sampleCodes: ["G101", "G601", "A111"],
    seriesPattern: "Summer · Winter",
    legacyStatus: "Candidate multi-board expansion",
  },
  {
    slug: "sqa",
    code: "SQA",
    name: "Scottish Qualifications Authority",
    region: "Scotland",
    qualifications: ["National 5", "Higher", "Advanced Higher"],
    sampleCodes: ["C847", "C807", "C857"],
    seriesPattern: "April May",
    legacyStatus: "Candidate multi-board expansion",
  },
] as const;

/** Board slugs in display order, for keyboard navigation across board pickers. */
export const BOARD_SLUGS: readonly BoardSlug[] = EXAM_BOARDS.map((b) => b.slug);

export function isBoardSlug(value: unknown): value is BoardSlug {
  return typeof value === "string" && EXAM_BOARDS.some((b) => b.slug === value);
}

export function getBoardBySlug(slug: BoardSlug): ExamBoardCandidate {
  return EXAM_BOARDS.find((b) => b.slug === slug) ?? EXAM_BOARDS[0]!;
}
