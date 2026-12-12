import { syllabusOf, topicContent, type ProgressCatalog } from "./catalog";
import type { ActivityRecord, AnswerRecord, Evidence, EvidenceOrigin, MarkingSource, Sitting } from "./evidence";

/*
 * Fixture-only sample progress (Phase 1B.9; PC_FIXTURES=1). Reviewers switch to it with the "Prototype states"
 * panel to see every progress state without answering dozens of questions. It is generated in
 * memory from the current time, shown instead of (never mixed with) the student's records, labelled
 * on every progress screen, and never written to any store. This module is only imported behind a
 * literal `process.env.PC_FIXTURES === "1"` check, so default builds leave it out.
 */

export type SampleScenario = "sample" | "early";

export const SAMPLE_SCENARIO_LABELS: Readonly<Record<SampleScenario, string>> = {
  sample: "Sample progress",
  early: "Sample progress: little practice",
};

const DAY = 86_400_000;

interface Plan {
  readonly topic: number;
  readonly sub?: number;
  readonly origin: EvidenceOrigin;
  readonly source: MarkingSource;
  readonly daysAgo: number;
  /** Marks per question (max 1 for key-marked, 4 for self-marked written answers). */
  readonly marks: readonly (number | "pending" | "unanswered" | "revealed")[];
  /** Reuse question numbers from an earlier plan item (a repeat attempt). */
  readonly from?: number;
}

/** A spread of states: needs practice, developing, stronger, improving, too little, pending, mistakes. */
const MIXED: readonly Plan[] = [
  // Needs practice (key-marked), with one Flash Reveal and one unanswered question.
  { topic: 0, origin: "mcq-practice", source: "mcq-key", daysAgo: 9, marks: [0, 1, 0, "revealed", 0, "unanswered"] },
  // Developing (own marks on written questions).
  { topic: 1, origin: "mock", source: "self", daysAgo: 6, marks: [3, 2, 2, 4] },
  // Stronger (key-marked).
  { topic: 2, origin: "mcq-exam", source: "mcq-key", daysAgo: 12, marks: [1, 1, 1, 1, 0, 1, 1, 1] },
  // Improving: weaker two weeks ago, better on the same questions this week.
  { topic: 3, origin: "mcq-practice", source: "mcq-key", daysAgo: 16, marks: [0, 0, 1, 0, 1] },
  { topic: 3, origin: "custom", source: "mcq-key", daysAgo: 2, marks: [1, 1, 1, 0, 1], from: 3 },
  // A mistake being practised and one that has improved (two later full-mark answers).
  { topic: 0, origin: "retry", source: "mcq-key", daysAgo: 1, marks: [1, 1, 0], from: 0 },
  { topic: 0, origin: "retry", source: "mcq-key", daysAgo: 0, marks: [1], from: 0 },
  // Not enough practice yet.
  { topic: 4, origin: "topical", source: "mcq-key", daysAgo: 3, marks: [1, 0] },
  // Written answers still awaiting the student's marking (never counted wrong).
  { topic: 5, origin: "custom", source: "self", daysAgo: 1, marks: ["pending", "pending", 1] },
];

const EARLY: readonly Plan[] = [{ topic: 0, origin: "mcq-practice", source: "mcq-key", daysAgo: 1, marks: [1, 0] }];

export function sampleEvidence(scenario: SampleScenario, owner: string, subjectKeys: readonly string[], catalog: ProgressCatalog, now: number): Evidence {
  const answers: AnswerRecord[] = [];
  const activity: ActivityRecord[] = [];
  const sittings: Sitting[] = [];
  // Sorted, so every page generates the same sample whatever order it lists the subjects in.
  const sorted = [...new Set(subjectKeys)].sort();
  const subjects = scenario === "early" ? sorted.slice(0, 1) : sorted;
  subjects.forEach((subjectKey, subjectIndex) => {
    const syllabus = syllabusOf(catalog, subjectKey);
    if (!syllabus || syllabus.topics.length < 6) return;
    const plans = scenario === "early" ? EARLY : subjectIndex === 0 ? MIXED : MIXED.slice(0, 5);
    const ids: string[][] = [];
    plans.forEach((plan, planIndex) => {
      const topic = syllabus.topics[(plan.topic + subjectIndex * 2) % syllabus.topics.length]!;
      const subtopics = topic.subtopics;
      const attemptId = `sample-${subjectIndex}-${planIndex}`;
      const at = now - plan.daysAgo * DAY - (planIndex % 3) * 3_600_000;
      const reuse = plan.from !== undefined ? ids[plan.from] ?? [] : [];
      const own: string[] = [];
      plan.marks.forEach((value, index) => {
        const questionId = reuse[index] ?? `sample:${subjectKey}:${topic.id}:${planIndex}-${index}`;
        own.push(questionId);
        const max = plan.source === "self" ? 4 : 1;
        const state = value === "pending" ? "pending" : value === "unanswered" ? "unanswered" : "marked";
        answers.push({
          owner,
          subjectKey,
          syllabusVersion: syllabus.id,
          topicId: topic.id,
          subtopicId: subtopics.length ? subtopics[(plan.sub ?? index) % subtopics.length]!.id : null,
          questionId,
          contentVersion: "sample",
          kind: plan.source === "self" ? "structured" : "mcq",
          attemptId,
          origin: plan.origin,
          at: at + index,
          state,
          source: state === "marked" ? plan.source : null,
          marks: state !== "marked" ? null : value === "revealed" ? 0 : (value as number),
          max,
          revealed: value === "revealed",
          href: null,
        });
      });
      ids.push(own);
      sittings.push({
        id: attemptId,
        subjectKey,
        origin: plan.origin,
        title: `Sample ${plan.origin === "mock" ? "mock exam" : plan.origin === "custom" ? "custom test" : "practice"} · ${topic.name}`,
        at,
        paper: plan.origin === "mock",
        ref: null,
        href: null,
      });
    });
    if (scenario === "sample") {
      const first = syllabus.topics[(subjectIndex * 2) % syllabus.topics.length]!;
      const content = topicContent(catalog, subjectKey, first.id);
      activity.push({ kind: "note", subjectKey, topicId: first.id, ref: `sample-note-${subjectKey}`, title: first.name, at: now - 4 * DAY, complete: true, done: 3, total: 3, href: null });
      activity.push({
        kind: "flashcards",
        subjectKey,
        topicId: first.id,
        ref: `sample-deck-${subjectKey}`,
        title: first.name,
        at: now - 3 * DAY,
        complete: true,
        done: content?.deck?.cards ?? 10,
        total: content?.deck?.cards ?? 10,
        know: 6,
        learning: (content?.deck?.cards ?? 10) - 6,
        roundAt: now - 3 * DAY,
        href: null,
      });
      activity.push({ kind: "video", subjectKey, topicId: first.id, ref: `sample-video-${subjectKey}`, title: first.name, at: now - 5 * DAY, complete: true, done: 0, total: 0, href: null });
    }
  });
  answers.sort((a, b) => a.at - b.at);
  sittings.sort((a, b) => b.at - a.at);
  return { answers, activity, sittings };
}
