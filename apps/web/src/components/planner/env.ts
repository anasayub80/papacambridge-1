import type { AccessStateId } from "@/data/pro-sessions";
import type { IsoDate } from "@/lib/calendar-date";
import { generatePlan, tasksToKeep, type Generation } from "@/lib/planner/generate";
import type { PlanSettings, PlanTask, StudyPlan } from "@/lib/planner/model";
import { completion, type Completion } from "@/lib/planner/verify";
import type { ProgressCatalog } from "@/lib/progress/catalog";
import type { Evidence } from "@/lib/progress/evidence";
import type { SampleScenario } from "@/lib/progress/sample-scenarios";

/** Everything the planner's parts need, worked out once by the page. */
export interface PlannerEnv {
  /** The plan's owner (see `planOwner`: one per sample scenario, so samples never mix with real plans). */
  readonly owner: string;
  readonly catalog: ProgressCatalog;
  readonly evidence: Evidence;
  readonly access: AccessStateId;
  /** The student's local calendar day when the page opened. */
  readonly today: IsoDate;
  readonly now: number;
  readonly sample: SampleScenario | null;
  /** My Subjects, in the student's order. */
  readonly mySubjects: readonly string[];
}

export type PlanStep = "subjects" | "goals" | "time" | "review";
export const STEPS: readonly PlanStep[] = ["subjects", "goals", "time", "review"];
export const STEP_LABELS: Readonly<Record<PlanStep, string>> = { subjects: "Subjects", goals: "Exam goals", time: "Your week", review: "Review" };

export function parseStep(value: string | null): PlanStep | null {
  return value && (STEPS as readonly string[]).includes(value) ? (value as PlanStep) : null;
}

export const isDone = (env: PlannerEnv) => (task: PlanTask) => completion(task, env.evidence, env.catalog) !== null;

/** A fresh generation from today, keeping finished tasks and the student's own. */
export function regenerate(env: PlannerEnv, settings: PlanSettings, plan: StudyPlan | null): { generation: Generation; keep: PlanTask[] } {
  const keep = plan ? tasksToKeep(plan.tasks, isDone(env)) : [];
  const generation = generatePlan({ settings, catalog: env.catalog, evidence: env.evidence, access: env.access, today: env.today, now: env.now, keep });
  return { generation, keep };
}

export type { Completion };
