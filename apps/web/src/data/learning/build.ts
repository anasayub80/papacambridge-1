import type { FigureSpec, Inline, MathNode } from "../mcq/model";
import type { CalloutKind, ContentBlock, FlashcardFace, WorkedStep } from "./model";

/*
 * Small builders for the synthetic learning content (Phase 1B.4), so fixtures read like the page
 * they describe. They only assemble plain data; nothing here formats HTML.
 */

type Cell = string | readonly Inline[];
const cell = (value: Cell): readonly Inline[] => (typeof value === "string" ? [value] : value);

export const b = (text: string): Inline => ({ b: text });
export const em = (text: string): Inline => ({ i: text });
export const m = (...nodes: MathNode[]): Inline => ({ m: nodes });
export const v = (name: string): MathNode => ({ v: name });
export const sup = (...nodes: MathNode[]): MathNode => ({ sup: nodes });
export const sub = (...nodes: MathNode[]): MathNode => ({ sub: nodes });
export const frac = (num: MathNode[], den: MathNode[]): MathNode => ({ frac: [num, den] });
/** √(…), or an nth root with `index` ("3" for a cube root). */
export const sqrt = (nodes: MathNode[], index?: MathNode[]): MathNode => (index ? { sqrt: nodes, index } : { sqrt: nodes });
/** A vector name with an arrow over it (read "vector …"). */
export const vec = (...nodes: MathNode[]): MathNode => ({ over: nodes, accent: "vector" });
/** A bar over a run (a mean, x̄). */
export const bar = (...nodes: MathNode[]): MathNode => ({ over: nodes, accent: "bar" });
/** Rows stacked without a line: a column vector, written inside "(" and ")". */
export const col = (...rows: MathNode[][]): MathNode => ({ stack: rows });

/** "m/s²" as maths nodes. */
export const MS2: MathNode[] = ["m/s", sup("2")];

export const p = (...c: Inline[]): ContentBlock => ({ t: "p", c });
export const math = (speak: string, ...c: MathNode[]): ContentBlock => ({ t: "math", c, speak });
export const def = (term: string, ...c: Inline[]): ContentBlock => ({ t: "def", term, c });
export const ul = (...items: Cell[]): ContentBlock => ({ t: "ul", items: items.map(cell) });
export const ol = (...items: Cell[]): ContentBlock => ({ t: "list", numbered: true, items: items.map(cell) });
export const callout = (kind: CalloutKind, title: string | undefined, ...c: ContentBlock[]): ContentBlock =>
  title ? { t: "callout", kind, title, c } : { t: "callout", kind, c };
export const table = (head: readonly Cell[], rows: readonly (readonly Cell[])[], caption?: string): ContentBlock => ({
  t: "table",
  ...(caption ? { caption } : {}),
  head: head.map(cell),
  rows: rows.map((row) => row.map(cell)),
});
export const figure = (fig: FigureSpec, alt: string, caption?: string, size?: number): ContentBlock => ({
  t: "figure",
  fig,
  alt,
  ...(caption ? { caption } : {}),
  ...(size ? { size } : {}),
});
export const step = (label: string, line?: { m: MathNode[]; speak: string } | null, ...c: Inline[]): WorkedStep => ({
  label,
  ...(c.length ? { c } : {}),
  ...(line ? { m: line.m, speak: line.speak } : {}),
});
export const line = (speak: string, ...nodes: MathNode[]) => ({ m: nodes, speak });
export const worked = (title: string, problem: Inline[], steps: WorkedStep[], answer: Inline[]): ContentBlock => ({
  t: "worked",
  title,
  problem,
  steps,
  answer,
});

/** A flashcard face: text, optionally a displayed formula or a figure. */
export const face = (text: Cell, extra: Omit<FlashcardFace, "c"> = {}): FlashcardFace => ({ c: cell(text), ...extra });
