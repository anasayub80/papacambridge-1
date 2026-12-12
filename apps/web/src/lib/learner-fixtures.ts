import type { AccessStateId } from "@/data/pro-sessions";
import { createTabStore } from "./tab-store";

/*
 * The learner area's prototype fixtures (PC_FIXTURES=1 only): which sample state the tab shows.
 * Kept apart from learner-state.ts (Phase 1B.10) so light public code, such as the cart's
 * "already owned" check, can read them without loading the portal's session code.
 */

export type ActivityFixture = "sample" | "none";
export type SectionFixture = "ready" | "loading" | "error";
/** Progress views (1B.9): the student's own records, or generated sample progress shown instead. */
export type ProgressFixture = "records" | "sample" | "early";

export interface LearnerFixtures {
  readonly access?: AccessStateId;
  readonly activity?: ActivityFixture;
  readonly sections?: SectionFixture;
  readonly progress?: ProgressFixture;
}

export const LEARNER_FIXTURES_KEY = "pc_learner_fixtures_v1";
const ACCESS_IDS: readonly AccessStateId[] = ["free", "active", "expiring", "expired"];

export function parseFixtures(raw: string): LearnerFixtures {
  // Outside the fixture environment the switch is ignored, so no tab can turn itself into the sample student.
  if (process.env.PC_FIXTURES !== "1" || !raw) return {};
  try {
    const value = JSON.parse(raw) as Record<string, unknown> | null;
    if (!value || typeof value !== "object") return {};
    return {
      ...(ACCESS_IDS.includes(value.access as AccessStateId) ? { access: value.access as AccessStateId } : {}),
      ...(value.activity === "sample" || value.activity === "none" ? { activity: value.activity } : {}),
      ...(value.sections === "ready" || value.sections === "loading" || value.sections === "error" ? { sections: value.sections } : {}),
      ...(value.progress === "sample" || value.progress === "early" ? { progress: value.progress } : {}),
    };
  } catch {
    return {};
  }
}

export const learnerFixturesStore = createTabStore<LearnerFixtures>(LEARNER_FIXTURES_KEY, parseFixtures, (value) =>
  Object.keys(value).length ? JSON.stringify(value) : null,
);
