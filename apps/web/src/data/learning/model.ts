import type { Block, FigureSpec, Inline, MathNode, McqOption, TopicTag } from "../mcq/model";

/*
 * Topic learning content model (Phase 1B.4): revision notes, topical questions with their mark
 * schemes, and flashcard decks. One set of content blocks serves all three, extending the 1B.3 MCQ
 * blocks (paragraphs, maths, tables, lists, figures) rather than a second renderer. Everything is
 * plain, serialisable data: no HTML strings, so nothing can execute.
 *
 * Every item records the subject, the syllabus version and the stable topic and subtopic ids from
 * `data/syllabus.ts`, plus a content version, so progress, saved items and attempts survive a
 * content update and know which version they were made against. The editorial fields are ready
 * for the Phase 1C admin workflow (authors, reviewers, rights, versioned publishing); in the
 * prototype every item is original synthetic content with no author, reviewer or publication date,
 * and pages say so.
 */

export type { Inline, MathNode } from "../mcq/model";

/* ---------- Content blocks ---------- */

export type CalloutKind = "key" | "tip" | "mistake" | "fact";

export interface WorkedStep {
  /** "Write the equation", "Substitute", … */
  readonly label: string;
  readonly c?: readonly Inline[];
  /** A displayed line of working, with its spoken form. */
  readonly m?: readonly MathNode[];
  readonly speak?: string;
}

export type ContentBlock =
  | Block
  | { readonly t: "ul"; readonly items: readonly (readonly Inline[])[] }
  | { readonly t: "def"; readonly term: string; readonly c: readonly Inline[] }
  | { readonly t: "callout"; readonly kind: CalloutKind; readonly title?: string; readonly c: readonly ContentBlock[] }
  | {
      readonly t: "worked";
      readonly title: string;
      readonly problem: readonly Inline[];
      readonly steps: readonly WorkedStep[];
      readonly answer: readonly Inline[];
    }
  | {
      /** A raster image (a rights-cleared photo or scan in production). Width and height keep its space. */
      readonly t: "image";
      readonly src: string;
      readonly width: number;
      readonly height: number;
      readonly alt: string;
      readonly caption?: string;
    };

/* ---------- Editorial and rights (Phase 1C admin) ---------- */

export interface Editorial {
  /** "synthetic": written for the prototype, never reviewed. Production adds "draft" | "in-review" | "published". */
  readonly status: "synthetic";
  /** Real people only, once content is written and reviewed. Always null in the prototype. */
  readonly author: null;
  readonly reviewer: null;
  readonly publishedAt: null;
  readonly rights: "original-synthetic";
}

export const SYNTHETIC: Editorial = { status: "synthetic", author: null, reviewer: null, publishedAt: null, rights: "original-synthetic" };

/** The version every prototype item was written against. */
export const LEARNING_CONTENT_VERSION = "sample-1";

/** What every learning item is attached to. */
export interface ContentRef {
  readonly subjectKey: string;
  readonly syllabusVersion: string;
  readonly topicId: string;
}

/* ---------- Revision notes ---------- */

export interface NoteSection {
  /** Anchor id on the page and in reading records ("speed-and-velocity"). */
  readonly id: string;
  /** The syllabus subtopic this section covers. */
  readonly subtopicId: string;
  readonly title: string;
  /** Approximate reading time, in minutes (shown as a guide only). */
  readonly minutes: number;
  readonly blocks: readonly ContentBlock[];
}

/**
 * A topic video for the note (Phase 1B.6). `null` until a real, rights-cleared recording exists:
 * the note then shows a compact planned row, never an empty player.
 */
export interface NoteVideo {
  readonly src: string;
  readonly poster: string;
  readonly captions: string;
  readonly durationSeconds: number;
}

export interface RevisionNote extends ContentRef {
  /** "note:caie/igcse/physics-0625:physics.motion" */
  readonly id: string;
  readonly version: string;
  readonly title: string;
  readonly intro: readonly Inline[];
  readonly objectives: readonly (readonly Inline[])[];
  readonly sections: readonly NoteSection[];
  readonly summary: readonly (readonly Inline[])[];
  /** Other topics worth reading next, by syllabus topic id (resolved to links by the page). */
  readonly related: readonly { readonly topicId: string; readonly why: string }[];
  readonly video: NoteVideo | null;
  readonly editorial: Editorial;
}

/* ---------- Flashcards ---------- */

export type FlashcardKind = "definition" | "qa" | "formula" | "diagram" | "image" | "fact";

export interface FlashcardFace {
  readonly c: readonly Inline[];
  readonly math?: { readonly c: readonly MathNode[]; readonly speak: string };
  readonly figure?: { readonly fig: FigureSpec; readonly alt: string };
}

export interface Flashcard {
  /** "fc:physics.motion:speed"; demo decks carry the subject: "fc:caie/o-level/physics-5054:physics.motion:speed". */
  readonly id: string;
  readonly version: string;
  readonly kind: FlashcardKind;
  readonly topicId: string;
  readonly subtopicId: string;
  readonly front: FlashcardFace;
  readonly back: FlashcardFace;
  /** The note section that explains it, where the topic has a written note (demo decks have none). */
  readonly noteSection?: string;
}

export interface FlashcardDeck extends ContentRef {
  /** "deck:caie/igcse/physics-0625:physics.motion" */
  readonly id: string;
  readonly version: string;
  readonly title: string;
  readonly cards: readonly Flashcard[];
  readonly editorial: Editorial;
}

/* ---------- Topical questions ---------- */

/** What kind of question it is, for filters and labels. Subjects offer only the kinds they have. */
export type QuestionKind = "mcq" | "short" | "structured" | "calculation" | "extended";

/** How a part is answered. */
export type ResponseKind = "choice" | "text" | "long-text" | "numeric" | "drawing";

export interface AnswerLine {
  /** "speed": printed before the box, as on an exam answer line. */
  readonly label?: string;
  /** "m/s": printed after the box. */
  readonly unit?: string;
  /** Printed before the box instead of a label ("×" for a magnification). */
  readonly prefix?: string;
}

export interface QuestionPart {
  /** "a", "b-i" */
  readonly id: string;
  /** "(a)", "(b)(i)"; empty for a one-part question. */
  readonly label: string;
  readonly stem: readonly ContentBlock[];
  readonly marks: number;
  readonly response: ResponseKind;
  readonly answerLine?: AnswerLine;
  /** Choice parts: the options, as in the MCQ solver. */
  readonly options?: readonly McqOption[];
  readonly optionLayout?: "list" | "grid" | "table";
  readonly optionHead?: readonly string[];
  /** Rows the written answer box starts with (a guide to the expected length). */
  readonly lines?: number;
}

export type MarkingMethod = "auto" | "self";

/** Where the question comes from. In the prototype: original synthetic questions, filed under a synthetic sample paper. */
export interface QuestionSource {
  readonly kind: "synthetic";
  /** Sample past-paper slug in the subject's listing ("2025-mj-42"); the reader opens that sample PDF. */
  readonly samplePaper: string;
  readonly number: number;
  /** The sample PDF never contains this question; pages say so. */
  readonly inPdf: false;
}

export interface TopicQuestion extends ContentRef {
  /** Written questions: "tq:physics.motion:02". Multiple-choice questions keep their MCQ bank id. */
  readonly id: string;
  readonly version: string;
  readonly topic: TopicTag;
  readonly kind: QuestionKind;
  /** The board's component ("4"), with its name ("Theory"). */
  readonly paper: { readonly paper: string; readonly name: string };
  readonly year: number;
  /** Board session id ("mj") and label ("May June"). */
  readonly session: { readonly id: string; readonly label: string };
  readonly source: QuestionSource | { readonly kind: "mcq-bank"; readonly paperId: string; readonly identifier: string; readonly number: number };
  /** Only explicitly synthetic ratings: nothing claims a verified difficulty. */
  readonly difficulty: { readonly level: 1 | 2 | 3; readonly basis: "synthetic" } | null;
  readonly calculator: boolean;
  readonly stimulusId?: string;
  /** Context before the parts (may be empty). */
  readonly intro: readonly ContentBlock[];
  readonly parts: readonly QuestionPart[];
  /** "auto": marked by the deterministic key (multiple choice). "self": the student marks it against the scheme. */
  readonly marking: MarkingMethod;
  readonly editorial: Editorial;
}

export interface QuestionStimulus {
  readonly id: string;
  /** "Use this information to answer questions 2 and 3." */
  readonly intro: string;
  readonly blocks: readonly ContentBlock[];
}

/* ---------- Mark schemes (loaded only when the student reviews an answer) ---------- */

export interface MarkPoint {
  readonly id: string;
  readonly marks: number;
  readonly c: readonly Inline[];
  /** Accepted alternatives. */
  readonly accept?: readonly (readonly Inline[])[];
  /** Answers that don't earn the point. */
  readonly reject?: readonly (readonly Inline[])[];
}

export interface PartScheme {
  readonly partId: string;
  /** The part's marks: an award never exceeds it. */
  readonly max: number;
  readonly points: readonly MarkPoint[];
  /** "Any 3 from": there are more points than marks. */
  readonly anyOf?: number;
  /** The expected answer in brief. */
  readonly answer?: readonly Inline[];
  /** Choice parts: the correct option. */
  readonly correct?: string;
}

export interface QuestionScheme {
  readonly questionId: string;
  readonly version: string;
  readonly parts: readonly PartScheme[];
  readonly explanation: readonly ContentBlock[];
  readonly worked: readonly ContentBlock[];
  readonly mistakes: readonly (readonly Inline[])[];
  /** A short written hint (reviewed content, not AI). */
  readonly hint?: readonly Inline[];
}

/** Total marks of a question. */
export function questionMarks(question: Pick<TopicQuestion, "parts">): number {
  return question.parts.reduce((sum, part) => sum + part.marks, 0);
}

/** Display names for question kinds. */
export const QUESTION_KIND_LABELS: Readonly<Record<QuestionKind, string>> = {
  mcq: "Multiple choice",
  short: "Short answer",
  structured: "Structured",
  calculation: "Calculation",
  extended: "Extended response",
};

export const FLASHCARD_KIND_LABELS: Readonly<Record<FlashcardKind, string>> = {
  definition: "Definition",
  qa: "Question",
  formula: "Formula",
  diagram: "Diagram",
  image: "Image",
  fact: "Key fact",
};

export const DIFFICULTY_LABELS: Readonly<Record<1 | 2 | 3, string>> = { 1: "Easier", 2: "Medium", 3: "Harder" };
