import type { ContentBlock, Inline, RevisionNote } from "@/data/learning/model";

/*
 * Imported study content (real-content Batches B–F): what `scripts/content/import.mjs` writes to the
 * private content folder and `lib/content/store.ts` reads back. None of it is in Git or the public
 * folder. The app shows it only in local review mode (`lib/content/review.ts`).
 */

export const CONTENT_BUNDLE_SCHEMA = 1;

/** Where an imported item came from and what is known about its rights and review. */
export interface ImportedEditorial {
  readonly status: "imported";
  readonly source: { readonly file: string; readonly sha256: string };
  /** Who the owner says holds the rights ("PapaCambridge (owner-stated, 12 Dec 2026)"). */
  readonly owner: string;
  /** Third-party material the item may contain, as flagged for the owner; null when none is known. */
  readonly thirdParty: string | null;
  /** "needs-educational-review" until a teacher has checked it. */
  readonly review: string;
  /** Problems found while importing and inventorying, for the reviewer. */
  readonly issues: readonly string[];
}

/** A revision note in the app's note format, with its source and review state. */
export interface ImportedNote extends Omit<RevisionNote, "editorial"> {
  /** The syllabus line as the source gives it (not checked against an official syllabus). */
  readonly sourceTopic: string | null;
  readonly tier: string | null;
  readonly editorial: ImportedEditorial;
}

/* ---------- Solved answers (topical and yearly) ---------- */

export interface SolvedGuideline {
  readonly title: readonly Inline[];
  readonly marks: number | null;
  readonly points: readonly (readonly Inline[])[];
}

export interface SolvedPart {
  /** "1-a", "16-b-ii": a stable anchor. */
  readonly id: string;
  /** "1(a)", "16(b)(ii)". */
  readonly label: string;
  readonly marks: number | null;
  /** The question's source line as written ("May/June 2026 2026 P1 V1 · Page 3"), topical sets only. */
  readonly source: string | null;
  readonly answer: readonly ContentBlock[];
  readonly guidelines: readonly SolvedGuideline[];
  readonly mistakes: readonly (readonly Inline[])[];
}

export interface SolvedSet {
  readonly id: string;
  readonly kind: "topical" | "yearly";
  readonly version: string;
  readonly subjectKey: string;
  readonly title: string;
  readonly topic: string | null;
  readonly topicPath: string | null;
  readonly paper: { readonly code: string | null; readonly session: string | null } | null;
  /** The source holds answers only: the question text is not part of it. */
  readonly questionText: false;
  readonly totalMarks: number;
  readonly parts: readonly SolvedPart[];
  readonly editorial: ImportedEditorial;
}

/* ---------- Paper packs (predicted and practice papers, from PDFs) ---------- */

/** One cropped region of a page, served by the review route. */
export interface PaperCrop {
  readonly src: string;
  readonly width: number;
  readonly height: number;
}

export interface PaperQuestion {
  /** "s1-q13": section and question number. */
  readonly id: string;
  readonly number: number;
  /** Marks printed with the question and in its mark scheme, read from the page. */
  readonly marks: number | null;
  readonly markSchemeMarks: number | null;
  readonly topic: string | null;
  /** Reviewer notes from the page-by-page inventory. */
  readonly notes: readonly string[];
  /** The question as it appears in the source, one image per page it covers. */
  readonly question: readonly PaperCrop[];
  readonly markScheme: readonly PaperCrop[];
}

export interface PaperSection {
  /** "Main paper", or the source's own heading ("Other Questions for extra practice"). */
  readonly title: string;
  readonly questions: readonly PaperQuestion[];
}

export interface PaperDocument {
  readonly id: string;
  /** The cover's title ("Mathematics (0580) Guess Paper 1"). */
  readonly title: string;
  /** The file's name ("Guess Paper 1"). */
  readonly label: string;
  /** The paper number in the file name ("1"): not stated as a 0580 component. */
  readonly paper: string;
  readonly pages: number;
  readonly calculatorLine: string | null;
  readonly componentByMarks: string;
  readonly sections: readonly PaperSection[];
  readonly editorial: ImportedEditorial;
}

export interface PaperPack {
  readonly id: string;
  readonly kind: "predicted" | "practice";
  /** The storefront product this pack belongs to. */
  readonly productSlug: string;
  readonly title: string;
  readonly papers: readonly PaperDocument[];
}

export interface ContentBundle {
  readonly schema: typeof CONTENT_BUNDLE_SCHEMA;
  /** "caie/igcse/mathematics-0580" */
  readonly subjectKey: string;
  readonly board: string;
  readonly qualification: string;
  readonly subject: string;
  readonly generatedAt: string;
  readonly notes: readonly ImportedNote[];
  readonly solved: readonly SolvedSet[];
  readonly packs: readonly PaperPack[];
}

/** Marks in a paper section, from the question pages. */
export function sectionMarks(section: PaperSection): number {
  return section.questions.reduce((sum, q) => sum + (q.marks ?? 0), 0);
}
