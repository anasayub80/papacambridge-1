/*
 * The annotation pages' live demonstration (Basic Annotation and Full Featured Annotation; owner
 * brief, 19 Dec 2026, Phase 5: "demonstrate highlighting, drawing and supported annotation tools").
 * The reader's own annotation toolbar and layer over a short SYNTHETIC sample: one exam-style question
 * and its mark scheme, written for this demonstration (not from any examination paper, board or
 * publisher). Marks are held in memory only (`memory/` keys in the annotation store), never in
 * session or local storage. Plain, serializable data, handed from the server to the client demo.
 */

export type AnnotationDemoSheetId = "qp" | "ms";

export interface AnnotationDemoPart {
  /** "(a)" */
  readonly label: string;
  readonly text: string;
  readonly marks: number;
  /** One ruled answer line each; a label ("A") is printed before its line. */
  readonly lines: readonly string[];
}

export interface AnnotationDemoSchemeRow {
  /** "1(a)" */
  readonly question: string;
  /** The creditworthy answer, one point per line. */
  readonly answer: readonly string[];
  readonly marks: number;
  /** The examiner's guidance for the row. */
  readonly guidance: string;
}

export interface AnnotationDemoSetup {
  /** The demo bar's title: "Science · Sample paper". */
  readonly title: string;
  /** Its second line: "Question paper and mark scheme · Annotate". */
  readonly detail: string;
  /** The two documents, as the reader names them. */
  readonly sheets: readonly { readonly id: AnnotationDemoSheetId; readonly label: string }[];
  /** The line printed at the top of each page. */
  readonly strip: string;
  readonly question: {
    readonly number: string;
    readonly stem: string;
    /** The figure's caption; the figure (a cell, a switch and a lamp, labelled A, B and C) is drawn by the demo. */
    readonly figure: string;
    /** The figure's description for assistive technology. */
    readonly figureAlt: string;
    readonly parts: readonly AnnotationDemoPart[];
  };
  readonly scheme: {
    readonly title: string;
    readonly rows: readonly AnnotationDemoSchemeRow[];
  };
}

/** The sample question and its mark scheme. Synthetic: written for this page. */
export function annotationDemoSetup(): AnnotationDemoSetup {
  const parts: readonly AnnotationDemoPart[] = [
    { label: "(a)", text: "Name the parts labelled A, B and C.", marks: 3, lines: ["A", "B", "C"] },
    { label: "(b)", text: "The switch is closed. State what happens to the lamp.", marks: 1, lines: [""] },
  ];
  return {
    title: "Science · Sample paper",
    detail: "Question paper and mark scheme · Annotate",
    sheets: [
      { id: "qp", label: "Question paper" },
      { id: "ms", label: "Mark scheme" },
    ],
    strip: "Synthetic sample · Not an examination paper",
    question: {
      number: "1",
      stem: "Figure 1 shows a simple circuit.",
      figure: "Figure 1 (synthetic)",
      figureAlt: "A circuit diagram: a cell labelled A, an open switch labelled B and a lamp labelled C, joined in one loop.",
      parts,
    },
    scheme: {
      title: "Mark scheme · Question 1",
      rows: [
        { question: "1(a)", answer: ["A: cell (or battery)", "B: switch", "C: lamp (or bulb)"], marks: 3, guidance: "One mark for each" },
        { question: "1(b)", answer: ["The lamp lights up"], marks: 1, guidance: "Accept: comes on, glows" },
      ],
    },
  };
}

/** The total marks of the sample question, from its parts. */
export function annotationDemoTotal(setup: AnnotationDemoSetup): number {
  return setup.question.parts.reduce((sum, part) => sum + part.marks, 0);
}
