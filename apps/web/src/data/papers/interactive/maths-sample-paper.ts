import { figure, frac, m, math, p, sup, table, v } from "../../learning/build";
import { LEARNING_CONTENT_VERSION } from "../../learning/model";
import type { InteractivePaper, PaperField, PaperPart } from "./model";

/*
 * The mathematics sample question paper, retyped for answering online (option B prototype). The
 * source is PapaCambridge's own SYNTHETIC sample PDF ("sample-maths-qp", listed as 0580 May/June
 * 2025 Paper 42 in the sample listing): original questions, invented marks, no board content.
 *
 * Retyping notes (to be checked by a proofreader against the PDF):
 * - Question 5's table is turned on its side (one row per time group) so it fits a phone; the
 *   numbers are unchanged.
 * - Question 11(b) adds brackets around each number for clarity; the PDF prints none.
 * - Questions 7 and 9 have a single part, so they are numbered as the mark scheme numbers them
 *   ("7", "9") without the PDF's "(a)".
 * - The PDF states "Total: 48 marks", but its parts add up to 43. The total here is computed from the
 *   parts (43); the PDF is left as it is and the mismatch is reported.
 */

const PAPER = "caie/igcse/mathematics-0580/2025-mj-42";

const x = v("x");
const one = (answerLine?: PaperField["answerLine"]): PaperField => ({ id: "", response: "numeric", ...(answerLine ? { answerLine } : {}) });
const lines = (count: number): PaperField => ({ id: "", response: "text", lines: count });

type Tags = Pick<PaperPart, "topicId" | "subtopicId">;
const tag = (topic: string, subtopic: string): Tags => ({ topicId: `maths.${topic}`, subtopicId: `maths.${topic}.${subtopic}` });

const NUMBER_FDP = tag("number", "fractions-decimals-and-percentages");
const STANDARD_FORM = tag("number", "standard-form");
const EQUATIONS = tag("algebra", "equations");
const EXPRESSIONS = tag("algebra", "expressions-and-formulae");
const SEQUENCES = tag("algebra", "sequences");
const QUADRATIC = tag("functions-and-graphs", "quadratic-graphs");
const RIGHT_TRIANGLES = tag("trigonometry", "right-angled-triangles");
const AVERAGES = tag("statistics", "averages-and-spread");
const TREES = tag("probability", "tree-diagrams");
const AREA = tag("mensuration", "perimeter-and-area");

/** y = x² − 2x − 3 from x = −2 to 4, every 0.25. */
const CURVE: [number, number][] = Array.from({ length: 25 }, (_, i) => {
  const at = -2 + i * 0.25;
  return [at, Math.round((at * at - 2 * at - 3) * 10000) / 10000];
});

export const MATHS_SAMPLE_PAPER: InteractivePaper = {
  id: PAPER,
  version: LEARNING_CONTENT_VERSION,
  subjectKey: "caie/igcse/mathematics-0580",
  syllabusVersion: "sample/maths/v1",
  item: "2025-mj-42",
  title: "Mathematics sample paper",
  timeNote: "Time: 1 hour (sample)",
  calculatorNote: "Calculator allowed from question 4",
  instructions: [
    "Answer all questions in the spaces provided.",
    "Show your working; marks may be given for a correct method.",
    "The number of marks is shown in brackets [\u00a0] after each part.",
  ],
  totalMarks: 43,
  transcription: {
    source: "PapaCambridge synthetic sample question paper and mark scheme (sample-maths-qp, sample-maths-ms)",
    proofreadBy: null,
  },
  questions: [
    {
      id: "q1",
      number: 1,
      intro: [],
      parts: [
        {
          id: "1a",
          label: "(a)",
          marks: 2,
          kind: "calculation",
          ...NUMBER_FDP,
          stem: [p("Work out ", m(frac(["3"], ["4"]), " + ", frac(["2"], ["5"])), ". Give your answer as a mixed number.")],
          working: 3,
          fields: [one()],
        },
        {
          id: "1b",
          label: "(b)",
          marks: 1,
          kind: "short",
          ...STANDARD_FORM,
          stem: [p("Write 0.000 482 in standard form.")],
          working: 0,
          fields: [one()],
        },
      ],
    },
    {
      id: "q2",
      number: 2,
      intro: [],
      parts: [
        {
          id: "2a",
          label: "(a)",
          marks: 2,
          kind: "calculation",
          ...EQUATIONS,
          stem: [p("Solve ", m("5", x, " − 7 = 2", x, " + 11"), ".")],
          working: 3,
          fields: [one({ label: "x" })],
        },
        {
          id: "2b",
          label: "(b)",
          marks: 2,
          kind: "short",
          ...EXPRESSIONS,
          stem: [p("Expand and simplify ", m("(2", x, " + 3)(", x, " − 4)"), ".")],
          working: 2,
          fields: [one()],
        },
      ],
    },
    {
      id: "q3",
      number: 3,
      intro: [
        p("The graph of ", m("y = ", x, sup("2"), " − 2", x, " − 3"), " and the line ", m("y = ", x, " − 1"), " are drawn in Figure 1."),
        figure(
          {
            kind: "graph",
            tall: true,
            x: { label: "x", min: -2, max: 4, step: 0.5, labelStep: 1 },
            y: { label: "y", min: -4, max: 8, step: 1, labelStep: 2 },
            series: [
              { points: CURVE, style: "smooth", label: "y = x² − 2x − 3" },
              { points: [[-2, -3], [4, 3]], label: "y = x − 1", labelAt: [-1.95, -3.65] },
            ],
          },
          "Figure 1. Squared grid with x from −2 to 4 and y from −4 to 8. A U-shaped curve, y = x² − 2x − 3, passes through (−2, 5), (0, −3), (1, −4), (2, −3) and (4, 5). A straight line, y = x − 1, passes through (−2, −3), (0, −1) and (4, 3).",
          "Figure 1 (synthetic)",
        ),
      ],
      drawOn: { hint: "Draw on the graph to help you read values, as you would on the paper. Your drawing isn't marked." },
      parts: [
        {
          id: "3a",
          label: "(a)",
          marks: 2,
          kind: "short",
          ...QUADRATIC,
          stem: [p("Use the graph to solve ", m(x, sup("2"), " − 2", x, " − 3 = 0"), ".")],
          working: 0,
          fields: [
            { id: "1", response: "numeric", answerLine: { label: "x" } },
            { id: "2", response: "numeric", answerLine: { label: "x" } },
          ],
        },
        {
          id: "3b",
          label: "(b)",
          marks: 2,
          kind: "short",
          ...QUADRATIC,
          stem: [p("Write down the ", m(x), "-coordinates where the curve meets the line.")],
          working: 0,
          fields: [
            { id: "1", response: "numeric", answerLine: { label: "x" } },
            { id: "2", response: "numeric", answerLine: { label: "x" } },
          ],
        },
      ],
    },
    {
      id: "q4",
      number: 4,
      intro: [
        p("Triangle ABC has a right angle at B."),
        figure(
          { kind: "right-triangle", vertices: ["A", "B", "C"], base: "8 cm", height: "6 cm", angle: "x°" },
          "Figure 2. Triangle ABC with a right angle at B. AB is the base, 8 cm long. BC goes up from B, 6 cm long. AC is the sloping side. Angle x is marked at A.",
          "Figure 2 (synthetic): not drawn to scale",
          0.82,
        ),
      ],
      parts: [
        {
          id: "4a",
          label: "(a)",
          marks: 2,
          kind: "calculation",
          ...RIGHT_TRIANGLES,
          stem: [p("Calculate the length AC.")],
          working: 3,
          fields: [one({ label: "AC", unit: "cm" })],
        },
        {
          id: "4b",
          label: "(b)",
          marks: 2,
          kind: "calculation",
          ...RIGHT_TRIANGLES,
          stem: [p("Calculate angle ", m(x), ", the angle BAC. Give your answer to 1 decimal place.")],
          working: 3,
          fields: [one({ label: "x", unit: "°" })],
        },
      ],
    },
    {
      id: "q5",
      number: 5,
      intro: [
        p("The table shows the times, ", m(v("t")), " minutes, 35 people took to walk to a fictional library."),
        table(
          ["Time (t minutes)", "Frequency"],
          [
            ["0 < t ≤ 5", "4"],
            ["5 < t ≤ 10", "9"],
            ["10 < t ≤ 15", "12"],
            ["15 < t ≤ 20", "7"],
            ["20 < t ≤ 30", "3"],
          ],
        ),
      ],
      parts: [
        {
          id: "5a",
          label: "(a)",
          marks: 4,
          kind: "calculation",
          ...AVERAGES,
          stem: [p("Calculate an estimate of the mean time.")],
          working: 5,
          fields: [one({ unit: "min" })],
        },
        {
          id: "5b",
          label: "(b)",
          marks: 1,
          kind: "short",
          ...AVERAGES,
          stem: [p("Explain why your answer to (a) is an estimate.")],
          working: 0,
          fields: [lines(2)],
        },
      ],
    },
    {
      id: "q6",
      number: 6,
      intro: [
        p("A bag holds 4 red and 6 blue counters. Two counters are taken without replacement."),
        figure(
          {
            kind: "tree",
            stages: ["First counter", "Second counter"],
            first: [
              { outcome: "Red", p: "4/10" },
              { outcome: "Blue", p: "6/10" },
            ],
            second: [
              [
                { outcome: "Red", p: null, blank: "(i)" },
                { outcome: "Blue", p: null, blank: "(ii)" },
              ],
              [
                { outcome: "Red", p: null, blank: "(iii)" },
                { outcome: "Blue", p: null, blank: "(iv)" },
              ],
            ],
          },
          "Figure 3. A probability tree. First counter: Red with probability 4/10, Blue with probability 6/10. After Red, the second counter is Red, blank (i), or Blue, blank (ii). After Blue, the second counter is Red, blank (iii), or Blue, blank (iv).",
          "Figure 3 (synthetic)",
          0.9,
        ),
      ],
      parts: [
        {
          id: "6a",
          label: "(a)",
          marks: 2,
          kind: "short",
          ...TREES,
          stem: [p("Complete the tree diagram.")],
          working: 0,
          fields: [
            { id: "i", response: "numeric", caption: "(i) Red, then red" },
            { id: "ii", response: "numeric", caption: "(ii) Red, then blue" },
            { id: "iii", response: "numeric", caption: "(iii) Blue, then red" },
            { id: "iv", response: "numeric", caption: "(iv) Blue, then blue" },
          ],
        },
        {
          id: "6b",
          label: "(b)",
          marks: 3,
          kind: "calculation",
          ...TREES,
          stem: [p("Find the probability that both counters are the same colour.")],
          working: 4,
          fields: [one()],
        },
      ],
    },
    {
      id: "q7",
      number: 7,
      intro: [],
      parts: [
        {
          id: "7",
          label: "",
          marks: 3,
          kind: "calculation",
          ...EQUATIONS,
          stem: [
            p("Solve the simultaneous equations."),
            math("3 x plus 2 y equals 16", "3", x, " + 2", v("y"), " = 16"),
            math("x minus y equals 2", x, " − ", v("y"), " = 2"),
          ],
          working: 5,
          fields: [
            { id: "x", response: "numeric", answerLine: { label: "x" } },
            { id: "y", response: "numeric", answerLine: { label: "y" } },
          ],
        },
      ],
    },
    {
      id: "q8",
      number: 8,
      intro: [],
      parts: [
        {
          id: "8a",
          label: "(a)",
          marks: 2,
          kind: "short",
          ...SEQUENCES,
          stem: [p("Find the ", m(v("n")), "th term of the sequence 7, 11, 15, 19, …")],
          working: 2,
          fields: [one()],
        },
        {
          id: "8b",
          label: "(b)",
          marks: 1,
          kind: "short",
          ...SEQUENCES,
          stem: [p("Is 101 a term of the sequence? Give a reason.")],
          working: 0,
          fields: [
            {
              id: "choice",
              response: "choice",
              caption: "Is 101 a term?",
              options: [
                { id: "A", content: ["Yes"] },
                { id: "B", content: ["No"] },
              ],
            },
            { id: "reason", response: "text", lines: 2, caption: "Reason" },
          ],
        },
      ],
    },
    {
      id: "q9",
      number: 9,
      intro: [],
      parts: [
        {
          id: "9",
          label: "",
          marks: 3,
          kind: "calculation",
          ...AREA,
          stem: [p("A sector has radius 9 cm and angle 40°. Calculate its area.")],
          working: 4,
          fields: [one({ unit: "cm²" })],
        },
      ],
    },
    {
      id: "q10",
      number: 10,
      intro: [],
      parts: [
        {
          id: "10a",
          label: "(a)",
          marks: 2,
          kind: "short",
          ...EXPRESSIONS,
          stem: [p("Factorise fully ", m("6", x, sup("2"), " − 9", x), ".")],
          working: 0,
          fields: [one()],
        },
        {
          id: "10b",
          label: "(b)",
          marks: 2,
          kind: "short",
          ...EXPRESSIONS,
          stem: [p("Make ", m(v("r")), " the subject of ", m(v("A"), " = 4π", v("r"), sup("2")), ".")],
          working: 2,
          fields: [one({ label: "r" })],
        },
      ],
    },
    {
      id: "q11",
      number: 11,
      intro: [],
      parts: [
        {
          id: "11a",
          label: "(a)",
          marks: 3,
          kind: "calculation",
          ...NUMBER_FDP,
          stem: [p("A price rises by 12% to $33.60. Find the price before the rise.")],
          working: 3,
          fields: [one({ prefix: "$" })],
        },
        {
          id: "11b",
          label: "(b)",
          marks: 2,
          kind: "short",
          ...STANDARD_FORM,
          stem: [p("Write ", m("(3.6 × 10", sup("5"), ") ÷ (1.2 × 10", sup("−2"), ")"), " in standard form.")],
          working: 2,
          fields: [one()],
        },
      ],
    },
  ],
};
