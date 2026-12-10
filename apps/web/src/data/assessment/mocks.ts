import { p, table } from "../learning/build";
import { writtenQuestionFor } from "../learning/registry";
import { loadPaperContent } from "../mcq/loaders";
import { mcqPaperId } from "../mcq/registry";
import {
  ASSESSMENT_VERSION,
  DEFAULT_WARNINGS,
  UNDECIDED_ACCESS,
  formatOf,
  markingOf,
  marksOf,
  type AssessmentDefinition,
  type AssessmentQuestionRef,
  type SupportingMaterial,
} from "./model";

/*
 * The sample mock exams (Phase 1B.8), server-side. A small, coherent set for the two subjects that
 * have question content (CAIE IGCSE Physics 0625 and Biology 0610): one mock set (Set A) with a
 * multiple-choice paper and a theory paper each, plus one mixed-format Physics paper in a
 * PapaCambridge format that is not a board component.
 *
 * Every paper is a PapaCambridge SYNTHETIC MOCK built from the prototype's original questions (the
 * 1B.3 multiple-choice bank and the 1B.4 written questions) by their stable ids. Lengths, durations,
 * instructions, equipment and supporting material are sample settings for these papers: they are
 * shorter than real papers and claim nothing about a board's components, timings or rules. Every
 * other subject has no mocks and says so.
 */

interface McqPick {
  readonly mcq: { readonly paper: string; readonly numbers: readonly number[] };
}
interface WrittenPick {
  readonly written: readonly string[];
}
type Pick = McqPick | WrittenPick;

interface MockSpec {
  readonly slug: string;
  readonly set: { readonly id: string; readonly label: string };
  readonly component: { readonly number: string | null; readonly name: string };
  readonly tier: string | null;
  readonly minutes: number;
  readonly calculator: boolean;
  readonly picks: readonly Pick[];
  readonly instructions: readonly string[];
  readonly equipment: readonly string[];
  readonly materials: readonly SupportingMaterial[];
  readonly note: string;
}

interface SubjectMocks {
  readonly syllabusVersion: string;
  readonly componentTerm: string;
  readonly mocks: readonly MockSpec[];
}

const MCQ_INSTRUCTIONS = [
  "Answer every question. Each question has one correct answer: choose the one you think is right.",
  "Each question is worth one mark. No marks are taken away for wrong answers.",
  "You can flag a question and come back to it, and change any answer until you submit.",
];

const WRITTEN_INSTRUCTIONS = [
  "Answer every question in the answer spaces.",
  "The marks for each question and part are shown in brackets, for example [2 marks].",
  "Show your working in calculations: type it in the answer, or use Rough work. Give units where the answer line asks for them.",
  "Where a question asks for a sketch, draw it on the axes with the pen.",
];

const MIXED_INSTRUCTIONS = [
  "Answer every question. Multiple-choice questions have one correct answer; written questions are answered in the answer spaces.",
  "The marks for each question and part are shown in brackets, for example [2 marks].",
  "Show your working in calculations: type it in the answer, or use Rough work.",
];

const NO_HELP = "Notes, the mark scheme, solution videos and the study assistant are closed until you submit.";

const PHYSICS_DATA: SupportingMaterial = {
  id: "physics-shc-data",
  title: "Data sheet: specific heat capacities",
  note: "Written for this sample mock. Approximate values for common materials, for use where a question compares a result with an accepted value.",
  blocks: [
    p("Specific heat capacity of some common materials at room temperature."),
    table(
      ["Material", "Specific heat capacity / J/(kg °C)"],
      [
        ["aluminium", "900"],
        ["copper", "390"],
        ["iron", "450"],
        ["water", "4200"],
      ],
      "Approximate accepted values",
    ),
  ],
};

const MOCKS: Readonly<Record<string, SubjectMocks>> = {
  "caie/igcse/physics-0625": {
    syllabusVersion: "sample/physics/v1",
    componentTerm: "Paper",
    mocks: [
      {
        slug: "set-a-paper-2",
        set: { id: "a", label: "Set A" },
        component: { number: "2", name: "Multiple choice (Extended)" },
        tier: "Extended",
        minutes: 18,
        calculator: true,
        picks: [{ mcq: { paper: "2025-mj-22", numbers: [1, 3, 7, 8, 9, 14, 16, 21, 22, 25, 29, 31, 35, 37, 39] } }],
        instructions: MCQ_INSTRUCTIONS,
        equipment: ["Calculator: the on-screen calculator, or your own", "Paper for rough work, if you prefer it to the on-screen rough work"],
        materials: [],
        note: "Shorter than a real multiple-choice paper: 15 questions in 18 minutes, a sample length and time.",
      },
      {
        slug: "set-a-paper-4",
        set: { id: "a", label: "Set A" },
        component: { number: "4", name: "Theory (Extended)" },
        tier: "Extended",
        minutes: 30,
        calculator: true,
        picks: [
          {
            written: [
              "tq:physics.motion:02",
              "tq:physics.motion:03",
              "tq:physics.motion:04",
              "tq:physics.thermal-physics:02",
              "tq:physics.thermal-physics:03",
              "tq:physics.thermal-physics:04",
              "tq:physics.motion:05",
            ],
          },
        ],
        instructions: WRITTEN_INSTRUCTIONS,
        equipment: ["Calculator: the on-screen calculator, or your own", "Pen tool for the sketch question; a ruler is not needed on screen"],
        materials: [PHYSICS_DATA],
        note: "Shorter than a real theory paper: 7 questions in 30 minutes, a sample length and time.",
      },
      {
        slug: "mixed-practice",
        set: { id: "a", label: "Set A" },
        component: { number: null, name: "Mixed sample paper" },
        tier: null,
        minutes: 20,
        calculator: true,
        picks: [
          { mcq: { paper: "2024-on-22", numbers: [1, 10, 15, 26, 30] } },
          { written: ["tq:physics.motion:01", "tq:physics.thermal-physics:01", "tq:physics.thermal-physics:05"] },
        ],
        instructions: MIXED_INSTRUCTIONS,
        equipment: ["Calculator: the on-screen calculator, or your own"],
        materials: [],
        note: "A PapaCambridge mixed-format paper, not a board component: multiple-choice and written questions together.",
      },
    ],
  },
  "caie/igcse/biology-0610": {
    syllabusVersion: "sample/biology/v1",
    componentTerm: "Paper",
    mocks: [
      {
        slug: "set-a-paper-2",
        set: { id: "a", label: "Set A" },
        component: { number: "2", name: "Multiple choice (Extended)" },
        tier: "Extended",
        minutes: 18,
        calculator: false,
        picks: [{ mcq: { paper: "2025-mj-22", numbers: [1, 2, 3, 6, 7, 8, 11, 14, 17, 22, 27, 30, 33, 37, 39] } }],
        instructions: MCQ_INSTRUCTIONS,
        equipment: ["No calculator for this sample mock", "Paper for rough work, if you prefer it to the on-screen rough work"],
        materials: [],
        note: "Shorter than a real multiple-choice paper: 15 questions in 18 minutes, a sample length and time.",
      },
      {
        slug: "set-a-paper-4",
        set: { id: "a", label: "Set A" },
        component: { number: "4", name: "Theory (Extended)" },
        tier: "Extended",
        minutes: 30,
        calculator: true,
        picks: [
          {
            written: [
              "tq:biology.cells:01",
              "tq:biology.cells:03",
              "tq:biology.movement-in-and-out-of-cells:01",
              "tq:biology.movement-in-and-out-of-cells:02",
              "tq:biology.cells:04",
              "tq:biology.movement-in-and-out-of-cells:04",
            ],
          },
        ],
        instructions: WRITTEN_INSTRUCTIONS,
        equipment: ["Calculator for the magnification and rate questions: the on-screen calculator, or your own"],
        materials: [],
        note: "Shorter than a real theory paper: 6 questions in 30 minutes, a sample length and time.",
      },
    ],
  },
};

/** Subjects with sample mocks (pages prerender these and say "none yet" for the rest). */
export const MOCK_SUBJECT_KEYS: readonly string[] = Object.keys(MOCKS);

export function hasMocks(subjectKey: string): boolean {
  return Boolean(MOCKS[subjectKey]?.mocks.length);
}

/** Stable id of a mock: "mock:caie/igcse/physics-0625:set-a-paper-2". */
export const mockId = (subjectKey: string, slug: string) => `mock:${subjectKey}:${slug}`;

async function refsFor(subjectKey: string, pick: Pick): Promise<AssessmentQuestionRef[]> {
  if ("written" in pick) {
    return pick.written.map((id) => {
      const question = writtenQuestionFor(subjectKey, id);
      if (!question) throw new Error(`Mock question ${id} is not in ${subjectKey}`);
      return {
        id: question.id,
        version: question.version,
        kind: question.kind,
        marking: question.marking,
        marks: question.parts.reduce((sum, part) => sum + part.marks, 0),
        topicId: question.topic.topicId,
        subtopicId: question.topic.subtopicId,
        parts: question.parts.map((part) => ({ id: part.id, response: part.response, marks: part.marks })),
        ...(question.stimulusId ? { stimulusId: question.stimulusId } : {}),
      };
    });
  }
  const paperId = mcqPaperId(subjectKey, pick.mcq.paper);
  const content = await loadPaperContent(paperId);
  return pick.mcq.numbers.map((number) => {
    const question = content.questions.find((q) => q.number === number);
    if (!question) throw new Error(`Mock question ${paperId}#${number} does not exist`);
    return {
      id: question.id,
      version: content.contentVersion,
      kind: "mcq" as const,
      marking: "auto" as const,
      marks: question.marks,
      topicId: question.topic.topicId,
      subtopicId: question.topic.subtopicId,
      parts: [{ id: "q", response: "choice" as const, marks: question.marks }],
      ...(question.stimulusId ? { stimulusId: question.stimulusId } : {}),
    };
  });
}

async function build(subjectKey: string, spec: MockSpec, subject: SubjectMocks): Promise<AssessmentDefinition> {
  const questions = (await Promise.all(spec.picks.map((pick) => refsFor(subjectKey, pick)))).flat();
  const format = formatOf(questions);
  const componentText = spec.component.number ? `${subject.componentTerm} ${spec.component.number}` : spec.component.name;
  return {
    id: mockId(subjectKey, spec.slug),
    version: ASSESSMENT_VERSION,
    type: "mock",
    subjectKey,
    syllabusVersion: subject.syllabusVersion,
    title: spec.component.number ? `${spec.set.label} · ${componentText} · ${spec.component.name}` : `${spec.set.label} · ${spec.component.name}`,
    set: spec.set,
    component: { term: subject.componentTerm, number: spec.component.number, name: spec.component.name },
    tier: spec.tier,
    format,
    marking: markingOf(format),
    questions,
    totalMarks: marksOf(questions),
    minutes: spec.minutes,
    instructions: [...spec.instructions, NO_HELP],
    equipment: spec.equipment,
    calculator: spec.calculator,
    materials: spec.materials,
    warnings: DEFAULT_WARNINGS.filter((seconds) => seconds < spec.minutes * 60),
    access: UNDECIDED_ACCESS,
    note: spec.note,
    gradeThresholds: null,
  };
}

/** A subject's sample mocks, resolved against the question bank (server: build or request). */
export async function mockCatalog(subjectKey: string): Promise<readonly AssessmentDefinition[]> {
  const subject = MOCKS[subjectKey];
  if (!subject) return [];
  return Promise.all(subject.mocks.map((spec) => build(subjectKey, spec, subject)));
}

/** One mock by its slug, or null. */
export async function findMock(subjectKey: string, slug: string): Promise<AssessmentDefinition | null> {
  const subject = MOCKS[subjectKey];
  const spec = subject?.mocks.find((entry) => entry.slug === slug);
  return subject && spec ? build(subjectKey, spec, subject) : null;
}

/** Every subject's mock slugs, for prerendering cover pages. */
export function mockSlugs(): readonly { readonly subjectKey: string; readonly slug: string }[] {
  return Object.entries(MOCKS).flatMap(([subjectKey, subject]) => subject.mocks.map((spec) => ({ subjectKey, slug: spec.slug })));
}
