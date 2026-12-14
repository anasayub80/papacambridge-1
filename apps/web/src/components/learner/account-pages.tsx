"use client";

import { AccountLayout } from "@/components/account/account-layout";
import { Row, Rows, SettingsGroup } from "@/components/account/rows";
import { AccessStatus } from "@/components/pro/access-status";
import { ClosedSessions } from "@/components/pro/session-picker";
import { EXAM_BOARDS } from "@/data/boards";
import { benefitPhase, OWNERSHIP_RULES, PRO_BENEFITS } from "@/data/learner-access";
import { PLANS_COMPARE_HREF, STUDENT_PLAN, STUDENT_PLANS } from "@/data/pricing";
import {
  describeAccess,
  packageAvailability,
  PRO_PACKAGES,
  purchasablePackages,
  SAMPLE_PASS_HISTORY,
  SAMPLE_TODAY,
  type ProSessionPackage,
} from "@/data/pro-sessions";
import { orderForPass, sampleOrderHistory } from "@/lib/account/orders";
import { formatDay } from "@/lib/calendar-date";
import { proHref } from "@/lib/pro-links";
import { routes } from "@/lib/routes";
import { Check } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useLearner } from "./learner-context";
import { PageHead, PlannedTag, SampleFootnote } from "./parts";

const SessionDialog = dynamic(() => import("@/components/pro/session-dialog").then((module) => module.SessionDialog), { ssr: false });

function coverageText(pkg: ProSessionPackage): string {
  if (!pkg.coverage) return "Not decided: which boards and qualifications a pass covers is open";
  return pkg.coverage.boards.map((slug) => EXAM_BOARDS.find((board) => board.slug === slug)?.code ?? slug).join(", ");
}

/** What a pass ending never takes away (owner direction, 1B.10 brief §15). */
const KEPT_AFTER_PRO = [
  "The free MCQ solver, public past papers, the reader and topical past papers",
  "Products and courses bought separately, under their own terms",
  "Saved questions, notes, cards, products and courses",
  "Exam and test results, and the answers behind them",
  "Learning progress, the Mistakes Center and video history",
  "Your study plan and your subjects",
];

/* ---------- Student Plan (the earlier Pro pass page) ---------- */

/**
 * Pro inside the account area (1B.2, extended in 1B.10E): the sample pass with its exact last day,
 * what is left and how it was bought (one-time, never renewed), the four benefits, earlier passes,
 * the sessions on sale and not, the related sample order, and what stays when a pass ends.
 * Choosing another session goes through the shared session dialog and the demo cart.
 */
export function LearnerProPage() {
  const { access, accessState, owner, activity } = useLearner();
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false);
  const [initialId, setInitialId] = useState<string | null>(null);
  const info = describeAccess(access);
  const orders = useMemo(() => sampleOrderHistory({ owner, samplePurchases: activity === "sample", accessState }), [owner, activity, accessState]);
  const currentOrder = orderForPass(orders, access);
  const history = SAMPLE_PASS_HISTORY[accessState];
  const onSale = purchasablePackages(SAMPLE_TODAY);
  const closed = PRO_PACKAGES.filter((pkg) => {
    const availability = packageAvailability(pkg, SAMPLE_TODAY);
    return availability !== "on-sale" && (availability !== "access-ended" || pkg.id === access?.packageId);
  });
  const choose = (id: string | null) => {
    setInitialId(id);
    setShown(true);
    setOpen(true);
  };

  return (
    <AccountLayout back={false}>
      <div className="lpage">
        <PageHead
          title={STUDENT_PLAN}
          lede="A one-time payment with a last day of access; it never renews. This sample still sells its pass by exam session: how that becomes Go, Plus, Pro or Ultra for your level is not decided."
        />
        <div className="lstack">
          <AccessStatus
            wording="plan"
            access={access}
            plansHref={proHref(routes.learnPro(), "plans")}
            studyHref={routes.learn()}
            onChooseSession={() => choose(null)}
          />

          {info.pkg && info.lastDay && info.start ? (
            /* The card above already gives the status, the last day and the days left (1B.11G): these are the other details. */
            <SettingsGroup id="pro-pass" title="Pass details" tag={<span className="tag tag--amber">Sample</span>}>
              <Rows>
                <Row label="Session package" value={info.pkg.name} note={`${info.pkg.session.label} ${info.pkg.session.year} exams · from ${formatDay(info.start)}`} />
                <Row label="Purchase type" value="One-time exam-session pass" note="Never renews automatically and nothing is charged again" />
                <Row label="Coverage" value={coverageText(info.pkg)} />
                <Row
                  label="Sample order"
                  value={currentOrder ? currentOrder.reference : "No sample order for this pass"}
                  note={currentOrder ? `Bought ${formatDay(currentOrder.placedOn)} · open the order or its sample receipt` : undefined}
                  href={currentOrder ? routes.learnOrder(currentOrder.id) : undefined}
                />
              </Rows>
              {currentOrder ? (
                <p className="acc-note">
                  <Link href={routes.learnReceipt(currentOrder.id)}>View the sample receipt for {currentOrder.reference}</Link>
                </p>
              ) : null}
            </SettingsGroup>
          ) : null}

          <SettingsGroup
            id="pro-covers"
            title="What the sample pass includes"
            lede={
              <>
                The four benefits of the earlier sample pass, which this prototype still uses. What each {STUDENT_PLAN} includes is on
                the plans page. <Link href={PLANS_COMPARE_HREF}>Compare the {STUDENT_PLANS}</Link>
              </>
            }
          >
            <ul className="lchecks">
              {PRO_BENEFITS.map((benefit) => {
                const phase = benefitPhase(benefit);
                return (
                  <li key={benefit.id}>
                    <Check width={16} height={16} strokeWidth={2} aria-hidden="true" />
                    <span>
                      {benefit.title}
                      {phase ? <PlannedTag phase={phase} /> : null}
                      <span className="lchecks__note">{benefit.summary}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </SettingsGroup>

          <SettingsGroup
            id="pro-history"
            title="Previous passes"
            tag={history.length ? <span className="tag tag--amber">Sample</span> : null}
            lede={history.length ? "Each pass ended on its own session's date. Nothing renewed." : undefined}
          >
            {history.length ? (
              <Rows>
                {history.map((pass) => {
                  const past = describeAccess(pass);
                  const order = orderForPass(orders, pass);
                  return past.pkg && past.lastDay ? (
                    <Row
                      key={`${pass.packageId}@${pass.purchasedOn}`}
                      label={past.pkg.name}
                      value={`${formatDay(pass.purchasedOn)} to ${formatDay(past.lastDay)}`}
                      note={order ? `Ended · sample order ${order.reference}` : "Ended"}
                      href={order ? routes.learnOrder(order.id) : undefined}
                    />
                  ) : null;
                })}
              </Rows>
            ) : (
              <p className="acc-group__lede">No earlier passes{access ? "" : `: you haven’t had a ${STUDENT_PLAN} in this sample`}.</p>
            )}
          </SettingsGroup>

          <SettingsGroup
            id="pro-sessions"
            title="Exam sessions"
            lede="Each session ends on its own configured date. Choosing another never adds months to a pass; overlaps, early repurchase, upgrades and prorating are not decided."
          >
            {onSale.length ? (
              <Rows label="On sale">
                {onSale.map((pkg) => {
                  const own = pkg.id === access?.packageId;
                  return (
                    <Row
                      key={pkg.id}
                      label={pkg.name}
                      value={`Access until ${formatDay(pkg.accessUntil)}, that day included`}
                      note={own ? "Your pass · buying the same session again is not decided" : `On sale until ${formatDay(pkg.sales.until)}`}
                      end={
                        own ? (
                          <span className="tag tag--navy">Your pass</span>
                        ) : access ? (
                          <button
                            type="button"
                            className="btn btn--neutral btn--sm"
                            aria-haspopup="dialog"
                            aria-label={`Choose the ${pkg.name}`}
                            onClick={() => choose(pkg.id)}
                          >
                            Choose
                          </button>
                        ) : (
                          <Link className="btn btn--neutral btn--sm" href={proHref(routes.learnPro(), "plans", pkg.id)} aria-label={`Choose the ${pkg.name}`}>
                            Choose
                          </Link>
                        )
                      }
                    />
                  );
                })}
              </Rows>
            ) : (
              <p className="acc-group__lede">No session is on sale on {formatDay(SAMPLE_TODAY)}.</p>
            )}
            {closed.length ? (
              <details className="acc-more">
                <summary>Sessions not on sale ({closed.length})</summary>
                <ClosedSessions packages={closed} title="Not on sale" currentId={access?.packageId ?? null} />
              </details>
            ) : null}
          </SettingsGroup>

          {/* Secondary (1B.11G): what stays after a pass, one click away rather than a full section. */}
          <details className="acc-more" id="pro-stays">
            <summary>What happens when a pass ends</summary>
            <p className="acc-group__lede">
              You&rsquo;re back on Free and nothing is deleted. Plan features show the plan they need and a way to see the plans.
            </p>
            <ul className="lchecks">
              {KEPT_AFTER_PRO.map((text) => (
                <li key={text}>
                  <Check width={16} height={16} strokeWidth={2} aria-hidden="true" />
                  <span>{text}</span>
                </li>
              ))}
            </ul>
            <p className="acc-note">
              {OWNERSHIP_RULES.proIncludesPacks ? "" : "The sample pass doesn’t include products sold separately, such as topical past papers. "}
              Whether a {STUDENT_PLAN} includes any separately sold product or course is not decided.
            </p>
          </details>
        </div>
        {shown && access ? (
          <SessionDialog
            key={`${accessState}:${initialId ?? ""}`}
            open={open}
            onOpenChange={setOpen}
            access={access}
            initialId={initialId}
            closeLabel="Back to your plan"
          />
        ) : null}
        <SampleFootnote>
          {process.env.PC_FIXTURES === "1"
            ? "Prototype: the pass is a sample from a fixed date (8 Dec 2026). No payment, renewal or entitlement exists; locks and labels are display only."
            : "Prototype: payments aren’t connected yet, so no plan can be bought. Locks and labels are display only."}
        </SampleFootnote>
      </div>
    </AccountLayout>
  );
}
