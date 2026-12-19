/*
 * The Parent / Guardian Dashboard landing page's demonstration: screens RECORDED from the parent
 * prototype (`/parent`, Phase 1D) with its synthetic sample family, shown in a viewer. Public code may
 * not load the prototype's own modules (`parent-boundary.test.ts`), so the page shows pictures of it,
 * never its components or data: plain, serializable facts about each picture only.
 *
 * Each screen has a desktop recording (a 1280 × 800 window at 1.5× pixel density) and a phone one (a
 * 390 × 660 window at 2×), in both themes: `public/features/parent-guardian-dashboard/{id}[-phone]-
 * {light|dark}.webp`. They were taken from a development build with `PC_FIXTURES=1` and the default
 * "Two children" scenario (Sam Morgan, a made-up parent of Aisha and Leo), and show no price. Each
 * alt text holds for both sizes. Re-record them when a shown screen changes.
 */

/** Where the recordings are served from. */
export const PARENT_DEMO_MEDIA = "/features/parent-guardian-dashboard";

/** The windows the screens were recorded at, in CSS pixels (the files are denser). */
const DESKTOP = { width: 1280, height: 800 } as const;
const PHONE = { width: 390, height: 660 } as const;

/** One recording of a screen, in each theme. */
export interface ParentDemoShot {
  readonly light: string;
  readonly dark: string;
  readonly width: number;
  readonly height: number;
}

export interface ParentDemoScreen {
  readonly id: string;
  /** The tab's name. */
  readonly label: string;
  /** One line about what the screen shows. */
  readonly caption: string;
  /** What the picture shows, for anyone who can't see it: true of both recordings. */
  readonly alt: string;
  /** Wider screens. */
  readonly desktop: ParentDemoShot;
  /** Phones (the site's phone layout, up to 720px wide). */
  readonly phone: ParentDemoShot;
}

export interface ParentGuardianDashboardDemoSetup {
  /** The viewer's title, and the line under it saying where the screens come from. */
  readonly title: string;
  readonly detail: string;
  readonly screens: readonly ParentDemoScreen[];
}

const shot = (name: string, size: { readonly width: number; readonly height: number }): ParentDemoShot => ({
  light: `${PARENT_DEMO_MEDIA}/${name}-light.webp`,
  dark: `${PARENT_DEMO_MEDIA}/${name}-dark.webp`,
  ...size,
});

const screen = (id: string, label: string, caption: string, alt: string): ParentDemoScreen => ({
  id,
  label,
  caption,
  alt,
  desktop: shot(id, DESKTOP),
  phone: shot(`${id}-phone`, PHONE),
});

const SCREENS: readonly ParentDemoScreen[] = [
  screen(
    "family",
    "Your children",
    "Every linked child on one page: days with study this week, their latest mock and topics that may need attention.",
    "The Your children page with two sample children, Aisha (CAIE IGCSE) and Leo (CAIE A Level), each with the days they studied this week, their latest mock score and how many topics may need attention.",
  ),
  screen(
    "overview",
    "Overview",
    "One child’s week: days with study, questions marked and their latest mock, then each subject and the topics that may need attention.",
    "Aisha’s overview: studied on 3 days this week with 3 topics that may need attention, 46 questions marked (30 by answer key and 16 self-marked) and a latest mock of 31 of 40.",
  ),
  screen(
    "progress",
    "Progress",
    "A subject topic by topic, in the words your child sees: Needs practice, Developing, Stronger or Not enough practice yet.",
    "Aisha’s Physics 0625 progress: 6 topics (2 Needs practice, 1 Developing, 1 Stronger and 2 Not enough practice yet) and 25 questions marked so far, 17 by answer key and 8 self-marked.",
  ),
  screen(
    "results",
    "Results",
    "A mock result with marks by marking source and by topic, and the change since the last attempt.",
    "Aisha’s Physics 0625 Paper 2 mock result: 31 of 40 marks (78%) by answer key, then her marks by topic for this attempt.",
  ),
  screen(
    "sharing",
    "What you see",
    "What your child shares with you. They choose each category, for each parent or guardian, and can change it at any time.",
    "What you can see for Aisha, who chooses what to share: who she is and her Student Plan, always while linked, then each category she shares, starting with Practice, marked Shared.",
  ),
  screen(
    "plan",
    "Student Plan",
    "The Student Plans your child holds and when their access ends, with a button to buy one for them.",
    "Aisha’s Student Plan page: a Buy a Student Plan for Aisha button, then her plans, starting with Plus for Mathematics 0580, active with access until 30 June 2027.",
  ),
];

/** The viewer's content, worked out on the server and handed to the client demo as plain data. */
export function parentGuardianDashboardDemoSetup(): ParentGuardianDashboardDemoSetup {
  return {
    title: "Parent / Guardian Dashboard",
    detail: "Recorded from the PapaCambridge parent prototype with a synthetic sample family",
    screens: SCREENS,
  };
}
