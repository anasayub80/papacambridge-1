import {
  MCQ_CONTENT_VERSION,
  type Block,
  type FigureSpec,
  type Inline,
  type MathNode,
  type McqKey,
  type McqOption,
  type McqPaperContent,
  type McqQuestion,
  type McqStimulus,
  type TopicTag,
} from "../model";

/*
 * Tools for the prototype's generated sample papers (Phase 1B.3). Every question is ORIGINAL
 * SYNTHETIC CONTENT written for this prototype: templates with seeded numbers, so each sample paper
 * is different but identical on every load, and each answer and explanation is worked out from the
 * same numbers (accurate by construction). Nothing is taken from a real paper or another product.
 * Production replaces generation with prepared, verified, versioned question assets (Phase 1C).
 */

/* ---------- Seeded randomness ---------- */

export function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export interface Rng {
  next(): number;
  int(min: number, max: number): number;
  pick<T>(items: readonly T[]): T;
  shuffle<T>(items: readonly T[]): T[];
}

export function createRng(seed: number): Rng {
  let a = seed || 1;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const rng: Rng = {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: (items) => items[Math.floor(next() * items.length)]!,
    shuffle: (items) => {
      const copy = [...items];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [copy[i], copy[j]] = [copy[j]!, copy[i]!];
      }
      return copy;
    },
  };
  return rng;
}

/* ---------- Numbers and units ---------- */

/** Up to three significant figures, thin-space thousands ("12 000"), no exponent. */
export function fmt(value: number, sig = 3): string {
  if (!Number.isFinite(value)) return "—";
  const rounded = Number(value.toPrecision(sig));
  const negative = rounded < 0;
  const [whole, fraction] = Math.abs(rounded).toString().includes("e")
    ? [Math.abs(rounded).toFixed(10).replace(/\.?0+$/, ""), undefined]
    : Math.abs(rounded).toString().split(".");
  const grouped = whole!.length > 4 ? whole!.replace(/\B(?=(\d{3})+(?!\d))/g, " ") : whole!;
  return `${negative ? "−" : ""}${grouped}${fraction ? `.${fraction}` : ""}`;
}

/** "m/s^2" → ["m/s", {sup: ["2"]}]; "^-1" handled; plain units stay one run. */
export function unitNodes(unit: string): MathNode[] {
  const nodes: MathNode[] = [];
  const parts = unit.split(/\^(-?\d)/);
  parts.forEach((part, index) => {
    if (index % 2 === 1) nodes.push({ sup: [part.replace("-", "−")] });
    else if (part) nodes.push(part);
  });
  return nodes;
}

/** A value with its unit as inline content: plain text when there is no superscript. */
export function quantity(value: number | string, unit: string): Inline {
  const number = typeof value === "number" ? fmt(value) : value;
  if (unit === "%") return `${number}%`;
  if (!unit.includes("^")) return unit ? `${number} ${unit}` : number;
  return { m: [`${number} `, ...unitNodes(unit)] };
}

/** Speakable text for a unit ("m/s^2" → "metres per second squared" is overkill: keep it readable). */
export function speakUnit(unit: string): string {
  return unit.replace(/\^2/g, " squared").replace(/\^3/g, " cubed").replace(/\//g, " per ");
}

/* ---------- Drafts ---------- */

export interface DraftOption {
  readonly content?: readonly Inline[];
  readonly cells?: readonly (readonly Inline[])[];
  readonly figure?: FigureSpec;
  readonly alt?: string;
}

export interface Draft {
  /** Template or concept id: a paper uses each at most twice. */
  readonly kind: string;
  readonly topic: TopicTag;
  readonly stem: readonly Block[];
  readonly options: readonly DraftOption[];
  readonly correct: number;
  readonly explanation: readonly Block[];
  readonly layout?: "list" | "grid" | "table";
  readonly head?: readonly string[];
  /** Questions that share printed material carry the same stimulus. */
  readonly stimulus?: { readonly key: string; readonly blocks: readonly Block[] };
}

export type Template = (rng: Rng) => Draft | readonly Draft[];

/** A number never wraps away from a short word or unit after it ("10 s", "2 of"). */
const keepNumberWithUnit = (text: string) => text.replace(/(\d) (?=[A-Za-zΩ°µ%][^\s]{0,5}(?:[\s?.,;:)]|$))/g, "$1\u00a0");
export const p = (...c: Inline[]): Block => ({ t: "p", c: c.map((part) => (typeof part === "string" ? keepNumberWithUnit(part) : part)) });
export const math = (speak: string, ...c: MathNode[]): Block => ({ t: "math", c, speak });
export const frac = (num: MathNode[], den: MathNode[]): MathNode => ({ frac: [num, den] });
export const v = (name: string): MathNode => ({ v: name });

/**
 * Numeric options in ascending order (as printed papers do), with the correct one tracked.
 * Duplicates are nudged so four distinct values always remain.
 */
export function numericOptions(correct: number, distractors: readonly number[], unit: string, count = 4) {
  const values: number[] = [Number(correct.toPrecision(3))];
  for (const d of distractors) {
    let candidate = Number(d.toPrecision(3));
    let guard = 0;
    while ((values.includes(candidate) || candidate <= 0) && guard < 8) {
      candidate = Number((Math.abs(candidate || correct) * (guard % 2 ? 0.5 : 1.5) + (guard + 1)).toPrecision(3));
      guard += 1;
    }
    values.push(candidate);
    if (values.length === count) break;
  }
  const sorted = [...values].sort((a, b) => a - b);
  return {
    options: sorted.map((value) => ({ content: [quantity(value, unit)] })),
    correct: sorted.indexOf(values[0]!),
  };
}

/** Text options shuffled, correct one tracked. */
export function textOptions(rng: Rng, correct: Inline[] | string, wrong: ReadonlyArray<Inline[] | string>) {
  const all = [correct, ...wrong].map((item) => (typeof item === "string" ? [item] : item));
  const order = rng.shuffle(all.map((_, index) => index));
  return { options: order.map((index) => ({ content: all[index]! })), correct: order.indexOf(0) };
}

/** Options kept in a fixed order (e.g. "1 and 2 only" lists), correct one given by index. */
export function fixedOptions(items: ReadonlyArray<string>, correct: number) {
  return { options: items.map((item) => ({ content: [item] })), correct };
}

export function tag(family: string, topic: string, subtopic: string): TopicTag {
  return { topicId: `${family}.${topic}`, subtopicId: `${family}.${topic}.${subtopic}` };
}

/* ---------- Paper assembly ---------- */

const LETTERS = ["A", "B", "C", "D", "E", "F"];

export interface PaperRecipe {
  readonly paperId: string;
  readonly count: number;
  /** Topic order, so questions follow the syllabus like printed papers. */
  readonly topicOrder: readonly string[];
  readonly templates: readonly Template[];
  readonly concepts: readonly Template[];
  /** How many concept questions a paper takes. */
  readonly conceptCount: number;
}

export interface AssembledPaper {
  readonly content: McqPaperContent;
  readonly keys: readonly McqKey[];
}

const asList = (value: Draft | readonly Draft[]): readonly Draft[] => (Array.isArray(value) ? value : [value as Draft]);

/** Questions per page of the sample question paper (page 1 is the cover). */
const PER_PAGE = 4;

export function assemblePaper(recipe: PaperRecipe): AssembledPaper {
  const rng = createRng(hashSeed(recipe.paperId));
  const groups: Draft[][] = [];
  let total = 0;
  const seen = new Set<string>();
  const perKind = new Map<string, number>();
  const add = (drafts: readonly Draft[]) => {
    if (total + drafts.length > recipe.count) return false;
    // No question twice in a paper, and no template more than twice.
    const signature = JSON.stringify(drafts.map((d) => d.stem));
    const kind = drafts[0]!.kind;
    if (seen.has(signature) || (perKind.get(kind) ?? 0) >= 2) return false;
    seen.add(signature);
    perKind.set(kind, (perKind.get(kind) ?? 0) + 1);
    groups.push([...drafts]);
    total += drafts.length;
    return true;
  };

  const templates = rng.shuffle(recipe.templates);
  for (const template of templates) add(asList(template(rng)));
  for (const concept of rng.shuffle(recipe.concepts).slice(0, recipe.conceptCount)) add(asList(concept(rng)));
  // Fill with second instances of single-question templates (new numbers).
  let guard = 0;
  while (total < recipe.count && guard < 200) {
    const drafts = asList(rng.pick(templates)(rng));
    if (drafts.length === 1) add(drafts);
    guard += 1;
  }

  const order = (draft: Draft) => {
    const index = recipe.topicOrder.indexOf(draft.topic.topicId);
    return index === -1 ? recipe.topicOrder.length : index;
  };
  groups.sort((a, b) => order(a[0]!) - order(b[0]!));

  const questions: McqQuestion[] = [];
  const keys: McqKey[] = [];
  const stimuli: McqStimulus[] = [];
  let number = 0;
  for (const group of groups) {
    const first = number + 1;
    const stimulusDraft = group[0]!.stimulus;
    const stimulusId = stimulusDraft ? `${recipe.paperId}~s${first}` : undefined;
    if (stimulusDraft && stimulusId) {
      const numbers = group.map((_, index) => first + index);
      stimuli.push({
        id: stimulusId,
        intro: `Use this information to answer questions ${numbers.slice(0, -1).join(", ")} and ${numbers[numbers.length - 1]}.`,
        blocks: stimulusDraft.blocks,
        questions: numbers,
      });
    }
    for (const draft of group) {
      number += 1;
      const id = `${recipe.paperId}#${number}`;
      const options: McqOption[] = draft.options.map((option, index) => ({ id: LETTERS[index]!, ...option }));
      questions.push({
        id,
        paperId: recipe.paperId,
        number,
        marks: 1,
        ...(stimulusId ? { stimulusId } : {}),
        stem: draft.stem,
        options,
        optionLayout: draft.layout ?? (draft.options.some((o) => o.figure) ? "grid" : draft.options.some((o) => o.cells) ? "table" : "list"),
        ...(draft.head ? { optionHead: draft.head } : {}),
        topic: draft.topic,
        source: { doc: "qp", page: 1 + Math.floor((number - 1) / PER_PAGE) },
      });
      keys.push({
        questionId: id,
        correct: LETTERS[draft.correct]!,
        explanation: draft.explanation,
        video: {
          courseId: null,
          videoId: `${recipe.paperId}~video`,
          paperId: recipe.paperId,
          questionId: id,
          chapter: `Question ${number}`,
          // A placeholder chapter start: 75 seconds per question in a solving video (not a real video).
          startSeconds: (number - 1) * 75,
        },
      });
    }
  }
  return { content: { paperId: recipe.paperId, contentVersion: MCQ_CONTENT_VERSION, questions, stimuli }, keys };
}
