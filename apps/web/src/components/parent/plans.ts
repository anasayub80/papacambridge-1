import { EXAM_BOARDS, type ExamBoardCandidate } from "@/data/boards";
import type { ChildLink, ChildPlan, GuardianPurchase, SampleFamily } from "@/data/parent/model";
import { isStudentPlanId, planLevels, studentPlan, type PlanLevel, type StudentPlanTier } from "@/data/student-plans";

/*
 * A linked child's Student Plans, and buying one for them (Phase 1D.3C, owner decision G25), as pure
 * rules over the synthetic family. Nothing here is a price or a plan rule of its own: plans, benefits
 * and access come from `data/student-plans.ts`, and every amount from the one price calculation
 * (`planQuote`, through `lib/plan-checkout.ts`). Nothing is bought, granted or saved.
 *
 * Three things are kept apart (owner brief 1D.3C §3):
 * - the purchaser: the signed-in guardian, who pays and gets the receipt;
 * - the beneficiary: an already-linked child, who would hold the plan;
 * - the plan: one subject at the child's own board and level.
 * A purchase never grants the guardian anything of the child's, and the guardian sees only the
 * purchases they made themselves, never the child's own or another guardian's.
 *
 * In production the server checks each of these on its own (BLUEPRINT §6): the guardian's session,
 * an active link to that child, that the plan is for the child's board and level, that it can be
 * sold, and the payment provider's confirmation. Nothing here is authorization.
 */

/** The board and level a child's plans are sold for: their own, never another. Null if no plan is listed for it. */
export interface PlanTarget {
  readonly board: ExamBoardCandidate;
  readonly level: PlanLevel;
}

/** The child's board and level as the plans name them ("CAIE", "IGCSE" → caie / igcse), or null. */
export function planTarget(link: Pick<ChildLink, "board" | "level">): PlanTarget | null {
  const board = EXAM_BOARDS.find((entry) => entry.code === link.board);
  if (!board) return null;
  const level = planLevels(board.slug).find((entry) => entry.name === link.level);
  return level ? { board, level } : null;
}

export function planTier(plan: Pick<ChildPlan, "planId">): StudentPlanTier | null {
  return isStudentPlanId(plan.planId) ? studentPlan(plan.planId) : null;
}

/** What the sample server sends one guardian about one linked child: the plans, and only this guardian's own purchases. */
export interface ChildPlansView {
  readonly plans: readonly ChildPlan[];
  readonly purchases: readonly GuardianPurchase[];
}

/**
 * A linked child's plans as one guardian may see them (1D.1 §5 "Student Plan held"): every plan the
 * child holds, with a purchase reference only on those this guardian bought. Purchases are the
 * guardian's own, matched by their address, never anyone else's.
 */
export function plansForGuardian(family: SampleFamily, linkId: string, guardianAddress: string): ChildPlansView {
  const address = guardianAddress.trim().toLowerCase();
  const purchases = family.guardianPurchases.filter((purchase) => purchase.linkId === linkId && purchase.purchaser.toLowerCase() === address);
  const own = new Set(purchases.map((purchase) => purchase.ref));
  // Each field named, so nothing else about the plan reaches the page; the reference only on this guardian's own purchase.
  const plans = (family.plans[linkId] ?? []).map(
    (plan): ChildPlan => ({
      id: plan.id,
      planId: plan.planId,
      subject: plan.subject,
      subjectId: plan.subjectId,
      status: plan.status,
      accessUntil: plan.accessUntil,
      ...(plan.purchaseRef && own.has(plan.purchaseRef) ? { purchaseRef: plan.purchaseRef } : {}),
    }),
  );
  return { plans, purchases };
}

/** The child's active plan for a subject, if any: a second plan for the same subject waits for an undecided rule. */
export function activePlanFor(plans: readonly ChildPlan[], subjectId: string | null | undefined): ChildPlan | null {
  if (!subjectId) return null;
  return plans.find((plan) => plan.status === "active" && plan.subjectId === subjectId) ?? null;
}

/**
 * What isn't decided about plans a guardian buys (PRODUCT §2 "Parent / Guardian Portal": upgrades,
 * refunds, overlapping or replacement plans and switching). Shown as "not decided yet", never as a
 * policy, and none of them can be done in the prototype.
 */
export const UNDECIDED_PLAN_RULES: readonly string[] = [
  "Upgrading to a higher plan",
  "Renewing for the next session",
  "Cancelling a plan",
  "Refunds",
  "Replacing a plan, or moving it to another subject or child",
  "Buying a second plan for a subject your child already has",
];

/** Why a plan choice can't be bought for this child. */
export type BeneficiaryProblem =
  /** Plans aren't listed for the child's board and level. */
  | { readonly kind: "no-plans" }
  /** The choice is for another board or level than the child's. */
  | { readonly kind: "other-level"; readonly chosen: string }
  /** The child already holds an active plan for the subject: overlap isn't decided. */
  | { readonly kind: "held"; readonly plan: ChildPlan };

/**
 * Checks a plan choice against the child it is for (the beneficiary), before checkout and again
 * before the demo payment: the child's own board and level, and no active plan for the same subject.
 */
export function beneficiaryProblem(
  target: PlanTarget | null,
  choice: { readonly board: string; readonly level: string; readonly boardCode: string; readonly levelName: string; readonly subject: string | null | undefined },
  plans: readonly ChildPlan[],
): BeneficiaryProblem | null {
  if (!target) return { kind: "no-plans" };
  if (choice.board !== target.board.slug || choice.level !== target.level.id) return { kind: "other-level", chosen: `${choice.boardCode} ${choice.levelName}` };
  const held = activePlanFor(plans, choice.subject);
  return held ? { kind: "held", plan: held } : null;
}

/** "Plus · Mathematics 0580". */
export function planTitle(plan: Pick<ChildPlan, "planId" | "subject">): string {
  const tier = planTier(plan);
  return `${tier ? tier.name : "Student Plan"} · ${plan.subject}`;
}
