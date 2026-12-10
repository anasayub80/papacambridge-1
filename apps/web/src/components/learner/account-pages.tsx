"use client";

import { AccountLayout } from "@/components/account/account-layout";
import { Row, Rows, SettingsGroup } from "@/components/account/rows";
import { AccessStatus } from "@/components/pro/access-status";
import { ClosedSessions } from "@/components/pro/session-picker";
import { EXAM_BOARDS } from "@/data/boards";
import { benefitPhase, OWNERSHIP_RULES, PRO_BENEFITS } from "@/data/learner-access";
import {
  ACCESS_STATE_LABELS,
  daysLeftText,
  describeAccess,
  packageAvailability,
  plural,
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
  "Study packs and courses bought separately, under their own terms",
  "Saved questions, notes, cards, packs and courses",
  "Exam and test results, and the answers behind them",
  "Learning progress, the Mistakes Center and video history",
  "Your study plan and your subjects",
];

/* ---------- PapaCambridge Pro ---------- */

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
          title="PapaCambridge Pro"
          lede="A one-time pass for your exam session. It lasts until that session's date and never renews: when it ends you choose whether to get another."
        />
        <div className="lstack">
          <AccessStatus
            access={access}
            plansHref={proHref(routes.learnPro(), "plans")}
            studyHref={routes.learn()}
            onChooseSession={() => choose(null)}
          />

          {info.pkg && info.lastDay && info.start ? (
            <SettingsGroup id="pro-pass" title="Your pass" tag={<span className="tag tag--amber">Sample</span>}>
              <Rows>
                <Row label="Status" value={info.state === "expired" ? "Expired · back on Free" : ACCESS_STATE_LABELS[info.state]} />
                <Row label="Session package" value={info.pkg.name} note={`${info.pkg.session.label} ${info.pkg.session.year} exams`} />
                <Row
                  label={info.state === "expired" ? "Access ended" : "Access until"}
                  value={formatDay(info.lastDay)}
                  note="That day included. Fixed by the session, whenever the pass was bought."
                />
                <Row
                  label={info.state === "expired" ? "Since it ended" : "Access left"}
                  value={info.state === "expired" ? plural(info.daysSinceEnd, "day") : daysLeftText(info.daysLeft)}
                  note={info.state === "expired" ? undefined : `Of ${plural(info.total, "day")} from ${formatDay(info.start)}`}
                />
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
            title="What Pro includes"
            lede={
              <>
                Owner direction. Board coverage, which written notes and crash courses are included, and AI limits are not decided.{" "}
                <Link href={proHref(routes.learnPro(), "compare")}>Compare Free and Pro</Link>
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
              <p className="acc-group__lede">No earlier passes{access ? "" : ": you haven’t had Pro in this sample"}.</p>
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
            <ClosedSessions packages={closed} title="Not on sale" currentId={access?.packageId ?? null} />
          </SettingsGroup>

          <SettingsGroup id="pro-stays" title="When a pass ends">
            <p className="acc-group__lede">
              You&rsquo;re back on Free and nothing is deleted. Pro tools show their Pro label and a way to choose a session.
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
              {OWNERSHIP_RULES.proIncludesPacks ? "" : "Pro doesn’t include study packs, including topical study packs. "}
              Whether it includes any separately sold course is not decided. Buying Pro doesn&rsquo;t give you separately sold packs
              or courses.
            </p>
          </SettingsGroup>
        </div>
        {shown && access ? (
          <SessionDialog
            key={`${accessState}:${initialId ?? ""}`}
            open={open}
            onOpenChange={setOpen}
            access={access}
            initialId={initialId}
            closeLabel="Back to Pro"
          />
        ) : null}
        <SampleFootnote>
          Prototype: the Pro pass is a sample from a fixed date (8 Dec 2026). No payment, renewal or entitlement exists; locks and
          labels are display only.
        </SampleFootnote>
      </div>
    </AccountLayout>
  );
}
