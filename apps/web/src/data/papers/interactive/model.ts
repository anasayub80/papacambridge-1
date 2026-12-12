import type { AnswerLine, ContentBlock, PartScheme, QuestionKind } from "../../learning/model";
import type { McqOption } from "../../mcq/model";

/*
 * Interactive past papers (owner decision 12 Dec 2026, option B; PRODUCT §2): a written paper
 * retyped as typed content, so a student answers under each part, checks the part against its typed
 * mark scheme and marks it themselves. The original PDF stays one click away.
 *
 * A paper keeps its own numbering and layout: questions with shared material (`intro`), then parts,
 * each with its marks, the topic it tests and one or more answer boxes as printed on the paper.
 * Every box reuses the 1B.4 answer types (a number or expression on one line, a few lines of text,
 * a longer answer, or a choice), so the same answer field and marking rules serve topical
 * questions, mocks and papers.
 *
 * The prototype has one paper: the SYNTHETIC sample paper PapaCambridge wrote for the reader
 * (`scripts/generate-sample-pdfs.mjs`, "sample-maths-qp"). Retyping a board's real paper is
 * reproduction and needs permission first (PRODUCT §2).
 */

/** One answer box on the paper. */
export interface PaperField {
  /** Unique within its part; "" for a part's only box. Stored answers use "<part>" or "<part>.<id>". */
  readonly id: string;
  /** "numeric" is one line (a number or a short expression); "text" and "long-text" are boxes of lines. */
  readonly response: "numeric" | "text" | "long-text" | "choice";
  /** As printed on the answer line: "x =", "AC =", a unit after the box, "$" before it. */
  readonly answerLine?: AnswerLine;
  /** Lines for a text box. */
  readonly lines?: number;
  readonly options?: readonly McqOption[];
  /** A visible caption above the box when a part has several ("(i) Red, then red"). */
  readonly caption?: string;
}

export interface PaperPart {
  /** "1a" (unique in the paper; "7" for a question with no lettered parts). */
  readonly id: string;
  /** "(a)", or "" when the question has a single unlettered part. */
  readonly label: string;
  readonly marks: number;
  readonly kind: Exclude<QuestionKind, "mcq">;
  /** Sample syllabus tags ("maths.number" and "maths.number.standard-form"). */
  readonly topicId: string;
  readonly subtopicId: string;
  readonly stem: readonly ContentBlock[];
  /** Lines of working space above the answer ("Show your working"); 0 for none. */
  readonly working: number;
  readonly fields: readonly PaperField[];
}

export interface PaperQuestion {
  /** "q3". */
  readonly id: string;
  readonly number: number;
  /** Shared material printed before the parts (text, tables, figures). */
  readonly intro: readonly ContentBlock[];
  /** The intro's figure can be drawn on as working (pen and eraser; the strokes stay with the figure). */
  readonly drawOn?: { readonly hint: string };
  readonly parts: readonly PaperPart[];
}

export interface InteractivePaper {
  /** "caie/igcse/mathematics-0580/2025-mj-42": the subject key and the listing's paper slug. */
  readonly id: string;
  readonly version: string;
  readonly subjectKey: string;
  readonly syllabusVersion: string;
  /** The listing's paper slug ("2025-mj-42"). */
  readonly item: string;
  /** "Mathematics sample paper": what the page calls it (never a board's paper name). */
  readonly title: string;
  /** "Time: 1 hour (sample)". The prototype never times a paper. */
  readonly timeNote: string;
  readonly calculatorNote: string;
  readonly instructions: readonly string[];
  readonly totalMarks: number;
  readonly questions: readonly PaperQuestion[];
  /** Where the typed paper came from and who checked it (nobody yet: it is a prototype draft). */
  readonly transcription: {
    readonly source: string;
    /** Null until a second person proofreads it against the PDF (never in the prototype). */
    readonly proofreadBy: null;
  };
}

/** The typed mark scheme: one `PartScheme` per part (its `partId` is the part's id), loaded on Check. */
export interface PaperScheme {
  readonly paperId: string;
  readonly version: string;
  readonly parts: readonly PartScheme[];
  /** Guidance shared by every part (what M, A and B marks mean). */
  readonly notes: readonly string[];
}

/** The key an answer box is stored under: the part ("1a") or the part and box ("7.y"). */
export function fieldKey(part: Pick<PaperPart, "id">, field: Pick<PaperField, "id">): string {
  return field.id ? `${part.id}.${field.id}` : part.id;
}

/** The key the working space of a part is stored under. */
export const workingKey = (part: Pick<PaperPart, "id">) => `${part.id}.working`;

/** "Question 1(a)" · "Question 7". */
export function partName(question: Pick<PaperQuestion, "number">, part: Pick<PaperPart, "label">): string {
  return `Question ${question.number}${part.label}`;
}

/** Every part, in paper order, with its question. */
export function partsOf(paper: Pick<InteractivePaper, "questions">): { question: PaperQuestion; part: PaperPart }[] {
  return paper.questions.flatMap((question) => question.parts.map((part) => ({ question, part })));
}

export function paperMarks(paper: Pick<InteractivePaper, "questions">): number {
  return partsOf(paper).reduce((sum, { part }) => sum + part.marks, 0);
}
