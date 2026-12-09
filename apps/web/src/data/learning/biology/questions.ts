import { figure, p, table } from "../build";
import type { QuestionStimulus, TopicQuestion } from "../model";
import { writtenQuestion } from "../question-kit";

/*
 * Biology 0610 sample topical questions (Phase 1B.4): ORIGINAL SYNTHETIC questions in the style of
 * a theory or practical paper, filed under synthetic sample papers that do not contain them. Mark
 * schemes live in `schemes.ts`; multiple-choice questions come from the 1B.3 MCQ bank.
 */

const SUBJECT = "caie/igcse/biology-0610";
const SYLLABUS = "sample/biology/v1";
const q = writtenQuestion(SUBJECT, SYLLABUS, "biology");

export const BIOLOGY_STIMULI: readonly QuestionStimulus[] = [
  {
    id: "stim:biology.movement-in-and-out-of-cells:potato",
    intro: "Use this information to answer the next two questions.",
    blocks: [
      p("A student cut five cylinders of potato, each with a mass of 2.50 g. She placed each cylinder in a different sucrose solution for 30 minutes, then dried and weighed it."),
      table(
        ["Sucrose / (mol/dm³)", "Start mass / g", "End mass / g", "Change in mass / %"],
        [
          ["0.0", "2.50", "2.80", "+12.0"],
          ["0.2", "2.50", "2.65", "+6.0"],
          ["0.4", "2.50", "2.45", "…"],
          ["0.6", "2.50", "2.30", "−8.0"],
          ["0.8", "2.50", "2.20", "−12.0"],
        ],
        "The student's results",
      ),
    ],
  },
];

export const BIOLOGY_QUESTIONS: readonly TopicQuestion[] = [
  /* ---------- Cells ---------- */
  q({
    id: "tq:biology.cells:01",
    sub: "cells.cell-structure",
    kind: "structured",
    paper: "2025-mj-41",
    number: 1,
    difficulty: 1,
    intro: [
      p("The diagram shows a cell from a leaf."),
      figure(
        {
          kind: "cell",
          plant: true,
          labels: [
            { letter: "A", part: "chloroplast" },
            { letter: "B", part: "nucleus" },
            { letter: "C", part: "wall" },
            { letter: "D", part: "vacuole" },
          ],
        },
        "Diagram of a plant cell with four labels: A points to a small oval structure in the cytoplasm, B to a round structure, C to the outer boundary and D to a large central space.",
      ),
    ],
    parts: [
      { id: "a-i", label: "(a)(i)", marks: 1, response: "text", stem: [p("Identify structure A.")], lines: 1 },
      { id: "a-ii", label: "(a)(ii)", marks: 1, response: "text", stem: [p("Identify structure C.")], lines: 1 },
      { id: "b", label: "(b)", marks: 1, response: "text", stem: [p("State the function of structure B.")], lines: 2 },
      { id: "c", label: "(c)", marks: 1, response: "text", stem: [p("Name one structure in this cell that is not found in an animal cell.")], lines: 1 },
    ],
  }),
  q({
    id: "tq:biology.cells:02",
    sub: "cells.specialised-cells",
    kind: "short",
    paper: "2024-on-42",
    number: 2,
    difficulty: 1,
    parts: [{ id: "a", label: "", marks: 2, response: "text", stem: [p("Explain how a root hair cell is adapted for absorbing water from the soil.")], lines: 3 }],
  }),
  q({
    id: "tq:biology.cells:03",
    sub: "cells.magnification",
    kind: "calculation",
    paper: "2023-mj-42",
    number: 3,
    difficulty: 2,
    calculator: true,
    intro: [p("A student draws a cheek cell seen through a microscope. The drawing is 36 mm wide. The actual width of the cell is 0.060 mm.")],
    parts: [
      { id: "a", label: "(a)", marks: 2, response: "numeric", stem: [p("Calculate the magnification of the drawing.")], answerLine: { label: "magnification", prefix: "×" } },
      { id: "b", label: "(b)", marks: 1, response: "numeric", stem: [p("Convert the actual width of the cell to micrometres.")], answerLine: { label: "width", unit: "µm" } },
    ],
  }),
  q({
    id: "tq:biology.cells:04",
    sub: "cells.specialised-cells",
    kind: "extended",
    paper: "2022-on-41",
    number: 4,
    difficulty: 3,
    parts: [
      {
        id: "a",
        label: "",
        marks: 4,
        response: "long-text",
        stem: [p("Describe the levels of organisation in a multicellular organism. Use the heart and the circulatory system as examples.")],
        lines: 6,
      },
    ],
  }),

  /* ---------- Movement in and out of cells ---------- */
  q({
    id: "tq:biology.movement-in-and-out-of-cells:01",
    sub: "movement-in-and-out-of-cells.osmosis",
    kind: "structured",
    paper: "2025-mj-62",
    number: 1,
    difficulty: 2,
    calculator: true,
    stimulusId: "stim:biology.movement-in-and-out-of-cells:potato",
    parts: [
      { id: "a", label: "(a)", marks: 2, response: "numeric", stem: [p("Calculate the percentage change in mass for the cylinder in 0.4 mol/dm³ sucrose.")], answerLine: { label: "change in mass", unit: "%" } },
      { id: "b", label: "(b)", marks: 3, response: "long-text", stem: [p("Explain why the cylinder in 0.0 mol/dm³ sucrose (distilled water) gained mass.")], lines: 4 },
    ],
  }),
  q({
    id: "tq:biology.movement-in-and-out-of-cells:02",
    sub: "movement-in-and-out-of-cells.osmosis",
    kind: "short",
    paper: "2025-mj-62",
    number: 2,
    difficulty: 3,
    stimulusId: "stim:biology.movement-in-and-out-of-cells:potato",
    parts: [
      {
        id: "a",
        label: "(a)",
        marks: 1,
        response: "numeric",
        stem: [p("Use the results to estimate the sucrose concentration that has the same water potential as the potato cells.")],
        answerLine: { label: "concentration", unit: "mol/dm³" },
      },
      { id: "b", label: "(b)", marks: 1, response: "text", stem: [p("State one variable the student should keep constant.")], lines: 1 },
    ],
  }),
  q({
    id: "tq:biology.movement-in-and-out-of-cells:03",
    sub: "movement-in-and-out-of-cells.diffusion",
    kind: "short",
    paper: "2024-mj-41",
    number: 5,
    difficulty: 1,
    parts: [{ id: "a", label: "", marks: 2, response: "text", stem: [p("Define the term diffusion.")], lines: 3 }],
  }),
  q({
    id: "tq:biology.movement-in-and-out-of-cells:04",
    sub: "movement-in-and-out-of-cells.active-transport",
    kind: "extended",
    paper: "2023-on-42",
    number: 6,
    difficulty: 3,
    intro: [p("Root hair cells take in nitrate ions from the soil by active transport.")],
    parts: [{ id: "a", label: "", marks: 4, response: "long-text", stem: [p("Explain why active transport is needed, and describe how it takes place.")], lines: 6 }],
  }),
];
