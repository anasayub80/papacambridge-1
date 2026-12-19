import type { Inline, MathNode } from "@/data/mcq/model";

/*
 * The Ultra AI Reasoning page's design preview (owner brief, 19 Dec 2026, Phase 5). Nothing is built:
 * no AI model or provider is chosen. The page shows a PROPOSED layout for step-by-step working, filled
 * with a two-stage mechanics question and its working, both written in advance for this page in our own
 * words. It is not AI output, and the page says so. Plain data (the MCQ content model's inline text and
 * maths), prepared on the server and drawn by the solver's own maths renderer.
 */

export interface ReasoningStep {
  /** What is being done, in a few words: "Work out the acceleration". */
  readonly label: string;
  /** Why, in a sentence. */
  readonly text: string;
  /** The working, as maths. */
  readonly working: readonly MathNode[];
}

export interface UltraAiReasoningDemoSetup {
  /** "Step-by-step reasoning" */
  readonly title: string;
  /** "Sample question · Mechanics, two stages" */
  readonly detail: string;
  /** The question's set-up, then its parts. */
  readonly question: readonly Inline[];
  readonly parts: readonly { readonly label: string; readonly text: readonly Inline[] }[];
  readonly steps: readonly ReasoningStep[];
  /** The final answers, one per part. */
  readonly answers: readonly { readonly label: string; readonly value: readonly MathNode[] }[];
}

const v = (name: string): MathNode => ({ v: name });
const t = (n: string): MathNode[] => [v("t"), { sub: [n] }];
const s = (n: string): MathNode[] => [v("s"), { sub: [n] }];
const MS2: MathNode[] = ["\u00a0m/s", { sup: ["2"] }];

const STEPS: readonly ReasoningStep[] = [
  {
    label: "Read the question",
    text: "Split the journey into its two stages and list what each one gives.",
    // No-break spaces keep each given whole when the line wraps on a phone.
    working: [v("u"), "\u00a0=\u00a00,  ", v("v"), "\u00a0=\u00a010\u00a0m/s,  ", ...t("1"), "\u00a0=\u00a04\u00a0s;  then ", ...t("2"), "\u00a0=\u00a06\u00a0s at 10\u00a0m/s"],
  },
  {
    label: "Choose an equation for stage 1",
    text: "The speed rises uniformly from rest, so the acceleration is the change in speed divided by the time taken.",
    working: [v("a"), " = ", { frac: [[v("v"), " − ", v("u")], t("1")] }],
  },
  {
    label: "Work out the acceleration",
    text: "Substitute the stage 1 values. This answers part (a).",
    working: [v("a"), " = ", { frac: [["10 − 0"], ["4"]] }, " = 2.5", ...MS2],
  },
  {
    label: "Find the distance in stage 1",
    text: "With uniform acceleration, the average speed is halfway between the start and end speeds.",
    working: [...s("1"), " = ", { frac: [[v("u"), " + ", v("v")], ["2"]] }, " × ", ...t("1"), " = ", { frac: [["0 + 10"], ["2"]] }, " × 4 = 20\u00a0m"],
  },
  {
    label: "Find the distance in stage 2",
    text: "The speed is steady, so the distance is speed multiplied by time.",
    working: [...s("2"), " = ", v("v"), " × ", ...t("2"), " = 10 × 6 = 60\u00a0m"],
  },
  {
    label: "Add the two stages",
    text: "The total distance is the sum of both stages. This answers part (b).",
    working: [v("s"), " = ", ...s("1"), " + ", ...s("2"), " = 20 + 60 = 80\u00a0m"],
  },
];

export function ultraAiReasoningDemoSetup(): UltraAiReasoningDemoSetup {
  return {
    title: "Step-by-step reasoning",
    detail: "Sample question · Mechanics, two stages",
    question: ["A cyclist starts from rest and speeds up uniformly to 10\u00a0m/s in 4\u00a0s. She then rides at a steady 10\u00a0m/s for another\u00a06\u00a0s."],
    parts: [
      { label: "(a)", text: ["Calculate her acceleration."] },
      { label: "(b)", text: ["Calculate the total distance she travels in the 10\u00a0s."] },
    ],
    steps: STEPS,
    answers: [
      { label: "(a)", value: ["2.5", ...MS2] },
      { label: "(b)", value: ["80\u00a0m"] },
    ],
  };
}
