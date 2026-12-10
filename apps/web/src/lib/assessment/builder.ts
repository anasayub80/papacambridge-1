import {
  ASSESSMENT_VERSION,
  DEFAULT_WARNINGS,
  UNDECIDED_ACCESS,
  formatOf,
  markingOf,
  marksOf,
  type AssessmentDefinition,
  type AssessmentPartRef,
  type AssessmentQuestionRef,
} from "@/data/assessment/model";
import type { QuestionKind } from "@/data/learning/model";

/*
 * The custom test builder's rules (Phase 1B.8D), pure so the page and the tests share them.
 *
 * - The bank is the subject's existing questions: the written sample questions and the
 *   multiple-choice bank (one question per distinct wording). Nothing is generated or written by AI.
 * - Filters only narrow: topics and subtopics, question types, "has a diagram", and difficulty.
 *   Difficulty uses the written questions' explicitly synthetic ratings; multiple-choice questions
 *   have none, so choosing a difficulty leaves them out (the page says so).
 * - Assembly is deterministic for a seed: questions are shuffled per subtopic by the seed, then
 *   taken in turn across subtopics so a test spreads over the chosen topics. Questions that share
 *   material stay together. Nothing outside the filters is ever added to reach a length: a short
 *   bank gives a shorter test and the page says by how much.
 * - Durations are estimates (about a minute per mark), never promised.
 */

/* ---------- The bank ---------- */

export interface BankEntry {
  readonly id: string;
  readonly version: string;
  readonly kind: QuestionKind;
  readonly marking: "auto" | "self";
  readonly marks: number;
  readonly topicId: string;
  readonly subtopicId: string;
  /** Explicitly synthetic rating; null = not rated (every multiple-choice question). */
  readonly difficulty: 1 | 2 | 3 | null;
  /** The question shows a diagram, graph or table, or asks for a drawing. */
  readonly diagram: boolean;
  readonly calculator: boolean;
  readonly stimulusId?: string;
  readonly parts: readonly AssessmentPartRef[];
}

/**
 * The bank as the page sends it: written questions in full, multiple-choice questions as compact
 * rows (paper slug index, number, subtopic index, flags), because a subject can have hundreds.
 */
export interface CompactBank {
  readonly subjectKey: string;
  readonly version: string;
  readonly subtopics: readonly { readonly id: string; readonly topicId: string }[];
  readonly papers: readonly string[];
  /** [paper index, number, subtopic index, flags (1 = diagram, 2 = calculator)] */
  readonly mcq: readonly (readonly [number, number, number, number])[];
  readonly written: readonly BankEntry[];
}

export const MCQ_DIAGRAM = 1;
export const MCQ_CALCULATOR = 2;

export function expandBank(bank: CompactBank): BankEntry[] {
  const mcq = bank.mcq.map(([paper, number, sub, flags]): BankEntry => {
    const subtopic = bank.subtopics[sub]!;
    return {
      id: `${bank.subjectKey}/${bank.papers[paper]}#${number}`,
      version: bank.version,
      kind: "mcq",
      marking: "auto",
      marks: 1,
      topicId: subtopic.topicId,
      subtopicId: subtopic.id,
      difficulty: null,
      diagram: (flags & MCQ_DIAGRAM) !== 0,
      calculator: (flags & MCQ_CALCULATOR) !== 0,
      parts: [{ id: "q", response: "choice", marks: 1 }],
    };
  });
  return [...bank.written, ...mcq];
}

/* ---------- Settings ---------- */

export type LengthSetting = { readonly by: "questions"; readonly count: number } | { readonly by: "minutes"; readonly minutes: number };

export interface BuilderConfig {
  /** Chosen subtopic ids (a whole topic is all of its subtopics). */
  readonly subtopics: readonly string[];
  readonly kinds: readonly QuestionKind[];
  readonly diagramOnly: boolean;
  /** Empty: any difficulty (rated or not). */
  readonly difficulty: readonly (1 | 2 | 3)[];
  readonly length: LengthSetting;
  readonly timed: boolean;
}

export const DURATIONS: readonly number[] = [5, 10, 15, 20, 30, 45, 60, 90, 120];
export const MAX_QUESTIONS = 40;
export const KIND_ORDER: readonly QuestionKind[] = ["mcq", "short", "structured", "calculation", "extended"];

export const DEFAULT_CONFIG: BuilderConfig = {
  subtopics: [],
  kinds: [...KIND_ORDER],
  diagramOnly: false,
  difficulty: [],
  length: { by: "questions", count: 10 },
  timed: true,
};

const isObject = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);

export function isBuilderConfig(value: unknown): value is BuilderConfig {
  if (!isObject(value)) return false;
  const length = value.length;
  return (
    Array.isArray(value.subtopics) &&
    value.subtopics.length <= 200 &&
    value.subtopics.every((id) => typeof id === "string" && id.length <= 200) &&
    Array.isArray(value.kinds) &&
    value.kinds.every((kind) => KIND_ORDER.includes(kind as QuestionKind)) &&
    typeof value.diagramOnly === "boolean" &&
    Array.isArray(value.difficulty) &&
    value.difficulty.every((level) => level === 1 || level === 2 || level === 3) &&
    isObject(length) &&
    ((length.by === "questions" && typeof length.count === "number" && length.count >= 1 && length.count <= MAX_QUESTIONS) ||
      (length.by === "minutes" && typeof length.minutes === "number" && DURATIONS.includes(length.minutes))) &&
    typeof value.timed === "boolean"
  );
}

/* ---------- Matching and counts ---------- */

export function matches(entry: BankEntry, config: Pick<BuilderConfig, "subtopics" | "kinds" | "diagramOnly" | "difficulty">): boolean {
  if (!config.subtopics.includes(entry.subtopicId)) return false;
  if (!config.kinds.includes(entry.kind)) return false;
  if (config.diagramOnly && !entry.diagram) return false;
  if (config.difficulty.length && (entry.difficulty === null || !config.difficulty.includes(entry.difficulty))) return false;
  return true;
}

export function matching(bank: readonly BankEntry[], config: BuilderConfig): BankEntry[] {
  return bank.filter((entry) => matches(entry, config));
}

/** Questions per subtopic and per topic, any type (the topic tree's counts). */
export function countsBySubtopic(bank: readonly BankEntry[]): ReadonlyMap<string, number> {
  const counts = new Map<string, number>();
  for (const entry of bank) {
    counts.set(entry.subtopicId, (counts.get(entry.subtopicId) ?? 0) + 1);
    counts.set(entry.topicId, (counts.get(entry.topicId) ?? 0) + 1);
  }
  return counts;
}

/** About a minute per mark: an estimate, shown as one. */
export function estimateMinutes(marks: number): number {
  return Math.max(1, Math.round(marks));
}

/* ---------- Assembly ---------- */

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededShuffle<T>(items: readonly T[], seed: string): T[] {
  let a = hashSeed(seed) || 1;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

export interface Assembly {
  readonly questions: readonly AssessmentQuestionRef[];
  /** Questions matching the filters. */
  readonly available: number;
  readonly totalMarks: number;
  readonly estimatedMinutes: number;
  /** What was asked for and could not be met from the matching questions (0 when met). */
  readonly shortBy: { readonly questions: number; readonly minutes: number };
}

function toRef(entry: BankEntry): AssessmentQuestionRef {
  return {
    id: entry.id,
    version: entry.version,
    kind: entry.kind,
    marking: entry.marking,
    marks: entry.marks,
    topicId: entry.topicId,
    subtopicId: entry.subtopicId,
    parts: entry.parts,
    ...(entry.stimulusId ? { stimulusId: entry.stimulusId } : {}),
  };
}

/**
 * Picks questions for a configuration, reproducibly for a seed. `subtopicOrder` is the syllabus
 * order, so the result is grouped by topic as a paper would be.
 */
export function assemble(bank: readonly BankEntry[], config: BuilderConfig, seed: string, subtopicOrder: readonly string[]): Assembly {
  const pool = matching(bank, config);
  const order = new Map(subtopicOrder.map((id, index) => [id, index] as const));
  const groups = new Map<string, BankEntry[]>();
  for (const entry of pool) groups.set(entry.subtopicId, [...(groups.get(entry.subtopicId) ?? []), entry]);
  const queues = [...groups.entries()]
    .sort(([a], [b]) => (order.get(a) ?? 1e6) - (order.get(b) ?? 1e6) || a.localeCompare(b))
    .map(([sub, entries]) => seededShuffle([...entries].sort((x, y) => x.id.localeCompare(y.id)), `${seed}|${sub}`));

  const byStimulus = new Map<string, BankEntry[]>();
  for (const entry of pool) if (entry.stimulusId) byStimulus.set(entry.stimulusId, [...(byStimulus.get(entry.stimulusId) ?? []), entry]);

  const wantQuestions = config.length.by === "questions" ? Math.min(config.length.count, MAX_QUESTIONS) : MAX_QUESTIONS;
  const wantMinutes = config.length.by === "minutes" ? config.length.minutes : Infinity;
  const picked: BankEntry[] = [];
  const taken = new Set<string>();
  let marks = 0;

  // One question from each subtopic in turn; a question with shared material brings its partners.
  let progress = true;
  while (progress && picked.length < wantQuestions) {
    progress = false;
    for (const queue of queues) {
      if (picked.length >= wantQuestions) break;
      while (queue.length) {
        const candidate = queue.shift()!;
        if (taken.has(candidate.id)) continue;
        const unit = candidate.stimulusId ? (byStimulus.get(candidate.stimulusId) ?? [candidate]).filter((e) => !taken.has(e.id)) : [candidate];
        const unitMarks = unit.reduce((sum, e) => sum + e.marks, 0);
        if (picked.length + unit.length > wantQuestions || estimateMinutes(marks + unitMarks) > wantMinutes) continue;
        for (const entry of unit) {
          picked.push(entry);
          taken.add(entry.id);
        }
        marks += unitMarks;
        progress = true;
        break;
      }
    }
  }

  // Paper order: by topic as the syllabus lists it, multiple choice first, partners kept together.
  const position = new Map(picked.map((entry, index) => [entry.id, index] as const));
  const sorted = [...picked].sort((a, b) => {
    const topic = (order.get(a.subtopicId) ?? 1e6) - (order.get(b.subtopicId) ?? 1e6);
    if (a.stimulusId && a.stimulusId === b.stimulusId) return position.get(a.id)! - position.get(b.id)!;
    if (topic) return topic;
    if ((a.kind === "mcq") !== (b.kind === "mcq")) return a.kind === "mcq" ? -1 : 1;
    return position.get(a.id)! - position.get(b.id)!;
  });
  const questions = sorted.map(toRef);
  const totalMarks = marksOf(questions);
  const estimated = estimateMinutes(totalMarks);
  return {
    questions,
    available: pool.length,
    totalMarks,
    estimatedMinutes: questions.length ? estimated : 0,
    shortBy: {
      questions: config.length.by === "questions" ? Math.max(0, wantQuestions - questions.length) : 0,
      minutes: config.length.by === "minutes" ? Math.max(0, config.length.minutes - (questions.length ? estimated : 0)) : 0,
    },
  };
}

/** Whether a configuration can produce a test (a topic, a type and at least one matching question). */
export function ready(bank: readonly BankEntry[], config: BuilderConfig): boolean {
  return config.subtopics.length > 0 && config.kinds.length > 0 && matching(bank, config).length > 0;
}

/* ---------- The definition ---------- */

export interface CustomTestInput {
  readonly id: string;
  readonly subjectKey: string;
  readonly syllabusVersion: string;
  readonly title: string;
  readonly config: BuilderConfig;
  readonly assembly: Assembly;
  readonly calculator: boolean;
}

export const CUSTOM_INSTRUCTIONS: readonly string[] = [
  "Answer every question. Multiple-choice questions have one correct answer; written questions are answered in the answer spaces.",
  "The marks for each question and part are shown in brackets.",
  "Notes, mark schemes, solution videos and the study assistant open after you submit.",
];

export function customDefinition(input: CustomTestInput): AssessmentDefinition {
  const { config, assembly } = input;
  const format = formatOf(assembly.questions);
  const minutes = config.timed ? Math.max(5, config.length.by === "minutes" ? config.length.minutes : assembly.estimatedMinutes) : null;
  return {
    id: `custom:${input.id}`,
    version: ASSESSMENT_VERSION,
    type: "custom",
    subjectKey: input.subjectKey,
    syllabusVersion: input.syllabusVersion,
    title: input.title,
    set: null,
    component: null,
    tier: null,
    format,
    marking: markingOf(format),
    questions: assembly.questions,
    totalMarks: assembly.totalMarks,
    minutes,
    instructions: config.timed ? CUSTOM_INSTRUCTIONS : [...CUSTOM_INSTRUCTIONS.slice(0, 2), "There is no countdown: submit when you're ready. Help opens after you submit."],
    equipment: input.calculator ? ["Calculator: the on-screen calculator, or your own"] : [],
    calculator: input.calculator,
    materials: [],
    warnings: minutes ? DEFAULT_WARNINGS.filter((seconds) => seconds < minutes * 60) : [],
    access: UNDECIDED_ACCESS,
    note: `Built from your choices: ${assembly.questions.length} question${assembly.questions.length === 1 ? "" : "s"} from the PapaCambridge sample bank.`,
    gradeThresholds: null,
  };
}

/** A practice retry of some questions of a submitted attempt: untimed, its own definition and attempt. */
export function retryDefinition(input: {
  readonly id: string;
  readonly subjectKey: string;
  readonly syllabusVersion: string;
  readonly title: string;
  readonly questions: readonly AssessmentQuestionRef[];
  readonly calculator: boolean;
}): AssessmentDefinition {
  const format = formatOf(input.questions);
  return {
    id: `retry:${input.id}`,
    version: ASSESSMENT_VERSION,
    type: "retry",
    subjectKey: input.subjectKey,
    syllabusVersion: input.syllabusVersion,
    title: input.title,
    set: null,
    component: null,
    tier: null,
    format,
    marking: markingOf(format),
    questions: input.questions,
    totalMarks: marksOf(input.questions),
    minutes: null,
    instructions: ["Practice: these questions again, untimed. Your original attempt and its marks stay as they were.", "Submit when you're ready, then mark and review as before."],
    equipment: input.calculator ? ["Calculator: the on-screen calculator, or your own"] : [],
    calculator: input.calculator,
    materials: [],
    warnings: [],
    access: UNDECIDED_ACCESS,
    note: "A practice record of its own: it never changes the attempt it came from.",
    gradeThresholds: null,
  };
}
