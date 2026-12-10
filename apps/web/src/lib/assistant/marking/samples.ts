import type { Inline } from "@/data/learning/model";
import type { FeedbackPoint, FeedbackStatus } from "./feedback";

/*
 * SYNTHETIC SAMPLE ANSWERS and their prewritten feedback (Phase 1B.7D), for three of the Physics
 * 0625 sample topical questions. Written for this prototype to show the answer-feedback design; not
 * produced by AI and not an examiner's marking. Every point refers to a mark point of the question's
 * own sample mark scheme (`data/learning/physics/schemes.ts`) and every mistake to one of that
 * scheme's listed mistakes, by position, so nothing outside the scheme is invented. The sample
 * marker only recognises these exact answers: any other answer is "unable to assess", never given
 * a mark from an unrelated sample. Loaded only when a student asks for feedback.
 */

export interface SampleAnswer {
  /** "tq:physics.thermal-physics:04#a/partial" */
  readonly id: string;
  readonly questionId: string;
  readonly partId: string;
  /** "Sample answer A · partly right". */
  readonly label: string;
  readonly text: string;
  readonly kind: "typed" | "maths";
  readonly status: Extract<FeedbackStatus, "estimate" | "low-confidence">;
  readonly points: readonly FeedbackPoint[];
  readonly summary: readonly Inline[];
  /** Positions in the question scheme's `mistakes` list that this answer shows. */
  readonly mistakes: readonly number[];
  readonly improvements: readonly (readonly Inline[])[];
  /** The sample answer that improves on this one (its text is shown as the improved answer). */
  readonly improvedBy: string | null;
}

const CONVECTION = "tq:physics.thermal-physics:04";
const RUNNER = "tq:physics.motion:02";
const TROLLEY = "tq:physics.motion:05";

export const SAMPLE_ANSWERS: readonly SampleAnswer[] = [
  /* ---------- Convection current (4 marks, extended response) ---------- */
  {
    id: `${CONVECTION}#a/partial`,
    questionId: CONVECTION,
    partId: "a",
    label: "Sample answer A · partly right",
    text: "The heater warms the air next to it. Heat rises, so the warm air goes up to the ceiling. Colder air sinks to take its place near the heater, so the air goes round the room.",
    kind: "typed",
    status: "estimate",
    points: [
      { pointId: "a1", marks: 1, status: "awarded", comment: ["The answer says the air next to the heater is heated."], evidence: "The heater warms the air next to it" },
      { pointId: "a2", marks: 1, status: "missed", comment: ["Nothing says the warm air expands or that its particles move further apart."] },
      {
        pointId: "a3",
        marks: 1,
        status: "missed",
        comment: ["“Heat rises” is on the scheme's don't-accept list. The point needs the link: the air's density decreases, so the warm air rises."],
        evidence: "Heat rises, so the warm air goes up",
      },
      {
        pointId: "a4",
        marks: 1,
        status: "awarded",
        comment: ["Cooler air sinking to take the warm air's place is the scheme's fourth point. Saying it is denser makes it secure."],
        evidence: "Colder air sinks to take its place",
      },
    ],
    summary: ["Two of the four marking points: the start and the end of the current are there, but the middle step (expansion and density) is missing."],
    mistakes: [0],
    improvements: [
      ["Say what happens to the warm air: it expands because its particles move further apart."],
      ["Replace “heat rises” with the reason: the warm air is less dense, so it rises."],
      ["Call the sinking air “cooler, denser air” to link it to density too."],
    ],
    improvedBy: `${CONVECTION}#a/full`,
  },
  {
    id: `${CONVECTION}#a/full`,
    questionId: CONVECTION,
    partId: "a",
    label: "Sample answer B · improved",
    text: "Air near the heater is heated, so its particles gain kinetic energy and move further apart. The air expands and its density decreases, so the warm air rises. Cooler, denser air sinks to take its place near the heater, where it is heated in turn, so a convection current circulates around the room.",
    kind: "typed",
    status: "estimate",
    points: [
      { pointId: "a1", marks: 1, status: "awarded", comment: ["Air near the heater is heated, and its particles gain kinetic energy."], evidence: "Air near the heater is heated" },
      { pointId: "a2", marks: 1, status: "awarded", comment: ["The particles move further apart and the air expands."], evidence: "move further apart. The air expands" },
      { pointId: "a3", marks: 1, status: "awarded", comment: ["Density decreasing is linked to the warm air rising."], evidence: "its density decreases, so the warm air rises" },
      { pointId: "a4", marks: 1, status: "awarded", comment: ["Cooler, denser air sinks to replace it, completing the current."], evidence: "Cooler, denser air sinks to take its place" },
    ],
    summary: ["All four marking points, in a clear order: heating, expansion, density and rising, then sinking to complete the current."],
    mistakes: [],
    improvements: [["Nothing to add for the marks. Keep the same order in your own answers: cause, then effect."]],
    improvedBy: null,
  },
  {
    id: `${CONVECTION}#a/unclear`,
    questionId: CONVECTION,
    partId: "a",
    label: "Sample answer C · hard to judge",
    text: "The air by the heater gets hot and becomes lighter so it floats up, and other air moves in.",
    kind: "typed",
    status: "low-confidence",
    points: [
      { pointId: "a1", marks: 1, status: "awarded", comment: ["The air by the heater is heated."], evidence: "The air by the heater gets hot" },
      { pointId: "a2", marks: 1, status: "missed", comment: ["Nothing about the air expanding or its particles moving apart."] },
      {
        pointId: "a3",
        marks: 1,
        status: "unclear",
        comment: ["“Lighter” may mean less dense, but the scheme asks for density. A teacher may or may not accept it: check the mark scheme yourself."],
        evidence: "becomes lighter so it floats up",
      },
      {
        pointId: "a4",
        marks: 1,
        status: "unclear",
        comment: ["“Other air moves in” doesn't say the air is cooler or that it sinks. It may not be enough for this point."],
        evidence: "other air moves in",
      },
    ],
    summary: ["One point is clear. Two could go either way, so this estimate counts only the clear one."],
    mistakes: [],
    improvements: [
      ["Use the scientific word: “less dense”, not “lighter”."],
      ["Say where the replacing air comes from and how it moves: cooler, denser air sinks."],
      ["Add the missing middle step: the air expands as its particles move further apart."],
    ],
    improvedBy: `${CONVECTION}#a/full`,
  },

  /* ---------- Average speed calculation (2 marks, maths) ---------- */
  {
    id: `${RUNNER}#a/inverted`,
    questionId: RUNNER,
    partId: "a",
    label: "Sample answer A · divided the wrong way",
    text: "52 ÷ 400 = 0.13 m/s",
    kind: "maths",
    status: "estimate",
    points: [
      { pointId: "a1", marks: 1, status: "missed", comment: ["The working divides time by distance. The method is distance ÷ time."], evidence: "52 ÷ 400" },
      { pointId: "a2", marks: 1, status: "missed", comment: ["0.13 m/s follows from the wrong division, so the answer mark isn't earned."], evidence: "0.13 m/s" },
    ],
    summary: ["No marks: the division is the wrong way round. A runner at 0.13 m/s would take about 50 minutes for 400 m, which is a useful check."],
    mistakes: [0],
    improvements: [["Write the equation first, v = s ÷ t, then put in the distance (400 m) and the time (52 s)."], ["Check the answer is sensible: 400 m in under a minute is several metres every second."]],
    improvedBy: `${RUNNER}#a/full`,
  },
  {
    id: `${RUNNER}#a/full`,
    questionId: RUNNER,
    partId: "a",
    label: "Sample answer B · with working",
    text: "v = s ÷ t = 400 ÷ 52 = 7.69 so 7.7 m/s",
    kind: "maths",
    status: "estimate",
    points: [
      { pointId: "a1", marks: 1, status: "awarded", comment: ["The equation and the substitution are shown."], evidence: "v = s ÷ t = 400 ÷ 52" },
      { pointId: "a2", marks: 1, status: "awarded", comment: ["7.7 m/s, rounded sensibly, with its unit."], evidence: "7.7 m/s" },
    ],
    summary: ["Both marks: the method is shown and the answer has a sensible number of figures."],
    mistakes: [],
    improvements: [["Nothing to add. Showing the substitution protects the method mark if a later step goes wrong."]],
    improvedBy: null,
  },
  {
    id: `${RUNNER}#a/bare`,
    questionId: RUNNER,
    partId: "a",
    label: "Sample answer C · answer only",
    text: "7.7",
    kind: "maths",
    status: "low-confidence",
    points: [
      {
        pointId: "a1",
        marks: 1,
        status: "unclear",
        comment: ["No working is shown. This sample mark scheme doesn't say whether a correct answer alone earns the method mark, so it isn't counted."],
      },
      { pointId: "a2", marks: 1, status: "awarded", comment: ["7.7 matches the expected answer; the unit is printed after the answer box."], evidence: "7.7" },
    ],
    summary: ["The answer is right. Whether the method mark is given without working depends on the scheme's rules, so check it yourself."],
    mistakes: [],
    improvements: [["Show the equation and the substitution (400 ÷ 52) so the method mark is never in doubt."]],
    improvedBy: `${RUNNER}#a/full`,
  },

  /* ---------- Measuring average speed (4 marks, any 4 from 5) ---------- */
  {
    id: `${TROLLEY}#a/partial`,
    questionId: TROLLEY,
    partId: "a",
    label: "Sample answer A · equipment only",
    text: "Use a stopwatch to time the trolley going down the ramp.",
    kind: "typed",
    status: "estimate",
    points: [
      { pointId: "a1", marks: 1, status: "missed", comment: ["The distance (the ramp's length) isn't measured, and no ruler or tape is named."] },
      { pointId: "a2", marks: 1, status: "awarded", comment: ["Timing the trolley with a stopwatch."], evidence: "Use a stopwatch to time the trolley" },
      { pointId: "a3", marks: 1, status: "missed", comment: ["Nothing says how the speed is worked out from the measurements."] },
      { pointId: "a4", marks: 1, status: "missed", comment: ["No repeats or mean."] },
      { pointId: "a5", marks: 1, status: "missed", comment: ["Nothing about releasing the trolley the same way each time."] },
    ],
    summary: ["One point: the time measurement. Speed needs a distance too, and the answer should say how the speed is calculated."],
    mistakes: [1],
    improvements: [
      ["Name both measurements: the length of the ramp (metre rule or tape measure) and the time (stopwatch)."],
      ["Say how to calculate it: average speed = distance ÷ time."],
      ["Add one way to make it reliable: repeat, take a mean, and release from the same point."],
    ],
    improvedBy: `${TROLLEY}#a/full`,
  },
  {
    id: `${TROLLEY}#a/full`,
    questionId: TROLLEY,
    partId: "a",
    label: "Sample answer B · more than enough",
    text: "Measure the length of the ramp with a metre rule. Release the trolley from the top without pushing it and time how long it takes to reach the bottom with a stopwatch. Repeat three times and find the mean time. Average speed = distance ÷ mean time.",
    kind: "typed",
    status: "estimate",
    points: [
      { pointId: "a1", marks: 1, status: "awarded", comment: ["The ramp's length, measured with a metre rule."], evidence: "Measure the length of the ramp with a metre rule" },
      { pointId: "a2", marks: 1, status: "awarded", comment: ["The time, measured with a stopwatch."], evidence: "time how long it takes … with a stopwatch" },
      { pointId: "a3", marks: 1, status: "awarded", comment: ["The calculation: distance ÷ time."], evidence: "Average speed = distance ÷ mean time" },
      { pointId: "a4", marks: 1, status: "awarded", comment: ["Repeats and a mean time."], evidence: "Repeat three times and find the mean time" },
      { pointId: "a5", marks: 1, status: "awarded", comment: ["Released from the same point without a push."], evidence: "Release the trolley from the top without pushing it" },
    ],
    summary: ["Five marking points for a 4-mark question: the estimate is capped at 4, as the scheme says “any 4 from”."],
    mistakes: [],
    improvements: [["Nothing to add. In the exam, four clear points are enough; spend spare time checking other answers."]],
    improvedBy: null,
  },
];

/** The sample answers for one written part (what "Try a sample answer" offers). */
export function sampleAnswersFor(questionId: string, partId: string): readonly SampleAnswer[] {
  return SAMPLE_ANSWERS.filter((sample) => sample.questionId === questionId && sample.partId === partId);
}
