/*
 * The MCQ content model (Phase 1B.3). Small, typed and serialisable, so the same shapes serve the
 * prototype's generated sample papers and, later, verified question crops from rights-cleared
 * papers prepared in the admin workflow (Phase 1C): segmentation, crop boxes, answer-key
 * verification, topic tags, alt text, human review and versioned publishing.
 *
 * Kept apart, on purpose:
 * - Paper metadata (`McqPaperMeta`): what a paper is and how it is sat (conditions, timing, marks).
 * - Question presentation (`McqQuestion`, `McqStimulus`): what a student sees. No answer key.
 * - Answer keys and explanations (`McqKey`): only the marking adapter (`marking-adapter.ts`)
 *   returns them, and the solver asks for them only when a practice answer is checked or a paper is
 *   submitted. In production they stay on the server until release (BLUEPRINT §3); a browser-side
 *   prototype cannot hide them from someone inspecting it, and nothing here claims otherwise.
 * - Topic associations (`TopicTag`): the shared syllabus-topic ids from `data/syllabus.ts`.
 * - Source references (`SourceRef`): where the question sits in the original paper.
 * - Attempts, marking, results and interface preferences live in `lib/mcq/`.
 */

/* ---------- Mathematical expressions ---------- */

/**
 * A tiny math tree: runs of text, italic variables, superscripts, subscripts, fractions, roots
 * (with an optional index, e.g. a cube root), accents over a run (a vector arrow, a recurring-decimal
 * dot, a bar) and stacked rows without a fraction line (a column vector inside its brackets).
 */
export type MathNode =
  | string
  | { readonly v: string }
  | { readonly sup: readonly MathNode[] }
  | { readonly sub: readonly MathNode[] }
  | { readonly frac: readonly [readonly MathNode[], readonly MathNode[]] }
  | { readonly sqrt: readonly MathNode[]; readonly index?: readonly MathNode[] }
  | { readonly over: readonly MathNode[]; readonly accent: MathAccent }
  | { readonly stack: readonly (readonly MathNode[])[] };

export type MathAccent = "vector" | "dot" | "bar" | "hat";

/* ---------- Inline content and blocks ---------- */

export type Inline = string | { readonly b: string } | { readonly i: string } | { readonly m: readonly MathNode[] };

export interface GraphSeries {
  /** Points in axis units. */
  readonly points: readonly (readonly [number, number])[];
  /** "line" joins points with straight segments; "smooth" draws a curve through them. */
  readonly style?: "line" | "smooth";
  /** Printed beside the series' last point ("y = x − 1"); figures with several series name each. */
  readonly label?: string;
  /** Where the label starts, in axis units, when the last point would put it across another line. */
  readonly labelAt?: readonly [number, number];
}

export interface GraphAxis {
  readonly label: string;
  readonly max: number;
  readonly step: number;
  /** Lowest value (default 0). Below 0, the axis crosses the other at 0, as on squared paper. */
  readonly min?: number;
  /** Numbers every `labelStep` (default every grid line). */
  readonly labelStep?: number;
}

/** Figures are drawn from data in the theme's text colour, never inverted, so meaning never changes. */
export type FigureSpec =
  | {
      readonly kind: "graph";
      readonly x: GraphAxis;
      readonly y: GraphAxis;
      readonly series: readonly GraphSeries[];
      /** Small sketches (answer options) hide numbers and grid. */
      readonly sketch?: boolean;
      /** Taller plot area for axes with many units (viewBox height; default 230). */
      readonly tall?: boolean;
    }
  | {
      /** A right-angled triangle: the right angle at the second vertex, base then height. */
      readonly kind: "right-triangle";
      /** Vertex letters: bottom left, the right angle (bottom right), top right. */
      readonly vertices: readonly [string, string, string];
      readonly base: string;
      readonly height: string;
      /** A marked angle at the first vertex ("x°"). */
      readonly angle?: string;
    }
  | {
      /** A two-stage probability tree; a branch whose `p` is null is printed as a numbered blank. */
      readonly kind: "tree";
      readonly first: readonly TreeBranch[];
      /** The second stage after each first branch, in order. */
      readonly second: readonly (readonly TreeBranch[])[];
      /** Stage headings ("First counter", "Second counter"). */
      readonly stages?: readonly [string, string];
    }
  | {
      readonly kind: "circuit";
      /** Cell or battery label, e.g. "6.0 V". */
      readonly supply: string;
      /** Resistor labels in series order, e.g. ["4.0 Ω", "8.0 Ω"]. */
      readonly resistors: readonly string[];
      readonly ammeter?: boolean;
    }
  | {
      readonly kind: "forces";
      /** Arrows on a block: newtons, negative to the left. */
      readonly forces: readonly number[];
    }
  | {
      readonly kind: "cell";
      readonly plant: boolean;
      /** Which structure each label letter points to. */
      readonly labels: readonly { readonly letter: string; readonly part: CellPart }[];
    }
  | {
      /** A rights-cleared crop of an original paper page (production), drawn at its own aspect ratio. */
      readonly kind: "crop";
      readonly src: string;
      readonly width: number;
      readonly height: number;
    };

export interface TreeBranch {
  readonly outcome: string;
  /** The probability as printed ("4/10"); null for a blank the student fills in. */
  readonly p: string | null;
  /** The blank's label ("(i)") when `p` is null. */
  readonly blank?: string;
}

export type CellPart = "nucleus" | "cytoplasm" | "membrane" | "wall" | "chloroplast" | "vacuole" | "mitochondrion";

export type Block =
  | { readonly t: "p"; readonly c: readonly Inline[] }
  | { readonly t: "math"; readonly c: readonly MathNode[]; readonly speak: string }
  | {
      readonly t: "table";
      readonly caption?: string;
      readonly head: readonly (readonly Inline[])[];
      readonly rows: readonly (readonly (readonly Inline[])[])[];
    }
  | { readonly t: "list"; readonly numbered: true; readonly items: readonly (readonly Inline[])[] }
  | {
      readonly t: "figure";
      readonly fig: FigureSpec;
      /** Accessible text alternative: what the figure shows, never the answer. */
      readonly alt: string;
      readonly caption?: string;
      /** Width share of the sheet (0–1); the height follows the figure's own aspect ratio. */
      readonly size?: number;
    };

/* ---------- Questions ---------- */

export interface McqOption {
  /** Option letter as printed: "A", "B", … (not always four). */
  readonly id: string;
  /** Text option, or the cells of a table row (`optionHead` names the columns). */
  readonly content?: readonly Inline[];
  readonly cells?: readonly (readonly Inline[])[];
  /** Image or diagram option. */
  readonly figure?: FigureSpec;
  readonly alt?: string;
}

export interface TopicTag {
  /** Stable ids shared with notes, videos, topical papers and progress ("physics.motion"). */
  readonly topicId: string;
  readonly subtopicId: string;
}

/** Where a question sits in the original paper: page and (production) crop region(s). */
export interface SourceRef {
  readonly doc: "qp";
  /** Zero-based page of the question paper. */
  readonly page: number;
  /** Crop boxes as page fractions; a question may span pages (production only). */
  readonly regions?: readonly { readonly page: number; readonly x: number; readonly y: number; readonly w: number; readonly h: number }[];
}

export interface McqQuestion {
  /** Globally unique and stable: `${paperId}#${number}`. */
  readonly id: string;
  readonly paperId: string;
  /** Number as printed on the paper. */
  readonly number: number;
  readonly marks: number;
  /** Shared material printed before it (e.g. one table for two questions). */
  readonly stimulusId?: string;
  readonly stem: readonly Block[];
  readonly options: readonly McqOption[];
  readonly optionLayout: "list" | "grid" | "table";
  readonly optionHead?: readonly string[];
  readonly topic: TopicTag;
  readonly source: SourceRef;
}

export interface McqStimulus {
  readonly id: string;
  /** "Use this information to answer questions 12 and 13." */
  readonly intro: string;
  readonly blocks: readonly Block[];
  readonly questions: readonly number[];
}

/** One paper's prepared questions: what the solver loads, with no keys. */
export interface McqPaperContent {
  readonly paperId: string;
  readonly contentVersion: string;
  readonly questions: readonly McqQuestion[];
  readonly stimuli: readonly McqStimulus[];
}

/* ---------- Keys and explanations (marking adapter only) ---------- */
/* Solution videos map to questions by these ids in `data/video/catalog.ts` (Phase 1B.6). */

export interface McqKey {
  readonly questionId: string;
  readonly correct: string;
  /** A reviewed written explanation (synthetic in the prototype, written for this synthetic question). */
  readonly explanation: readonly Block[];
}

/* ---------- Paper metadata ---------- */

export type McqFamily = "physics" | "biology";

export interface McqPaperMeta {
  /** `${board}/${qualification}/${subject}/${paperSlug}` */
  readonly id: string;
  readonly subjectKey: string;
  readonly board: string;
  readonly boardCode: string;
  readonly qualification: string;
  readonly qualificationName: string;
  readonly subject: string;
  readonly subjectName: string;
  readonly code: string;
  readonly family: McqFamily;
  readonly paperSlug: string;
  readonly year: number;
  readonly sessionId: string;
  readonly sessionLabel: string;
  readonly sessionTerm: string;
  readonly componentTerm: string;
  readonly variantTerm: string | null;
  readonly paper: string;
  readonly component: string;
  readonly variant: number | null;
  readonly tier: string | null;
  readonly title: string;
  /** "0625/22/M/J/25" */
  readonly identifier: string;
  readonly questionCount: number;
  readonly totalMarks: number;
  /** Sample duration for exam mode. */
  readonly minutes: number;
  readonly calculator: boolean;
  /** Spoken and shown conditions, e.g. "Calculator allowed". */
  readonly conditions: readonly string[];
  /** Exam-mode warnings, in seconds remaining. */
  readonly warnings: readonly number[];
  readonly contentVersion: string;
  /** Documents of the sample past paper (the reader opens them). */
  readonly docs: { readonly qp: McqDocRef | null; readonly ms: McqDocRef | null };
  /** Verified published thresholds would go here; null means no grade estimate is shown. */
  readonly gradeThresholds: GradeThresholds | null;
}

export interface McqDocRef {
  readonly available: boolean;
  readonly file: string;
  readonly label: string;
  readonly short: string;
  readonly href: string;
}

/** Published grade thresholds (never invented): minimum marks per grade, highest first. */
export interface GradeThresholds {
  readonly source: string;
  readonly verified: true;
  readonly grades: readonly { readonly grade: string; readonly min: number }[];
}

export const MCQ_CONTENT_VERSION = "sample-1";

/* ---------- Directory for cross-subject pages ---------- */

/** What history, mistakes and saved pages need to name subjects, papers and topics (no content). */
export interface McqDirectory {
  readonly subjects: readonly {
    readonly key: string;
    /** "Physics 0625". */
    readonly label: string;
    /** "CAIE IGCSE". */
    readonly context: string;
    readonly board: string;
    readonly qualification: string;
    readonly subject: string;
  }[];
  /** Paper id → "0625/22/M/J/25". */
  readonly papers: Readonly<Record<string, string>>;
  /** Topic and subtopic id → name, across subjects. */
  readonly topicNames: Readonly<Record<string, string>>;
}
