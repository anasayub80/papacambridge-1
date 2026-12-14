import type { BoardSlug } from "@/data/boards";
import { PRICING_PATH, STUDENT_PLAN, STUDENT_PLANS, tiersIncluding, type PricingFeatureId } from "@/data/pricing";
import type { AccessStateId } from "@/data/pro-sessions";
import { planLevels } from "@/data/student-plans";
import { resourceAccess, type PlanHolding } from "./resource-access";

/*
 * Who may use AI marking in Answer Online (owner brief, 14 Dec 2026: "Available to students with an
 * active paid Student Plan"). The one check every marking surface reads, built on the shared
 * resource rule (`resourceAccess`):
 *   - a running Student Plan (active or ending soon) for the paper's own board and level opens it;
 *   - signed-out visitors, free students, an ended plan and a plan for another board or level see
 *     why it is closed and the way to a plan. Self-marking against the mark scheme stays open to all;
 *   - a resource bought on its own neither opens nor closes AI marking, and AI marking never changes
 *     what a purchase opens (`resourceAccess` still decides that, unchanged).
 * Which plans include it comes from the central plan configuration (`PLAN_INCLUSIONS`, feature
 * "mark-my-answer"), empty until the owner confirms Go, Plus, Pro and Ultra inclusions, so every
 * message says "Student Plan" and names no plan.
 *
 * Display only. It grants nothing: production checks identity and the plan on the server for every
 * marking request and never trusts the browser (BLUEPRINT §3, AI marking).
 */

export const AI_MARKING_FEATURE: PricingFeatureId = "mark-my-answer";

export type AiMarkingLock = "guest" | "free" | "expired" | "other-board" | "other-level";

export type AiMarkingAccess =
  | { readonly status: "checking" }
  | { readonly status: "open"; readonly ending: boolean }
  | { readonly status: "locked"; readonly reason: AiMarkingLock };

export interface AiMarkingViewer {
  readonly signedIn: boolean;
  /** The student's Student Plan, whatever its state; null for a free student. */
  readonly plan: PlanHolding | null;
}

/** The board and level of what is being marked (the paper's own). */
export interface AiMarkingScope {
  readonly board: BoardSlug;
  readonly qualification: string;
}

/** Null viewer: the session isn't known yet (server render, hydration). */
export function aiMarkingAccess(viewer: AiMarkingViewer | null, scope: AiMarkingScope): AiMarkingAccess {
  if (!viewer) return { status: "checking" };
  if (!viewer.signedIn) return { status: "locked", reason: "guest" };
  if (!viewer.plan) return { status: "locked", reason: "free" };
  // Nothing is "owned" here: buying a resource on its own does not include AI marking.
  const access = resourceAccess(
    { signedIn: true, owned: [], plan: viewer.plan },
    { id: `${AI_MARKING_FEATURE}:${scope.board}/${scope.qualification}`, board: scope.board, qualification: scope.qualification, inPlan: true },
  );
  if (access.state === "plan") return { status: "open", ending: viewer.plan.state === "expiring" };
  if (access.planNote === "other-board" || access.planNote === "other-level") return { status: "locked", reason: access.planNote };
  return { status: "locked", reason: "expired" };
}

/**
 * The prototype's sample Student Plan as a plan holding. The reviewer switch ("Student Plan
 * (sample)", PC_FIXTURES only) records a state but no board or level, so the sample plan is taken
 * to cover the student's own study board and level (Study settings), else the sample student's
 * CAIE IGCSE. Outside the fixture environment the state is always "free", so there is no plan.
 */
export function samplePlanHolding(
  state: AccessStateId,
  context: { readonly board: BoardSlug | null; readonly qualification: string | null } | null,
  fallback: { readonly board: BoardSlug; readonly qualification: string },
): PlanHolding | null {
  if (state === "free") return null;
  const own = context?.board && context.qualification ? { board: context.board, qualification: context.qualification } : fallback;
  return { state, board: own.board, qualification: own.qualification };
}

/** "a Student Plan", or "the Pro plan" once the owner confirms which plans include AI marking. */
export function aiMarkingPlanPhrase(): string {
  const plan = tiersIncluding(AI_MARKING_FEATURE)[0];
  return plan ? `the ${plan.name} plan` : `a ${STUDENT_PLAN}`;
}

/** The plans page at the paper's board and level ("/pricing?board=caie&level=igcse#plans"). */
export function aiMarkingPlansLink(scope: AiMarkingScope): { readonly label: string; readonly href: string } {
  const plan = tiersIncluding(AI_MARKING_FEATURE)[0];
  const levels = planLevels(scope.board).filter((level) => level.qualification === scope.qualification);
  const query = new URLSearchParams({ board: scope.board });
  // A qualification sold as several plan levels (AS, A, both) leaves the level for the student to choose.
  if (levels.length === 1) query.set("level", levels[0]!.id);
  if (plan) query.set("plan", plan.id);
  return { label: plan ? `See the ${plan.name} plan` : `See ${STUDENT_PLANS}`, href: `${PRICING_PATH}?${query.toString()}#plans` };
}
