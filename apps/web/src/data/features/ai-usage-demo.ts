import { PLAN_NOTES, STUDENT_PLAN_TIERS, type StudentPlanId } from "@/data/student-plans";
import { FEATURES, featurePagePath, type FeatureId } from "./registry";

/*
 * The AI usage pages' demonstration (Enhanced AI Usage, Higher AI Usage Limits, Near-Unlimited AI
 * Usage): the Student Plans side by side, as the plans themselves state them. Each plan's AI usage
 * level (the benefit its card lists, with its own line) and which AI tools it includes, from
 * `STUDENT_PLAN_TIERS`. No limits, quotas or multiples: the plans state none (PLAN_NOTES). Worked
 * out on the server and handed to the client as plain data.
 */

/** The AI usage levels, lowest first: each plan's card lists the highest it has. */
const LEVELS = ["Enhanced AI Usage", "Higher AI Usage Limits", "Near-Unlimited AI Usage"] as const;

/** The AI tools the plans list, in the order the plans introduce them. */
const AI_TOOLS: readonly FeatureId[] = ["mark-my-answers", "study-assistant", "ai-instructor", "ultra-ai-reasoning"];

export interface AiUsagePlan {
  readonly id: StudentPlanId;
  readonly name: string;
  /** The plan's AI usage level: 1 for the plan with none of the levels, up to 4. */
  readonly step: number;
  /** The level's benefit name, or null on the plan with the base limit only. */
  readonly level: string | null;
  /** The level's line from the plan card, or the plans' own sentence for the base limit. */
  readonly detail: string;
  /** The AI tools the plans list: whether this plan includes each, its landing page, and whether it is built yet. */
  readonly tools: readonly { readonly id: FeatureId; readonly name: string; readonly included: boolean; readonly href: string | null; readonly soon: boolean }[];
}

export interface AiUsageDemoSetup {
  readonly plans: readonly AiUsagePlan[];
  /** The plan chosen first: the one whose level the page is about. */
  readonly initial: StudentPlanId;
  /** The number of levels (the meter's length). */
  readonly steps: number;
  /** The plans' own footnote on AI usage limits. */
  readonly note: string;
}

/** The plans' AI usage footnote: "Every plan has a limit on how much you can use PapaCambridge AI. …" */
const usageNote = () => PLAN_NOTES.find((note) => note.label === "AI usage limits")?.text ?? "";

export function aiUsageDemoSetup(level: (typeof LEVELS)[number]): AiUsageDemoSetup | null {
  const details = new Map(STUDENT_PLAN_TIERS.flatMap((tier) => tier.features).map((item) => [item.name, item.detail]));
  const note = usageNote();
  const base = note.split(". ")[0];
  const plans = STUDENT_PLAN_TIERS.map((tier): AiUsagePlan => {
    const index = LEVELS.reduce((best, name, at) => (tier.includes.includes(name) ? at : best), -1);
    const name = index >= 0 ? LEVELS[index]! : null;
    return {
      id: tier.id,
      name: tier.name,
      step: index + 2,
      level: name,
      detail: name ? (details.get(name) ?? "") : base ? `${base}.` : "",
      tools: AI_TOOLS.map((id) => {
        const entry = FEATURES.find((item) => item.id === id)!;
        return {
          id,
          name: entry.name,
          included: entry.access.benefit ? tier.includes.includes(entry.access.benefit) : false,
          href: featurePagePath(id),
          soon: entry.status === "not-built",
        };
      }),
    };
  });
  const initial = plans.find((plan) => plan.level === level);
  if (!initial || !note) return null;
  return { plans, initial: initial.id, steps: LEVELS.length + 1, note };
}
