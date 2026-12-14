import type { InteractivePaper, PaperScheme } from "./model";

/*
 * Which listed papers can be answered online (option B prototype), kept apart from their content
 * so the paper listing and the reader can link to them without loading a whole paper. One paper
 * today: PapaCambridge's synthetic mathematics sample, as listed for 0580 May/June 2025 Paper 42.
 */

export interface InteractivePaperEntry {
  readonly id: string;
  readonly subjectKey: string;
  /** The listing's paper slug. */
  readonly item: string;
  /** The listed paper it is (checked against the listing in tests): what a purchase must cover for AI marking. */
  readonly year: number;
  /** The paper number ("Paper 4"). */
  readonly paper: number;
  /** The variant, or null where the board has none. */
  readonly variant: number | null;
  /** "May/June 2025 · Paper 4 · Variant 2": the series and the heading the paper listing gives it. */
  readonly label: string;
}

export const INTERACTIVE_PAPERS: readonly InteractivePaperEntry[] = [
  {
    id: "caie/igcse/mathematics-0580/2025-mj-42",
    subjectKey: "caie/igcse/mathematics-0580",
    item: "2025-mj-42",
    year: 2025,
    paper: 4,
    variant: 2,
    label: "May/June 2025 · Paper 4 · Variant 2",
  },
];

export function hasInteractivePaper(subjectKey: string, item: string): boolean {
  return INTERACTIVE_PAPERS.some((entry) => entry.subjectKey === subjectKey && entry.item === item);
}

/** The paper's typed content (server pages; the client receives it as props). */
export async function loadInteractivePaper(subjectKey: string, item: string): Promise<InteractivePaper | null> {
  if (!hasInteractivePaper(subjectKey, item)) return null;
  const { MATHS_SAMPLE_PAPER } = await import("./maths-sample-paper");
  return MATHS_SAMPLE_PAPER.subjectKey === subjectKey && MATHS_SAMPLE_PAPER.item === item ? MATHS_SAMPLE_PAPER : null;
}

/** The typed mark scheme, loaded only when the student first checks a part. */
export async function loadPaperScheme(paperId: string): Promise<PaperScheme | null> {
  const { MATHS_SAMPLE_SCHEME } = await import("./maths-sample-scheme");
  return MATHS_SAMPLE_SCHEME.paperId === paperId ? MATHS_SAMPLE_SCHEME : null;
}
