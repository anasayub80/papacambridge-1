import type { AssessmentDefinition } from "@/data/assessment/model";
import { createRecordStore, useOwnedRecords, type Owned } from "@/lib/learning/records";
import { isQuestionRef, type ExamAttempt, type RetryWhich } from "./attempt";
import { customDefinition, isBuilderConfig, retryDefinition, type BuilderConfig, type CustomTestInput } from "./builder";
import { examStore } from "./store";

/*
 * Test definitions kept in this browser tab only (Phase 1B.8, `pc_custom_tests_v1`): custom tests
 * and practice retries the student made, kept apart from their attempts so a history entry reopens
 * the same questions, never a newly generated set. Per owner, like attempts.
 */

export const CUSTOM_TESTS_KEY = "pc_custom_tests_v1";

export interface StoredTest extends Owned {
  readonly createdAt: number;
  readonly definition: AssessmentDefinition;
  /** The builder settings it was made from (custom tests); null for a retry. */
  readonly config: BuilderConfig | null;
}

const isObject = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const short = (value: unknown, max = 200): value is string => typeof value === "string" && value.length <= max;
const num = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

function isStoredDefinition(value: unknown): value is AssessmentDefinition {
  if (!isObject(value)) return false;
  return (
    short(value.id, 200) &&
    short(value.version, 40) &&
    (value.type === "custom" || value.type === "retry") &&
    short(value.subjectKey, 120) &&
    short(value.syllabusVersion, 80) &&
    short(value.title, 200) &&
    value.set === null &&
    value.component === null &&
    value.tier === null &&
    (value.format === "mcq" || value.format === "written" || value.format === "mixed") &&
    (value.marking === "auto" || value.marking === "self" || value.marking === "mixed") &&
    Array.isArray(value.questions) &&
    value.questions.length > 0 &&
    value.questions.length <= 120 &&
    value.questions.every(isQuestionRef) &&
    num(value.totalMarks) &&
    (value.minutes === null || num(value.minutes)) &&
    Array.isArray(value.instructions) &&
    value.instructions.every((line) => short(line, 400)) &&
    Array.isArray(value.equipment) &&
    value.equipment.every((line) => short(line, 400)) &&
    typeof value.calculator === "boolean" &&
    Array.isArray(value.materials) &&
    value.materials.length === 0 &&
    Array.isArray(value.warnings) &&
    value.warnings.every(num) &&
    isObject(value.access) &&
    value.access.tier === "undecided" &&
    (value.note === null || short(value.note, 400)) &&
    value.gradeThresholds === null
  );
}

function isStoredTest(value: unknown): value is StoredTest {
  if (!isObject(value)) return false;
  return (
    short(value.owner, 60) &&
    short(value.id, 60) &&
    num(value.updatedAt) &&
    num(value.createdAt) &&
    isStoredDefinition(value.definition) &&
    (value.config === null || isBuilderConfig(value.config))
  );
}

export const testRecords = createRecordStore<StoredTest>(CUSTOM_TESTS_KEY, isStoredTest, 60);

/** One owner's saved tests, newest first. */
export function useOwnerTests(owner: string): readonly StoredTest[] {
  return useOwnedRecords(testRecords, owner);
}

export function saveTest(test: StoredTest) {
  testRecords.update(test.owner, test.id, () => test);
}

/** A custom test's or retry's stored definition, by its definition id. */
export function findTestDefinition(owner: string, definitionId: string): AssessmentDefinition | null {
  return testRecords.store.read().find((test) => test.owner === owner && test.definition.id === definitionId)?.definition ?? null;
}

let testCounter = 0;
export function newTestId(now: number): string {
  testCounter += 1;
  return `t${now.toString(36)}${testCounter.toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
}

const RETRY_TITLES: Readonly<Record<RetryWhich, string>> = { lost: "Questions with lost marks", unanswered: "Unanswered questions", question: "One question" };

/**
 * Starts a practice retry of some questions of a submitted attempt: a new definition (kept with the
 * student's tests) and a new untimed attempt. The original attempt is never touched.
 */
export function startRetry(input: {
  readonly source: ExamAttempt;
  readonly which: RetryWhich;
  readonly questionIds: readonly string[];
  readonly syllabusVersion: string;
  readonly calculator: boolean;
  readonly from: string | null;
}): ExamAttempt | null {
  const { source } = input;
  if (source.status !== "submitted") return null;
  const questions = source.questions.filter((q) => input.questionIds.includes(q.id));
  if (!questions.length) return null;
  const now = Date.now();
  const id = newTestId(now);
  const label = input.which === "question" && questions.length === 1 ? `Question ${source.questions.indexOf(questions[0]!) + 1}` : RETRY_TITLES[input.which];
  const definition = retryDefinition({
    id,
    subjectKey: source.subjectKey,
    syllabusVersion: input.syllabusVersion,
    title: `${label} · ${source.assessment.title}`.slice(0, 200),
    questions,
    calculator: input.calculator,
  });
  saveTest({ owner: source.owner, id, updatedAt: now, createdAt: now, definition, config: null });
  return examStore.start(definition, { owner: source.owner, timed: false, retryOf: { attemptId: source.id, which: input.which }, from: input.from });
}

/**
 * Saves a custom test's assembled definition with the settings it came from, then starts its first
 * attempt. The definition is kept apart from attempts: taking the test again reuses it as it is.
 */
export function startCustomTest(input: Omit<CustomTestInput, "id"> & { readonly owner: string; readonly from: string | null }): ExamAttempt {
  const now = Date.now();
  const id = newTestId(now);
  const definition = customDefinition({ ...input, id });
  saveTest({ owner: input.owner, id, createdAt: now, updatedAt: now, definition, config: input.config });
  return examStore.start(definition, { owner: input.owner, timed: input.config.timed, from: input.from });
}

