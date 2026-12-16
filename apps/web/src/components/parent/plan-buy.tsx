"use client";

import { FixedPlanConfigurator, PLAN_HERO_ID, type PlanPurchaseFor } from "@/components/pricing/plan-configurator";
import type { ChildLink, ChildPlan } from "@/data/parent/model";
import { formatDay } from "@/lib/calendar-date";
import { planCheckoutHref } from "@/lib/plan-checkout";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { ChildHeadSkeleton, NotAvailable } from "./child-overview";
import { childPageHref, planStepHref, portalTitle } from "./nav-config";
import { useParentUi } from "./parent-context";
import { PageHead, SampleTag, usePortalTitle } from "./parts";
import { activePlanFor, planTarget, planTitle } from "./plans";

/*
 * Buying a Student Plan for a linked child (Phase 1D.3C, G25): the plans page's own journey (plan,
 * subject and set-up, add-ons, review) at the child's board and level, which can't be changed here.
 * Every price comes from the same calculation as the student's (`planQuote`). The review continues to
 * this child's demo checkout, with the child in the path and never in the plan choice. Nothing is
 * bought, granted or saved.
 */

/** "Mathematics 0580" in the child's plans: shown when the chosen subject already has an active plan. */
function HeldNote({ link, plans, subjectId }: { link: ChildLink; plans: readonly ChildPlan[]; subjectId: string | null }) {
  const held = activePlanFor(plans, subjectId);
  return (
    <div className="gd-buy__held" role="status">
      {held ? (
        <p>
          {link.name} already holds {planTitle(held)}
          {held.accessUntil ? `, with access until ${formatDay(held.accessUntil)}` : ""}. Buying a second plan for the same subject isn’t decided yet, so this
          subject can’t be checked out. Choose another subject.
        </p>
      ) : null}
    </div>
  );
}

export function ParentPlanBuy({ linkId }: { linkId: string }) {
  const { childPlans, view } = useParentUi();
  const access = childPlans(linkId);
  const name = access.status === "ready" ? access.link.name : null;
  usePortalTitle(name ? portalTitle("Buy a Student Plan", name) : null);
  if (access.status === "unavailable") return <NotAvailable />;
  if (access.status === "loading" || !view.guardian) {
    // The band keeps its place while the child loads, so the page is full height from the first paint.
    return (
      <div className="gd-buy">
        <ChildHeadSkeleton />
        <div className="spc-band gd-buy__band gd-buy__wait" aria-hidden="true" />
      </div>
    );
  }
  const { link, plans } = access;
  const target = planTarget(link);
  const back = (
    <p className="gd-buy__back">
      <Link href={childPageHref(link.id, "plan")}>
        <ArrowLeft width={16} height={16} strokeWidth={2} aria-hidden="true" />
        {link.name}’s Student Plan
      </Link>
    </p>
  );

  if (!target) {
    return (
      <div className="gd-buy">
        <PageHead eyebrow={`${link.name} · ${link.board} · ${link.level}`} title="Buy a Student Plan" tags={<SampleTag />}>
          <p className="gd-head__lede">
            Student Plans aren’t listed for {link.board} {link.level} yet, so one can’t be bought for {link.name} here.
          </p>
          {back}
        </PageHead>
      </div>
    );
  }

  const purchase: PlanPurchaseFor = {
    banner: (
      <p className="gd-buy__for">
        <span>
          For <b>{link.name}</b> · {target.board.code} {target.level.name}
        </span>
        <span>Paid by you. {link.name} would hold the plan.</span>
      </p>
    ),
    // The plans page's own choice, at this child's checkout: the child is the path, never a key of the choice.
    checkoutHref: (choice) => planStepHref(link.id, "checkout", planCheckoutHref(choice).split("?")[1] ?? ""),
    subjectNote: (subjectId) => <HeldNote link={link} plans={plans} subjectId={subjectId} />,
  };

  return (
    <div className="gd-buy">
      <PageHead
        titleId={PLAN_HERO_ID}
        eyebrow={`${link.name} · ${link.board} · ${link.level}`}
        title="Buy a Student Plan"
        tags={<SampleTag />}
        lede={`A Student Plan covers one subject at ${link.name}’s exam board and level. Choose a plan, then the subject and what it includes, then review it. You pay at the demo checkout, and nothing is charged.`}
      >
        {back}
      </PageHead>
      <section className="spc-band gd-buy__band" aria-label={`Student Plans for ${link.name}`}>
        <Suspense fallback={<div className="pcfg pcfg--pending" aria-hidden="true" />}>
          <FixedPlanConfigurator board={target.board} level={target.level} purchase={purchase} />
        </Suspense>
      </section>
    </div>
  );
}
