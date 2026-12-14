import type { BoardSlug } from "@/data/boards";

/*
 * One rule for what a visitor can open on a resource page (owner brief, 14 Dec 2026), the same
 * canonical page for everyone; only the state differs:
 *   1. a resource bought on its own is owned, whatever happens to a Student Plan (it outlives the plan);
 *   2. otherwise a running Student Plan opens it only when the plan includes it and covers the
 *      resource's own board and level (never another board's or level's);
 *   3. otherwise the free part shows, with the rest locked and both ways to get it offered.
 * How much a free preview shows comes from approved configuration only; none is approved yet, so
 * `previewLimit` stays null and the page shows only what is free today. Prototype only: nothing here
 * is an entitlement check; the server must enforce access once real accounts exist.
 */

export type PlanState = "active" | "expiring" | "expired";

export interface PlanHolding {
  readonly state: PlanState;
  readonly board: BoardSlug;
  /** The plan level's curriculum qualification (e.g. "igcse", "as-a-level"). */
  readonly qualification: string;
}

export interface ResourceRef {
  readonly id: string;
  readonly board: BoardSlug;
  readonly qualification: string;
  /** Whether a Student Plan includes this kind of resource (confirmed inclusions only). */
  readonly inPlan: boolean;
}

export interface Viewer {
  readonly signedIn: boolean;
  readonly owned: readonly string[];
  readonly plan: PlanHolding | null;
}

export type AccessState = "owned" | "plan" | "preview";

export interface ResourceAccess {
  readonly state: AccessState;
  /** The free preview's size from approved configuration; null while none is approved. */
  readonly previewLimit: number | null;
  /** Offer a Student Plan as a way to get it (option A); buying it on its own (option B) is always offered while locked. */
  readonly offerPlan: boolean;
  /** Why a plan does not open it, for the lock's wording. */
  readonly planNote: "expired" | "other-board" | "other-level" | "not-included" | null;
}

export const PREVIEW_LIMIT: number | null = null;

export function planRunning(plan: PlanHolding | null): boolean {
  return plan !== null && (plan.state === "active" || plan.state === "expiring");
}

export function resourceAccess(viewer: Viewer, resource: ResourceRef): ResourceAccess {
  if (viewer.signedIn && viewer.owned.includes(resource.id)) return { state: "owned", previewLimit: null, offerPlan: false, planNote: null };
  const plan = viewer.signedIn ? viewer.plan : null;
  let planNote: ResourceAccess["planNote"] = null;
  if (plan) {
    if (!resource.inPlan) planNote = "not-included";
    else if (plan.board !== resource.board) planNote = "other-board";
    else if (plan.qualification !== resource.qualification) planNote = "other-level";
    else if (!planRunning(plan)) planNote = "expired";
    else return { state: "plan", previewLimit: null, offerPlan: false, planNote: null };
  }
  return { state: "preview", previewLimit: PREVIEW_LIMIT, offerPlan: resource.inPlan, planNote };
}
