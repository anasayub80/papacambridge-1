/*
 * The homepage feature showcase (owner brief, 17 Dec 2026): five implemented features, each with
 * its own demo. Every screen was recorded from the prototype (a default build, no sign-in, no
 * fixture switch) in headless Chrome over the DevTools protocol, on the synthetic sample papers,
 * questions and courses that ship with it. No real student data appears.
 *
 * `timing` is measured from each recording (seconds into demo-{theme}.mp4): where a step starts,
 * and `still`, a moment when its result is on screen (shown when the demo is paused there).
 * Re-recording a demo means updating its timing.
 */

export type ShowcaseId = "finder" | "viewer" | "answer" | "mcq" | "course";
export type ShowcaseTheme = "light" | "dark";

export interface ShowcaseTiming {
  readonly duration: number;
  readonly steps: readonly { readonly start: number; readonly still: number }[];
}

export interface ShowcaseFeature {
  readonly id: ShowcaseId;
  readonly label: string;
  readonly description: string;
  /** The route the capture comes from, shown in the tile's address bar. */
  readonly path: string;
  /** One caption per step, in order (the phone screens and video chapters follow it). */
  readonly steps: readonly string[];
  readonly timing: Readonly<Record<ShowcaseTheme, ShowcaseTiming>>;
}

/** The lightbox's disclosure, in place of the sample screens' "Sample preview, not a live feature". */
export const SHOWCASE_DISCLOSURE = "Recorded from the PapaCambridge prototype. Papers, questions and lessons are synthetic samples.";

export const SHOWCASE: readonly ShowcaseFeature[] = [
  {
    id: "finder",
    label: "Past paper finder",
    description: "Find a subject's question papers and mark schemes by year, series and paper, then open one.",
    path: "caie / igcse / biology-0610 / past-papers",
    steps: [
      "Choose your subject",
      "Open its past papers",
      "Filter by year and series",
      "Narrow it to one paper",
      "Open the question paper",
    ],
    timing: {
      light: {
        duration: 28.68,
        steps: [
          { start: 1.19, still: 6.83 },
          { start: 7.08, still: 10.08 },
          { start: 10.33, still: 18.03 },
          { start: 18.28, still: 22.98 },
          { start: 23.23, still: 28.13 },
        ],
      },
      dark: {
        duration: 28.82,
        steps: [
          { start: 1.2, still: 6.88 },
          { start: 7.13, still: 10.14 },
          { start: 10.39, still: 18.14 },
          { start: 18.39, still: 23.07 },
          { start: 23.32, still: 28.27 },
        ],
      },
    },
  },
  {
    id: "viewer",
    label: "Past paper viewer",
    description: "Read a question paper with its mark scheme beside it, and mark it up with a highlighter, pen and notes.",
    path: "biology-0610 / past-papers / 2025-mj-42",
    steps: [
      "Read the question paper",
      "Open the mark scheme beside it",
      "Highlight a question",
      "Circle a label with the pen",
      "Add a typed note",
    ],
    timing: {
      light: {
        duration: 28.9,
        steps: [
          { start: 1.18, still: 3.65 },
          { start: 3.9, still: 8.72 },
          { start: 8.97, still: 15.4 },
          { start: 15.65, still: 20.32 },
          { start: 20.57, still: 28.35 },
        ],
      },
      dark: {
        duration: 29.06,
        steps: [
          { start: 1.2, still: 3.66 },
          { start: 3.91, still: 8.74 },
          { start: 8.99, still: 15.46 },
          { start: 15.71, still: 20.47 },
          { start: 20.72, still: 28.51 },
        ],
      },
    },
  },
  {
    id: "answer",
    label: "Answer online",
    description: "Write your working and answers in the paper, then mark them yourself against the mark scheme.",
    path: "mathematics-0580 / 2025-mj-42 / answer",
    steps: [
      "Write your working",
      "Enter your answer",
      "Check it against the mark scheme",
      "Tick the marks you earned",
      "Save your marks",
    ],
    timing: {
      light: {
        duration: 22.19,
        steps: [
          { start: 1.19, still: 5.2 },
          { start: 5.45, still: 8.37 },
          { start: 8.62, still: 11.85 },
          { start: 12.1, still: 16.67 },
          { start: 16.92, still: 21.64 },
        ],
      },
      dark: {
        duration: 22.19,
        steps: [
          { start: 1.2, still: 5.19 },
          { start: 5.44, still: 8.38 },
          { start: 8.63, still: 11.84 },
          { start: 12.09, still: 16.67 },
          { start: 16.92, still: 21.64 },
        ],
      },
    },
  },
  {
    id: "mcq",
    label: "MCQ solver",
    description: "Answer a multiple-choice paper online, check each answer as you go, and move through the paper.",
    path: "mcq / biology-0610 / 2026-mj-21",
    steps: [
      "Pick a paper",
      "Choose practice mode",
      "A wrong answer is marked at once",
      "Try again until it is right",
      "Jump to any question",
    ],
    timing: {
      light: {
        duration: 31.93,
        steps: [
          { start: 1.19, still: 1.84 },
          { start: 4.55, still: 7.16 },
          { start: 10.16, still: 15.5 },
          { start: 15.75, still: 23.22 },
          { start: 23.47, still: 31.38 },
        ],
      },
      dark: {
        duration: 31.85,
        steps: [
          { start: 1.19, still: 1.84 },
          { start: 4.55, still: 7.16 },
          { start: 10.16, still: 15.47 },
          { start: 15.72, still: 23.14 },
          { start: 23.39, still: 31.3 },
        ],
      },
    },
  },
  {
    id: "course",
    label: "Video courses",
    description: "Open a course, see what it covers, and watch its lessons in the lesson player prototype.",
    path: "courses / mathematics-0580",
    steps: [
      "Find a course",
      "See what it covers",
      "Watch a lesson",
      "Move to the next lesson",
    ],
    timing: {
      // Re-recorded 17 Dec 2026 for the owner's three course categories.
      light: {
        duration: 20.65,
        steps: [
          { start: 1.2, still: 1.88 },
          { start: 4.8, still: 6.53 },
          { start: 6.78, still: 14.93 },
          { start: 15.18, still: 20.1 },
        ],
      },
      dark: {
        duration: 20.76,
        steps: [
          { start: 1.2, still: 1.87 },
          { start: 4.9, still: 6.64 },
          { start: 6.89, still: 15.04 },
          { start: 15.29, still: 20.21 },
        ],
      },
    },
  },
];
