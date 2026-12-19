/*
 * The AI Instructor 24/7 Calling page's design preview (owner brief, 19 Dec 2026, Phase 5: "AI
 * Instructor: demonstrate the approved calling interface"). No calling interface is built or approved,
 * so the page shows a PROPOSED call window, labelled as a design preview: a short guided lesson written
 * in advance for this page (a neutral physics idea in our own words), played as captions. Nothing calls,
 * listens, plays sound, records or sends anything. Plain data, prepared on the server.
 */

export type CallSpeaker = "instructor" | "student";

export interface CallLine {
  readonly speaker: CallSpeaker;
  /** The lesson step this line belongs to, for the step list ("The idea"). */
  readonly step: string;
  /** The caption, in the speaker's words. */
  readonly text: string;
}

export interface AiInstructorDemoSetup {
  /** "Guided lesson" */
  readonly title: string;
  /** "Sample topic: density · Physics" */
  readonly detail: string;
  /** The lesson's topic as the call window names it. */
  readonly topic: string;
  readonly lines: readonly CallLine[];
  /** What the call's end screen lists as covered. */
  readonly covered: readonly string[];
}

const LINES: readonly CallLine[] = [
  {
    speaker: "instructor",
    step: "Welcome",
    text: "Hi. Today’s idea is density: how much mass is packed into each cubic centimetre of a material.",
  },
  {
    speaker: "student",
    step: "Your question",
    text: "So is a heavy object always dense?",
  },
  {
    speaker: "instructor",
    step: "The idea",
    text: "Not always. Density is mass divided by volume. A large log can be heavy, yet less dense than a small steel bolt.",
  },
  {
    speaker: "instructor",
    step: "Try one",
    text: "Try this. A block has a mass of 60 g and a volume of 20 cm³. What is its density?",
  },
  {
    speaker: "student",
    step: "Your answer",
    text: "60 divided by 20, so 3 grams per cubic centimetre.",
  },
  {
    speaker: "instructor",
    step: "Recap",
    text: "Exactly: 3 g/cm³. The unit comes from the division too: grams over cubic centimetres.",
  },
];

export function aiInstructorDemoSetup(): AiInstructorDemoSetup {
  return {
    title: "Guided lesson",
    detail: "Sample topic: density · Physics",
    topic: "Density",
    lines: LINES,
    covered: ["Density is mass divided by volume", "Worked example: 60 g ÷ 20 cm³ = 3 g/cm³", "The unit follows the division: g/cm³"],
  };
}
