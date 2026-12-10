import { beforeEach, describe, expect, it } from "vitest";
import { builderBank } from "@/data/assessment/bank";
import { getSubject } from "@/data/curriculum";
import { writtenQuestionsFor } from "@/data/learning/registry";
import { loadQuestionSet } from "@/data/mcq/loaders";
import { syllabusFor } from "@/data/syllabus";
import {
  assemble,
  countsBySubtopic,
  customDefinition,
  DEFAULT_CONFIG,
  expandBank,
  isBuilderConfig,
  matching,
  ready,
  type BankEntry,
  type BuilderConfig,
} from "@/lib/assessment/builder";
import { examStore } from "@/lib/assessment/store";
import { findTestDefinition, startCustomTest, testRecords } from "@/lib/assessment/test-store";

/*
 * Phase 1B.8D: the custom test bank and its deterministic assembly. The bank is built from the real
 * sample content (no fixtures), so the counts the page shows are tested against what exists.
 */

const PHYSICS = "caie/igcse/physics-0625";

async function physics() {
  const subject = getSubject("caie", "igcse", "physics-0625")!;
  const syllabus = syllabusFor(subject, PHYSICS);
  const compact = await builderBank(subject, PHYSICS, syllabus);
  const bank = expandBank(compact);
  const order = syllabus.topics.flatMap((topic) => topic.subtopics.map((sub) => sub.id));
  const topic = (id: string) => syllabus.topics.find((t) => t.id === id)!.subtopics.map((sub) => sub.id);
  return { subject, syllabus, compact, bank, order, topic };
}

const config = (patch: Partial<BuilderConfig>): BuilderConfig => ({ ...DEFAULT_CONFIG, ...patch });

describe("the builder's bank", () => {
  it("holds only questions that exist, once each, tagged with the subject's own topics", async () => {
    const { bank, order, compact } = await physics();
    const ids = bank.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(bank.every((entry) => order.includes(entry.subtopicId))).toBe(true);
    // Every written sample question is in it.
    const written = writtenQuestionsFor(PHYSICS).questions.map((q) => q.id);
    expect(written.every((id) => ids.includes(id))).toBe(true);
    // Every multiple-choice row resolves to a real prepared question, on the same topic.
    const mcq = bank.filter((entry) => entry.kind === "mcq");
    expect(mcq.length).toBeGreaterThan(50);
    const sample = mcq.slice(0, 40);
    const loaded = await loadQuestionSet(sample.map((entry) => entry.id));
    expect(loaded.questions.map((q) => q.id)).toEqual(sample.map((entry) => entry.id));
    loaded.questions.forEach((q, index) => expect(q.topic.subtopicId).toBe(sample[index]!.subtopicId));
    // Multiple choice never has a difficulty and never shares material (pairs are left out).
    expect(mcq.every((entry) => entry.difficulty === null && !entry.stimulusId && entry.marks === 1)).toBe(true);
    expect(loaded.stimuli).toEqual([]);
    expect(compact.version).toBe("sample-1");
  });

  it("counts by subtopic and topic from the bank itself", async () => {
    const { bank, topic } = await physics();
    const counts = countsBySubtopic(bank);
    const motion = topic("physics.motion");
    expect(counts.get("physics.motion")).toBe(motion.reduce((sum, sub) => sum + (counts.get(sub) ?? 0), 0));
    expect(counts.get("physics.motion")).toBe(bank.filter((e) => e.topicId === "physics.motion").length);
  });
});

describe("assembly", () => {
  it("is reproducible for a seed, and only ever picks matching questions, once each", async () => {
    const { bank, order, topic } = await physics();
    const chosen = config({ subtopics: [...topic("physics.motion"), ...topic("physics.thermal-physics")], length: { by: "questions", count: 20 } });
    const a = assemble(bank, chosen, "seed-1", order);
    const b = assemble(bank, chosen, "seed-1", order);
    expect(a.questions.map((q) => q.id)).toEqual(b.questions.map((q) => q.id));
    expect(a.questions).toHaveLength(20);
    const pool = new Set(matching(bank, chosen).map((e) => e.id));
    expect(a.questions.every((q) => pool.has(q.id))).toBe(true);
    expect(new Set(a.questions.map((q) => q.id)).size).toBe(20);
    expect(a.totalMarks).toBe(a.questions.reduce((sum, q) => sum + q.marks, 0));
    // Spread across both topics, grouped in syllabus order.
    const topics = a.questions.map((q) => q.topicId);
    expect(new Set(topics)).toEqual(new Set(["physics.motion", "physics.thermal-physics"]));
    expect(topics.indexOf("physics.thermal-physics")).toBeGreaterThan(topics.lastIndexOf("physics.motion"));
    // Another seed picks differently from the same pool.
    expect(assemble(bank, chosen, "seed-2", order).questions.map((q) => q.id)).not.toEqual(a.questions.map((q) => q.id));
  });

  it("says when the bank is short and never fills up with other questions", async () => {
    const { bank, order, topic } = await physics();
    const harder = config({ subtopics: topic("physics.motion"), difficulty: [3], length: { by: "questions", count: 10 } });
    const result = assemble(bank, harder, "s", order);
    const pool = matching(bank, harder);
    expect(pool.every((entry) => entry.kind !== "mcq" && entry.difficulty === 3)).toBe(true);
    expect(result.questions).toHaveLength(pool.length);
    expect(result.available).toBe(pool.length);
    expect(result.shortBy.questions).toBe(10 - pool.length);
  });

  it("keeps questions that share material together", async () => {
    const { bank, order, topic } = await physics();
    const shared = bank.filter((entry) => entry.stimulusId === "stim:physics.thermal-physics:block");
    expect(shared.length).toBe(2);
    const written = config({ subtopics: topic("physics.thermal-physics"), kinds: ["short", "structured", "calculation", "extended"], length: { by: "questions", count: 40 } });
    for (const seed of ["a", "b", "c", "d"]) {
      const ids = assemble(bank, written, seed, order).questions.map((q) => q.id);
      const at = shared.map((entry) => ids.indexOf(entry.id));
      expect(at.every((i) => i >= 0)).toBe(true);
      expect(Math.abs(at[0]! - at[1]!)).toBe(1);
    }
  });

  it("fits a time estimate without going over it", async () => {
    const { bank, order, topic } = await physics();
    const timed = config({ subtopics: topic("physics.motion"), length: { by: "minutes", minutes: 15 } });
    const result = assemble(bank, timed, "s", order);
    expect(result.estimatedMinutes).toBeLessThanOrEqual(15);
    expect(result.estimatedMinutes).toBeGreaterThan(10);
  });

  it("isn't ready without a topic, a type, or a matching question", async () => {
    const { bank, topic } = await physics();
    expect(ready(bank, DEFAULT_CONFIG)).toBe(false);
    expect(ready(bank, config({ subtopics: topic("physics.motion"), kinds: [] }))).toBe(false);
    expect(ready(bank, config({ subtopics: topic("physics.motion"), kinds: ["mcq"], difficulty: [1] }))).toBe(false);
    expect(ready(bank, config({ subtopics: topic("physics.motion") }))).toBe(true);
  });

  it("validates stored settings", () => {
    expect(isBuilderConfig(DEFAULT_CONFIG)).toBe(true);
    expect(isBuilderConfig({ ...DEFAULT_CONFIG, length: { by: "questions", count: 500 } })).toBe(false);
    expect(isBuilderConfig({ ...DEFAULT_CONFIG, length: { by: "minutes", minutes: 7 } })).toBe(false);
    expect(isBuilderConfig({ ...DEFAULT_CONFIG, kinds: ["essay"] })).toBe(false);
    expect(isBuilderConfig({ ...DEFAULT_CONFIG, difficulty: [4] })).toBe(false);
  });
});

describe("custom test definitions and history", () => {
  beforeEach(() => {
    sessionStorage.clear();
    examStore.tab.write([]);
    testRecords.store.write([]);
  });

  async function built(patch: Partial<BuilderConfig>) {
    const { bank, order, topic, syllabus } = await physics();
    const settings = config({ subtopics: topic("physics.motion"), ...patch });
    const assembly = assemble(bank, settings, "s", order);
    const ids = new Set(assembly.questions.map((q) => q.id));
    return { settings, assembly, syllabus, calculator: bank.some((e: BankEntry) => ids.has(e.id) && e.calculator) };
  }

  it("timed tests count down from the chosen or estimated time; untimed tests have no countdown", async () => {
    const timed = await built({ length: { by: "minutes", minutes: 20 } });
    const definition = customDefinition({ id: "x", subjectKey: PHYSICS, syllabusVersion: timed.syllabus.id, title: "Motion test", config: timed.settings, assembly: timed.assembly, calculator: timed.calculator });
    expect(definition.minutes).toBe(20);
    expect(definition.type).toBe("custom");
    expect(definition.access.tier).toBe("undecided");
    const untimed = await built({ timed: false });
    expect(customDefinition({ id: "y", subjectKey: PHYSICS, syllabusVersion: "v", title: "t", config: untimed.settings, assembly: untimed.assembly, calculator: false }).minutes).toBeNull();
  });

  it("starting saves the definition apart from the attempt; taking it again asks the same questions", async () => {
    const { settings, assembly, syllabus, calculator } = await built({ length: { by: "questions", count: 5 } });
    const first = startCustomTest({ owner: "guest", from: null, subjectKey: PHYSICS, syllabusVersion: syllabus.id, title: "Motion test", config: settings, assembly, calculator });
    const stored = findTestDefinition("guest", first.assessment.id)!;
    expect(stored.questions.map((q) => q.id)).toEqual(assembly.questions.map((q) => q.id));
    expect(testRecords.store.read()[0]!.config).toEqual(settings);
    expect(first.timer.limitMs).not.toBeNull();
    examStore.submit(first.id, "manual");
    const again = examStore.start(stored, { owner: "guest", timed: true });
    expect(again.id).not.toBe(first.id);
    expect(again.questions.map((q) => q.id)).toEqual(first.questions.map((q) => q.id));
    // A changed configuration is a new definition; the first stays as it was.
    const other = await built({ length: { by: "questions", count: 10 } });
    const second = startCustomTest({ owner: "guest", from: null, subjectKey: PHYSICS, syllabusVersion: syllabus.id, title: "Motion test", config: other.settings, assembly: other.assembly, calculator });
    expect(second.assessment.id).not.toBe(first.assessment.id);
    expect(findTestDefinition("guest", first.assessment.id)!.questions).toHaveLength(5);
    expect(findTestDefinition("acct:someone", first.assessment.id)).toBeNull();
  });
});
