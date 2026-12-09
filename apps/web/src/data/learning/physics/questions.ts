import { figure, p, table } from "../build";
import type { QuestionStimulus, TopicQuestion } from "../model";
import { writtenQuestion } from "../question-kit";

/*
 * Physics 0625 sample topical questions (Phase 1B.4): ORIGINAL SYNTHETIC questions in the style of
 * a theory or practical paper, each filed under a synthetic sample paper of the subject's listing.
 * The sample PDFs do not contain them (pages say so). Mark schemes live in `schemes.ts`, which the
 * workspace loads only when the student reviews an answer. Multiple-choice questions come from the
 * 1B.3 MCQ bank instead (one engine).
 */

const SUBJECT = "caie/igcse/physics-0625";
const SYLLABUS = "sample/physics/v1";
const q = writtenQuestion(SUBJECT, SYLLABUS, "physics");

export const PHYSICS_STIMULI: readonly QuestionStimulus[] = [
  {
    id: "stim:physics.thermal-physics:block",
    intro: "Use this information to answer the next two questions.",
    blocks: [
      p("A student heats a 0.80 kg aluminium block with a 50 W electric heater for 300 s. The temperature of the block rises from 20 °C to 40 °C."),
      table(
        ["Quantity", "Value"],
        [
          ["mass of block", "0.80 kg"],
          ["power of heater", "50 W"],
          ["heating time", "300 s"],
          ["start temperature", "20 °C"],
          ["final temperature", "40 °C"],
        ],
        "The student's measurements",
      ),
    ],
  },
];

export const PHYSICS_QUESTIONS: readonly TopicQuestion[] = [
  /* ---------- Motion ---------- */
  q({
    id: "tq:physics.motion:01",
    sub: "motion.speed-and-velocity",
    kind: "short",
    paper: "2025-mj-42",
    number: 1,
    difficulty: 1,
    parts: [{ id: "a", label: "", marks: 1, response: "text", stem: [p("State the difference between speed and velocity.")], lines: 2 }],
  }),
  q({
    id: "tq:physics.motion:02",
    sub: "motion.speed-and-velocity",
    kind: "calculation",
    paper: "2024-on-41",
    number: 2,
    difficulty: 1,
    calculator: true,
    intro: [p("A runner completes a 400 m race in 52 s.")],
    parts: [
      { id: "a", label: "(a)", marks: 2, response: "numeric", stem: [p("Calculate the average speed of the runner.")], answerLine: { label: "speed", unit: "m/s" } },
      { id: "b", label: "(b)", marks: 1, response: "text", stem: [p("Explain why the runner's speed at the finish line may be different from your answer to (a).")], lines: 2 },
    ],
  }),
  q({
    id: "tq:physics.motion:03",
    sub: "motion.motion-graphs",
    kind: "structured",
    paper: "2023-mj-43",
    number: 3,
    difficulty: 2,
    calculator: true,
    intro: [
      p("The graph shows how the speed of a car changes during a short journey."),
      figure(
        { kind: "graph", x: { label: "time / s", max: 20, step: 5 }, y: { label: "speed / (m/s)", max: 12, step: 2 }, series: [{ points: [[0, 0], [5, 10], [15, 10], [20, 0]] }] },
        "Speed–time graph. The speed rises in a straight line from 0 at 0 s to 10 m/s at 5 s, stays at 10 m/s until 15 s, then falls in a straight line to 0 at 20 s.",
      ),
    ],
    parts: [
      { id: "a", label: "(a)", marks: 1, response: "text", stem: [p("Describe the motion of the car between 5 s and 15 s.")], lines: 2 },
      { id: "b", label: "(b)", marks: 2, response: "numeric", stem: [p("Calculate the acceleration of the car during the first 5 s.")], answerLine: { label: "acceleration", unit: "m/s²" } },
      { id: "c", label: "(c)", marks: 3, response: "numeric", stem: [p("Calculate the total distance travelled by the car.")], answerLine: { label: "distance", unit: "m" } },
    ],
  }),
  q({
    id: "tq:physics.motion:04",
    sub: "motion.motion-graphs",
    kind: "short",
    paper: "2022-on-42",
    number: 4,
    difficulty: 2,
    parts: [
      {
        id: "a",
        label: "",
        marks: 2,
        response: "drawing",
        stem: [
          p("An object moves at a constant speed for some time and then stops. On the axes, sketch the distance–time graph for its motion."),
          figure({ kind: "graph", x: { label: "time", max: 10, step: 2 }, y: { label: "distance", max: 10, step: 2 }, series: [] }, "Empty axes: distance on the vertical axis, time on the horizontal axis."),
        ],
      },
    ],
  }),
  q({
    id: "tq:physics.motion:05",
    sub: "motion.speed-and-velocity",
    kind: "extended",
    paper: "2024-mj-62",
    number: 1,
    difficulty: 2,
    intro: [p("A student wants to find the average speed of a trolley as it rolls down a ramp.")],
    parts: [{ id: "a", label: "", marks: 4, response: "long-text", stem: [p("Describe how the student could measure the average speed of the trolley. Include the measurements and the equipment needed.")], lines: 6 }],
  }),

  /* ---------- Thermal physics ---------- */
  q({
    id: "tq:physics.thermal-physics:01",
    sub: "thermal-physics.kinetic-particle-model",
    kind: "short",
    paper: "2025-on-41",
    number: 5,
    difficulty: 1,
    parts: [{ id: "a", label: "", marks: 2, response: "text", stem: [p("Describe the arrangement and the motion of the particles in a gas.")], lines: 3 }],
  }),
  q({
    id: "tq:physics.thermal-physics:02",
    sub: "thermal-physics.specific-heat-capacity",
    kind: "calculation",
    paper: "2024-mj-42",
    number: 6,
    difficulty: 2,
    calculator: true,
    stimulusId: "stim:physics.thermal-physics:block",
    parts: [
      { id: "a", label: "(a)", marks: 2, response: "numeric", stem: [p("Calculate the energy supplied by the heater.")], answerLine: { label: "energy", unit: "J" } },
      {
        id: "b",
        label: "(b)",
        marks: 2,
        response: "numeric",
        stem: [p("Calculate the specific heat capacity of aluminium from these results.")],
        answerLine: { label: "specific heat capacity", unit: "J/(kg °C)" },
      },
    ],
  }),
  q({
    id: "tq:physics.thermal-physics:03",
    sub: "thermal-physics.specific-heat-capacity",
    kind: "structured",
    paper: "2024-mj-42",
    number: 7,
    difficulty: 3,
    stimulusId: "stim:physics.thermal-physics:block",
    parts: [
      { id: "a", label: "(a)", marks: 2, response: "text", stem: [p("The student's value is higher than the accepted value for aluminium. Suggest why.")], lines: 3 },
      { id: "b", label: "(b)", marks: 1, response: "text", stem: [p("Suggest one change to the experiment that would make the result more accurate.")], lines: 2 },
    ],
  }),
  q({
    id: "tq:physics.thermal-physics:04",
    sub: "thermal-physics.thermal-transfer",
    kind: "extended",
    paper: "2023-on-41",
    number: 4,
    difficulty: 2,
    parts: [{ id: "a", label: "", marks: 4, response: "long-text", stem: [p("A heater is placed near the floor of a cold room. Explain how a convection current forms in the air of the room.")], lines: 6 }],
  }),
  q({
    id: "tq:physics.thermal-physics:05",
    sub: "thermal-physics.kinetic-particle-model",
    kind: "calculation",
    paper: "2022-mj-41",
    number: 5,
    difficulty: 3,
    calculator: true,
    intro: [p("A fixed mass of gas has a volume of 200 cm³ at a pressure of 100 kPa. It is compressed slowly to a volume of 80 cm³. The temperature does not change.")],
    parts: [
      { id: "a", label: "(a)", marks: 2, response: "numeric", stem: [p("Calculate the new pressure of the gas.")], answerLine: { label: "pressure", unit: "kPa" } },
      {
        id: "b",
        label: "(b)",
        marks: 2,
        response: "long-text",
        stem: [p("Explain, in terms of particles, why the pressure increases when the volume decreases.")],
        lines: 3,
      },
    ],
  }),
];
