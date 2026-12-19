"use client";

import { PlanOrderSummary } from "@/components/checkout/plan-order-summary";
import type { ChildLink, ChildPlan, GuardianIdentity, GuardianPurchase } from "@/data/parent/model";
import { formatUsd } from "@/data/commerce";
import { planBenefits } from "@/data/student-plans";
import { formatDay } from "@/lib/calendar-date";
import type { PlanCheckoutResult } from "@/lib/plan-checkout";
import { Check } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { ChildHeadSkeleton, NotAvailable } from "./child-overview";
import { childPageHref, planStepHref, portalTitle } from "./nav-config";
import { useParentUi } from "./parent-context";
import { DataSection, PageHead, SampleTag, SectionSkeleton, usePortalTitle } from "./parts";
import { pricePurchase, usePlanOffer } from "./plan-pricing";
import { planTarget, planTier, planTitle, UNDECIDED_PLAN_RULES } from "./plans";

/** "What Plus includes": the plan's complete benefits as its card lists them (`planBenefits`), one click away. */
function IncludedBenefits({ plan }: { plan: ChildPlan }) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const tier = planTier(plan);
  if (!tier) return null;
  const { own, also } = planBenefits(tier);
  const rows = [...own, ...also];
  return (
    <div className="gd-planben">
      <button type="button" className="gd-linkbtn" aria-expanded={open} aria-controls={listId} onClick={() => setOpen((value) => !value)}>
        {open ? `Hide what ${tier.name} includes` : `What ${tier.name} includes · ${rows.length} benefits`}
        <span className="sr-only"> for {plan.subject}</span>
      </button>
      <ul className="gd-planben__list" id={listId} hidden={!open}>
        {rows.map((feature) => (
          <li key={feature.name}>
            <Check width={16} height={16} strokeWidth={2.4} aria-hidden="true" />
            {feature.name}
          </li>
        ))}
      </ul>
    </div>
  );
}

function accessText(plan: ChildPlan): string {
  if (!plan.accessUntil) return "Access dates not confirmed";
  return plan.status === "active" ? `Access until ${formatDay(plan.accessUntil)}` : `Access ended ${formatDay(plan.accessUntil)}`;
}

function PlanRow({ plan, link, purchase }: { plan: ChildPlan; link: ChildLink; purchase: GuardianPurchase | null }) {
  return (
    <li className="gd-link gd-planrow">
      <div className="gd-link__main">
        <h3 className="gd-link__name">{planTitle(plan)}</h3>
        <p className="gd-link__ctx">
          {link.board} · {link.level} · {plan.subject}
        </p>
        <p className="gd-link__meta">
          {plan.status === "active" ? <span className="tag tag--green">Active</span> : <span className="tag">Ended</span>}
          <span>
            {accessText(plan)}
            {purchase ? ` · You bought it on ${formatDay(purchase.day)}` : ""}
          </span>
        </p>
        <IncludedBenefits plan={plan} />
      </div>
    </li>
  );
}

/**
 * Who bought it, for whom, and what: the purchaser (this guardian) apart from the student who holds
 * the plan and from the plan itself (owner brief 1D.3C §3). Lines and total from `planQuote`.
 */
function PurchaseDetails({
  purchase,
  priced,
  link,
  guardian,
  id,
}: {
  purchase: GuardianPurchase;
  /** The row's own pricing of the purchase; null while the plans page's offer loads. */
  priced: PlanCheckoutResult | null;
  link: ChildLink;
  guardian: GuardianIdentity;
  id: string;
}) {
  if (!priced) {
    return (
      <div className="gd-purchase" id={id}>
        <SectionSkeleton rows={2} label="purchase details" />
      </div>
    );
  }
  return (
    <div className="gd-purchase" id={id}>
      <dl className="gd-facts">
        <div>
          <dt>Purchasing as</dt>
          <dd>
            Parent / Guardian · {guardian.name}
          </dd>
        </div>
        <div>
          <dt>Student receiving the plan</dt>
          <dd>{link.name}</dd>
        </div>
        <div>
          <dt>Exam board</dt>
          <dd>{priced.ok ? priced.snapshot.boardCode : link.board}</dd>
        </div>
        <div>
          <dt>Qualification</dt>
          <dd>{priced.ok ? priced.snapshot.levelName : link.level}</dd>
        </div>
        <div>
          <dt>Subject</dt>
          <dd>{priced.ok ? (priced.snapshot.subjectName ?? "Not named") : "Not available"}</dd>
        </div>
        <div>
          <dt>Student Plan</dt>
          <dd>{priced.ok ? priced.snapshot.planName : "Not available"}</dd>
        </div>
        <div>
          <dt>Receipt sent to</dt>
          <dd className="gd-facts__addr">{purchase.receiptEmail}</dd>
        </div>
        <div>
          <dt>Reference</dt>
          <dd className="gd-ref pc-tabular">{purchase.ref}</dd>
        </div>
      </dl>
      {priced.ok ? (
        <div className="gd-purchase__lines">
          <PlanOrderSummary plan={priced.snapshot} />
        </div>
      ) : (
        <p className="gd-empty">{priced.reason}</p>
      )}
    </div>
  );
}

function PurchaseRow({ purchase, link, guardian }: { purchase: GuardianPurchase; link: ChildLink; guardian: GuardianIdentity }) {
  const [open, setOpen] = useState(false);
  const resolve = usePlanOffer();
  const detailsId = useId();
  const priced = resolve ? pricePurchase(purchase, resolve) : null;
  const title = priced?.ok ? `${priced.snapshot.planName} · ${priced.snapshot.subjectName ?? priced.snapshot.levelName}` : "Student Plan";
  return (
    <li className="gd-link gd-purchaserow">
      <div className="gd-link__main">
        <h3 className="gd-link__name">
          {title} <span className="gd-purchaserow__for">for {link.name}</span>
        </h3>
        <p className="gd-link__meta">
          <span>{formatDay(purchase.day)}</span>
          <span className="pc-tabular">
            Reference <span className="gd-ref">{purchase.ref}</span>
          </span>
          {priced?.ok ? <span className="pc-tabular">{priced.snapshot.sampleTotal ? "Demo total" : "Total"} {formatUsd(priced.snapshot.total)}</span> : null}
        </p>
      </div>
      <div className="gd-link__acts">
        <button type="button" className="btn btn--outline btn--sm" aria-expanded={open} aria-controls={detailsId} onClick={() => setOpen((value) => !value)}>
          {open ? "Hide purchase details" : "View purchase details"}
          <span className="sr-only"> for {title}</span>
        </button>
      </div>
      {open ? <PurchaseDetails purchase={purchase} priced={priced} link={link} guardian={guardian} id={detailsId} /> : <span id={detailsId} hidden />}
    </li>
  );
}

/**
 * A linked child's Student Plan page (Phase 1D.3C, G25): the plans the child holds (the always-shown
 * category, 1D.1 §5), each with its access and included benefits; the purchases this guardian made for
 * the child, with their details; buying a plan for the child; and what isn't decided (upgrades,
 * renewals, cancellations, refunds, replacements, overlapping plans), which can't be done here. Never
 * who else paid, what they paid or the child's own purchases. An ended, unknown or foreign link is
 * "not available".
 */
export function ChildPlanPage({ linkId }: { linkId: string }) {
  const { childPlans, view } = useParentUi();
  const access = childPlans(linkId);
  const name = access.status === "ready" ? access.link.name : null;
  usePortalTitle(name ? portalTitle("Student Plan", name) : null);
  if (access.status === "unavailable") return <NotAvailable />;
  if (access.status === "loading" || !view.guardian) return <ChildHeadSkeleton />;
  const { link, plans, purchases } = access;
  const target = planTarget(link);
  const byRef = new Map(purchases.map((purchase) => [purchase.ref, purchase]));
  const ordered = [...plans.filter((plan) => plan.status === "active"), ...plans.filter((plan) => plan.status !== "active")];

  return (
    <div className="gd-plan">
      <PageHead
        eyebrow={`${link.name} · ${link.board} · ${link.level}`}
        title="Student Plan"
        tags={<SampleTag />}
        lede={`Each Student Plan is for one subject at ${link.name}’s exam board and level. You see which plans ${link.name} holds and when their access ends, and the details of plans you bought yourself.`}
      >
        <p className="gd-head__cta">
          {target ? (
            <Link className="btn btn--primary" href={planStepHref(link.id, "buy")}>
              Buy a Student Plan for {link.name}
            </Link>
          ) : (
            <span className="gd-head__none">
              Student Plans aren’t listed for {link.board} {link.level} yet, so one can’t be bought for {link.name} here.
            </span>
          )}
        </p>
      </PageHead>

      <DataSection id="gd-plans" title={`${link.name}’s plans`} failsInPreview skeletonRows={2}>
        {() =>
          ordered.length ? (
            <ul className="gd-links" aria-label={`${link.name}’s Student Plans`}>
              {ordered.map((plan) => (
                <PlanRow key={plan.id} plan={plan} link={link} purchase={plan.purchaseRef ? (byRef.get(plan.purchaseRef) ?? null) : null} />
              ))}
            </ul>
          ) : (
            <p className="gd-empty">{link.name} doesn’t hold a Student Plan yet.</p>
          )
        }
      </DataSection>

      <DataSection id="gd-purchases" title="Your purchases" skeletonRows={1}>
        {() => (
          <>
            <p className="gd-sec__lede">
              Plans you bought for {link.name}. {link.name}’s own purchases, and anything another parent or guardian bought, stay private.
            </p>
            {purchases.length ? (
              <ul className="gd-links" aria-label={`Your purchases for ${link.name}`}>
                {purchases.map((purchase) => (
                  <PurchaseRow key={purchase.ref} purchase={purchase} link={link} guardian={view.guardian!} />
                ))}
              </ul>
            ) : (
              <p className="gd-empty">You haven’t bought a Student Plan for {link.name}.</p>
            )}
          </>
        )}
      </DataSection>

      <section className="gd-sec" aria-labelledby="gd-undecided-title">
        <h2 id="gd-undecided-title" className="gd-sec__title">
          Changing a plan
        </h2>
        <p className="gd-sec__lede">These aren’t decided yet, so none of them can be done here. Nothing changes a plan {link.name} already holds.</p>
        <ul className="gd-share" aria-label="Plan changes not decided yet">
          {UNDECIDED_PLAN_RULES.map((rule) => (
            <li key={rule} className="gd-share__row">
              <span className="gd-share__text">
                <b>{rule}</b>
              </span>
              <span className="gd-share__state">Not decided yet</span>
            </li>
          ))}
        </ul>
      </section>

      <p className="gd-note">
        Prices in US dollars. Plans and purchases here are samples: nothing was charged, and no plan was given to anyone. <Link href={childPageHref(link.id, "access")}>What you can see</Link>
        {view.note ? <span className="gd-note__sample">{view.note}</span> : null}
      </p>
    </div>
  );
}
