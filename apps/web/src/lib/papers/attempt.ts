import type { QuestionKind } from "@/data/learning/model";
import { fieldKey, partName, partsOf, workingKey, type InteractivePaper } from "@/data/papers/interactive/model";
import type { PartAnswer } from "@/lib/learning/records";

/*
 * Attempts at an interactive past paper (option B prototype). Pure functions only; storage is in
 * `store.ts`.
 *
 * Rules (reversible prototype defaults, listed in PRODUCT §2 and STATUS; the owner has not decided
 * them):
 * - An attempt copies the paper's parts (ids, marks, topics) when it starts, so a later content
 *   change never rewrites what was answered.
 * - Answers save as the student types. Checking a part opens its typed mark scheme and locks that
 *   part's answer, so the student's own marks always describe the answer they gave.
 * - Marks are the student's own (self-marking against the scheme), capped at the part's marks.
 *   Nothing is marked automatically and no AI estimate exists here.
 * - Finishing locks the answers as they stand; checking and marking can go on afterwards and only
 *   add marks, as after a mock. "Start again" finishes the attempt (when it has any work) and opens
 *   a new, empty one. Earlier attempts are kept, never overwritten.
 * - Untimed: the paper's time is shown as information only.
 */

export type PaperAttemptStatus = "open" | "finished";
export type PartState = "unanswered" | "answered" | "checked" | "marked";

/** One part as the attempt began with it. */
export interface PaperPartRef {
  readonly id: string;
  /** "Question 1(a)". */
  readonly name: string;
  readonly questionId: string;
  readonly marks: number;
  readonly kind: Exclude<QuestionKind, "mcq">;
  readonly topicId: string;
  readonly subtopicId: string;
  /** The keys its answer boxes are stored under. */
  readonly fields: readonly string[];
}

export interface PartMark {
  /** Mark-point ids the student ticked. */
  readonly awarded: readonly string[];
  /** Saved marks, never above the part's marks; null while the student is still ticking. */
  readonly score: number | null;
  readonly markedAt: number | null;
}

export interface PaperAttempt {
  readonly v: 1;
  readonly id: string;
  /** "guest" or "acct:<hash>" (never an address). */
  readonly owner: string;
  readonly subjectKey: string;
  readonly paper: {
    readonly id: string;
    readonly version: string;
    readonly item: string;
    readonly title: string;
    readonly syllabusVersion: string;
  };
  readonly parts: readonly PaperPartRef[];
  readonly totalMarks: number;
  readonly createdAt: number;
  readonly updatedAt: number;
  readonly status: PaperAttemptStatus;
  readonly finishedAt: number | null;
  /** Answer box key ("1a", "7.y", "1a.working") → answer. */
  readonly answers: Readonly<Record<string, PartAnswer>>;
  /** Parts whose mark scheme has been opened (their answers are locked). */
  readonly checked: readonly string[];
  /** Part id → the student's own marks. */
  readonly marks: Readonly<Record<string, PartMark>>;
  /** Questions with a drawing on their figure (the strokes live in the annotation store). */
  readonly inked: readonly string[];
  /** The part last worked on, for "Resume at …". */
  readonly last: string | null;
}

export const MAX_ANSWER_TEXT = 4000;

/** Where a question's drawing is kept (device storage: see the annotation store). */
export const paperInkKey = (attemptId: string, questionId: string) => `paper/${attemptId}/${questionId}`;

export function newPaperAttemptId(): string {
  return `pa${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function partRefs(paper: InteractivePaper): PaperPartRef[] {
  return partsOf(paper).map(({ question, part }) => ({
    id: part.id,
    name: partName(question, part),
    questionId: question.id,
    marks: part.marks,
    kind: part.kind,
    topicId: part.topicId,
    subtopicId: part.subtopicId,
    fields: [...part.fields.map((field) => fieldKey(part, field)), ...(part.working ? [workingKey(part)] : [])],
  }));
}

export function createPaperAttempt(paper: InteractivePaper, owner: string, now: number, id = newPaperAttemptId()): PaperAttempt {
  const parts = partRefs(paper);
  return {
    v: 1,
    id,
    owner,
    subjectKey: paper.subjectKey,
    paper: { id: paper.id, version: paper.version, item: paper.item, title: paper.title, syllabusVersion: paper.syllabusVersion },
    parts,
    totalMarks: parts.reduce((sum, part) => sum + part.marks, 0),
    createdAt: now,
    updatedAt: now,
    status: "open",
    finishedAt: null,
    answers: {},
    checked: [],
    marks: {},
    inked: [],
    last: null,
  };
}

const partOfKey = (attempt: PaperAttempt, key: string) => attempt.parts.find((part) => part.fields.includes(key)) ?? null;

/** Whether a part's answer can still change: the attempt is open and the part not checked. */
export function canEdit(attempt: PaperAttempt, partId: string): boolean {
  return attempt.status === "open" && !attempt.checked.includes(partId);
}

/** Saves one answer box. Ignored for a finished attempt, a checked part or an unknown box. */
export function setAnswer(attempt: PaperAttempt, key: string, answer: PartAnswer, now: number): PaperAttempt {
  const part = partOfKey(attempt, key);
  if (!part || !canEdit(attempt, part.id)) return attempt;
  const clean: PartAnswer = answer.choice !== undefined ? { choice: answer.choice } : { text: (answer.text ?? "").slice(0, MAX_ANSWER_TEXT) };
  const current = attempt.answers[key];
  if (current?.text === clean.text && current?.choice === clean.choice) return attempt;
  const answers = { ...attempt.answers };
  if (!clean.choice && !clean.text) delete answers[key];
  else answers[key] = clean;
  return { ...attempt, answers, last: part.id, updatedAt: now };
}

/** Records whether a question's figure has a drawing on it. */
export function setInked(attempt: PaperAttempt, questionId: string, has: boolean, now: number): PaperAttempt {
  if (attempt.status !== "open" || attempt.inked.includes(questionId) === has) return attempt;
  return { ...attempt, inked: has ? [...attempt.inked, questionId] : attempt.inked.filter((id) => id !== questionId), updatedAt: now };
}

function hasAnswer(attempt: PaperAttempt, part: PaperPartRef): boolean {
  return part.fields.some((key) => {
    const answer = attempt.answers[key];
    return Boolean(answer?.choice || answer?.text?.trim());
  });
}

export function partState(attempt: PaperAttempt, part: PaperPartRef): PartState {
  if (attempt.marks[part.id]?.score != null) return "marked";
  if (attempt.checked.includes(part.id)) return "checked";
  return hasAnswer(attempt, part) ? "answered" : "unanswered";
}

/** Opens a part's mark scheme: its answer locks and marking can start (also after finishing, as in a mock). */
export function checkPart(attempt: PaperAttempt, partId: string, now: number): PaperAttempt {
  if (attempt.checked.includes(partId) || !attempt.parts.some((part) => part.id === partId)) return attempt;
  return {
    ...attempt,
    checked: [...attempt.checked, partId],
    marks: { ...attempt.marks, [partId]: attempt.marks[partId] ?? { awarded: [], score: null, markedAt: null } },
    last: partId,
    updatedAt: now,
  };
}

/** Updates the ticked points of a checked part whose marks aren't saved. */
export function awardPoints(attempt: PaperAttempt, partId: string, pointIds: readonly string[], now: number): PaperAttempt {
  const mark = attempt.marks[partId];
  if (!mark || mark.score !== null) return attempt;
  return { ...attempt, marks: { ...attempt.marks, [partId]: { ...mark, awarded: [...new Set(pointIds)].slice(0, 20) } }, updatedAt: now };
}

/** Saves the student's marks for a checked part, capped at its marks. */
export function savePartMarks(attempt: PaperAttempt, partId: string, score: number, now: number): PaperAttempt {
  const mark = attempt.marks[partId];
  const part = attempt.parts.find((entry) => entry.id === partId);
  if (!mark || !part) return attempt;
  const capped = Math.max(0, Math.min(part.marks, Math.round(score)));
  return { ...attempt, marks: { ...attempt.marks, [partId]: { ...mark, score: capped, markedAt: now } }, updatedAt: now };
}

/** Reopens saved marks for changes (the ticks stay). */
export function reopenPartMarks(attempt: PaperAttempt, partId: string, now: number): PaperAttempt {
  const mark = attempt.marks[partId];
  if (!mark || mark.score === null) return attempt;
  return { ...attempt, marks: { ...attempt.marks, [partId]: { ...mark, score: null, markedAt: null } }, updatedAt: now };
}

export function finishAttempt(attempt: PaperAttempt, now: number): PaperAttempt {
  if (attempt.status === "finished") return attempt;
  return { ...attempt, status: "finished", finishedAt: now, updatedAt: now };
}

/** Whether an attempt holds any work (answers, ticks, marks or a drawing). */
export function hasWork(attempt: PaperAttempt): boolean {
  return Object.keys(attempt.answers).length > 0 || attempt.checked.length > 0 || attempt.inked.length > 0;
}

export interface PaperTotals {
  /** The student's own marks so far. */
  readonly earned: number;
  /** Marks available in the parts they have marked. */
  readonly markedMax: number;
  readonly marked: number;
  readonly checked: number;
  readonly answered: number;
  readonly parts: number;
  readonly total: number;
}

export function attemptTotals(attempt: PaperAttempt): PaperTotals {
  let earned = 0;
  let markedMax = 0;
  let marked = 0;
  let checked = 0;
  let answered = 0;
  for (const part of attempt.parts) {
    const state = partState(attempt, part);
    if (state !== "unanswered") answered += 1;
    if (state === "checked" || state === "marked") checked += 1;
    if (state === "marked") {
      marked += 1;
      earned += Math.min(attempt.marks[part.id]!.score!, part.marks);
      markedMax += part.marks;
    }
  }
  return { earned, markedMax, marked, checked, answered, parts: attempt.parts.length, total: attempt.totalMarks };
}

/* ---------- Validation (records come back from device storage) ---------- */

const isNum = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const isStr = (value: unknown, max = 200): value is string => typeof value === "string" && value.length <= max;
const isObj = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);

function isPartRef(value: unknown): value is PaperPartRef {
  if (!isObj(value)) return false;
  return (
    isStr(value.id, 12) &&
    isStr(value.name, 40) &&
    isStr(value.questionId, 12) &&
    isNum(value.marks) &&
    isStr(value.kind, 20) &&
    isStr(value.topicId, 80) &&
    isStr(value.subtopicId, 120) &&
    Array.isArray(value.fields) &&
    value.fields.length <= 12 &&
    value.fields.every((key) => isStr(key, 30))
  );
}

function isAnswer(value: unknown): value is PartAnswer {
  if (!isObj(value)) return false;
  return (value.text === undefined || isStr(value.text, MAX_ANSWER_TEXT)) && (value.choice === undefined || isStr(value.choice, 4));
}

function isMark(value: unknown): value is PartMark {
  if (!isObj(value)) return false;
  return (
    Array.isArray(value.awarded) &&
    value.awarded.length <= 20 &&
    value.awarded.every((id) => isStr(id, 20)) &&
    (value.score === null || isNum(value.score)) &&
    (value.markedAt === null || isNum(value.markedAt))
  );
}

export function isPaperAttempt(value: unknown): value is PaperAttempt {
  if (!isObj(value) || value.v !== 1) return false;
  const paper = value.paper;
  return (
    isStr(value.id, 40) &&
    isStr(value.owner, 40) &&
    isStr(value.subjectKey, 120) &&
    isObj(paper) &&
    isStr(paper.id, 160) &&
    isStr(paper.version, 40) &&
    isStr(paper.item, 40) &&
    isStr(paper.title, 120) &&
    isStr(paper.syllabusVersion, 80) &&
    Array.isArray(value.parts) &&
    value.parts.length <= 80 &&
    value.parts.every(isPartRef) &&
    isNum(value.totalMarks) &&
    isNum(value.createdAt) &&
    isNum(value.updatedAt) &&
    (value.status === "open" || value.status === "finished") &&
    (value.finishedAt === null || isNum(value.finishedAt)) &&
    isObj(value.answers) &&
    Object.entries(value.answers).every(([key, answer]) => isStr(key, 30) && isAnswer(answer)) &&
    Array.isArray(value.checked) &&
    value.checked.every((id) => isStr(id, 12)) &&
    isObj(value.marks) &&
    Object.entries(value.marks).every(([key, mark]) => isStr(key, 12) && isMark(mark)) &&
    Array.isArray(value.inked) &&
    value.inked.every((id) => isStr(id, 12)) &&
    (value.last === null || isStr(value.last, 12))
  );
}
