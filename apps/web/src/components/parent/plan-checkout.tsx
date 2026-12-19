"use client";

import { DEMO_OUTCOMES, DEMO_PROCESSING_MS, type DemoOutcome } from "@/components/checkout/demo-payment";
import { PlanOrderSummary } from "@/components/checkout/plan-order-summary";
import { ErrorSummary, focusSoon, TextField, type FormErrorItem } from "@/components/forms/fields";
import type { ChildLink, GuardianIdentity } from "@/data/parent/model";
import { demoEmailError, formatUsd } from "@/data/commerce";
import { isStudentPlanId, planBenefits, studentPlan } from "@/data/student-plans";
import { formatDay } from "@/lib/calendar-date";
import { demoReference } from "@/lib/demo-reference";
import { planDemoReference, planTermsText, type DemoPlanSnapshot, type PlanCheckoutResult } from "@/lib/plan-checkout";
import { AlertTriangle, Check, CircleCheck, CreditCard, EyeOff, GraduationCap, LoaderCircle, Lock, Receipt, Sparkles, UserRound } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type RefObject } from "react";
import { ChildHeadSkeleton, NotAvailable } from "./child-overview";
import { childPageHref, getAccountDestination, planStepHref, portalTitle, PORTAL_NAME } from "./nav-config";
import { useParentUi, type ChildPlansAccess } from "./parent-context";
import { PageHead, SampleTag, usePortalTitle } from "./parts";
import { beneficiaryProblem, planTarget, type BeneficiaryProblem } from "./plans";

// Reviewer-only (the student ending the link mid-checkout): development builds with fixtures only.
const StudentSim =
  process.env.NODE_ENV !== "production" && process.env.PC_FIXTURES === "1"
    ? dynamic(() => import("./student-sim").then((module) => module.StudentSim))
    : null;

// The student checkout's outcomes, with the two hints said to the guardian, who is the one paying.
const GUARDIAN_HINTS: Partial<Record<DemoOutcome, string>> = {
  cancel: "Shows what you see if you cancel at the payment step.",
  unavailable: "Shows what you see if payments are down.",
};
const OUTCOMES = DEMO_OUTCOMES.map((option) => ({ ...option, hint: GUARDIAN_HINTS[option.id] ?? option.hint }));

type FieldId = "gpc-name" | "gpc-email";

/** What the purchase was, kept only on this page after a successful demo payment: never saved or sent. */
interface DemoPurchase {
  readonly ref: string;
  readonly snapshot: DemoPlanSnapshot;
  readonly child: ChildLink;
  readonly guardian: GuardianIdentity;
  readonly receiptEmail: string;
  readonly day: string | null;
}

/** A link that is still active and still the same child, with nothing in the way of this plan (checked again before paying). */
function stillEligible(access: ChildPlansAccess, link: ChildLink, snapshot: DemoPlanSnapshot, subject: string | null | undefined): boolean {
  if (access.status !== "ready" || access.link.id !== link.id) return false;
  const target = planTarget(access.link);
  return !beneficiaryProblem(target, { board: snapshot.board, level: snapshot.level, boardCode: snapshot.boardCode, levelName: snapshot.levelName, subject }, access.plans);
}

/**
 * The plan's facts, as the checkout and the confirmation list them. The checkout names the purchaser
 * and the student in their own steps just above, so it leaves those two rows out.
 */
function PurchaseFacts({ guardian, link, snapshot, parties = true }: { guardian: GuardianIdentity; link: ChildLink; snapshot: DemoPlanSnapshot; parties?: boolean }) {
  return (
    <dl className="gd-facts">
      {parties ? (
        <>
          <div>
            <dt>Purchasing as</dt>
            <dd>Parent / Guardian · {guardian.name}</dd>
          </div>
          <div>
            <dt>Student receiving the plan</dt>
            <dd>{link.name}</dd>
          </div>
        </>
      ) : null}
      <div>
        <dt>Exam board</dt>
        <dd>{snapshot.boardCode}</dd>
      </div>
      <div>
        <dt>Qualification</dt>
        <dd>{snapshot.levelName}</dd>
      </div>
      <div>
        <dt>Subject</dt>
        <dd>{snapshot.subjectName ?? "Not named"}</dd>
      </div>
      <div>
        <dt>Student Plan</dt>
        <dd>{snapshot.planName}</dd>
      </div>
    </dl>
  );
}

/** The included resources and the optional add-ons, apart: what the plan gives, then what is charged on top. */
function IncludedAndAddons({ snapshot }: { snapshot: DemoPlanSnapshot }) {
  const included = snapshot.lines.filter((line) => line.kind !== "plan" && line.included);
  const addons = snapshot.lines.filter((line) => line.kind !== "plan" && !line.included && line.kind !== "discount");
  return (
    <div className="gd-incl">
      <div>
        <p className="gd-incl__h">Included resources</p>
        {included.length ? (
          <ul className="gd-incl__list">
            {included.map((line) => (
              <li key={line.id}>
                <Check width={16} height={16} strokeWidth={2.4} aria-hidden="true" />
                <span>
                  {line.label}
                  {line.detail ? <small>{line.detail}</small> : null}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="gd-incl__none">None to set up for this subject.</p>
        )}
      </div>
      <div>
        <p className="gd-incl__h">Optional add-ons</p>
        {addons.length ? (
          <ul className="gd-incl__list">
            {addons.map((line) => (
              <li key={line.id}>
                <span>
                  {line.label}
                  {line.detail ? <small>{line.detail}</small> : null}
                </span>
                <span className="pc-tabular">{line.amount === null ? "Included" : formatUsd(line.amount)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="gd-incl__none">None chosen.</p>
        )}
      </div>
    </div>
  );
}

/** The purchase can't go ahead: the link ended (or changed) on this page. Says nothing more about the student. */
function LinkEnded() {
  usePortalTitle(portalTitle("Purchase stopped"));
  return (
    <div className="gd-center">
      <PageHead
        eyebrow={PORTAL_NAME}
        title="This purchase can’t go ahead"
        lede="You’re no longer linked to this student, so a Student Plan can’t be bought for them. Nothing was charged and no plan was given."
      >
        <p className="gd-head__cta">
          <Link className="btn btn--primary" href={getAccountDestination("children").href}>
            Go to your children
          </Link>
        </p>
      </PageHead>
    </div>
  );
}

/** A choice that can't be checked out for this child: the URL is incomplete or tampered, or the child can't receive it. */
function CannotBuy({ link, title, lede, retry }: { link: ChildLink; title: string; lede: string; retry: { href: string; label: string } }) {
  usePortalTitle(portalTitle("Checkout", link.name));
  return (
    <div className="gd-plan">
      <PageHead eyebrow={`${link.name} · ${link.board} · ${link.level}`} title={title} lede={lede}>
        <p className="gd-head__cta">
          <Link className="btn btn--primary" href={retry.href}>
            {retry.label}
          </Link>
          <Link className="btn btn--outline" href={childPageHref(link.id, "plan")}>
            Back to {link.name}’s Student Plan
          </Link>
        </p>
      </PageHead>
    </div>
  );
}

function problemText(problem: BeneficiaryProblem, link: ChildLink): { title: string; lede: string } {
  switch (problem.kind) {
    case "no-plans":
      return { title: `Student Plans aren’t listed for ${link.board} ${link.level}`, lede: `A plan can’t be bought for ${link.name} yet. Nothing was charged.` };
    case "other-level":
      return {
        title: `This plan isn’t for ${link.name}’s level`,
        lede: `The plan chosen is for ${problem.chosen}, but ${link.name} studies ${link.board} ${link.level}. A plan you buy is always for your child’s own exam board and level. Nothing was charged.`,
      };
    case "held":
      return {
        title: `${link.name} already has a plan for ${problem.plan.subject}`,
        lede: `Whether a second plan, an upgrade or a replacement can be bought for a subject ${link.name} already has isn’t decided yet, so it can’t be bought here. Choose another subject, or leave the plan ${link.name} has. Nothing was charged.`,
      };
  }
}

/**
 * The demo checkout for a Student Plan a guardian buys for a linked child (Phase 1D.3C, G25): the
 * student's checkout steps and parts (the plan summary, the demo outcomes, processing, failure and
 * Try again), with the purchaser and the beneficiary apart. The guardian is signed in to their own
 * portal, so there is no account step; the receipt is theirs; there is no parent or guardian email
 * field and no invitation is ever made. The link is checked again when the demo payment starts and
 * when it finishes; a link that ended stops the purchase. On success it shows a confirmation of what
 * the purchase would give, on this page only: no plan, entitlement, order, library change, receipt
 * or email exists, and nothing is written to any store.
 *
 * `result` is the plan choice from the URL, priced on the server by the student's own checkout
 * parser (`planCheckoutFromParams` and `planQuote`), so the same choice costs the same here.
 */
export function ParentPlanCheckout({ linkId, result, changeQuery }: { linkId: string; result: PlanCheckoutResult; changeQuery: string }) {
  const { childPlans, view, announce } = useParentUi();
  const access = childPlans(linkId);
  // The newest answer, for the checks when the demo payment starts and when it finishes.
  const latest = useRef(childPlans);
  useEffect(() => {
    latest.current = childPlans;
  }, [childPlans]);
  const [phase, setPhase] = useState<"idle" | "processing" | "failed" | "done" | "stopped">("idle");
  const [outcome, setOutcome] = useState<DemoOutcome>("approve");
  const [draft, setDraft] = useState<{ name: string | null; email: string | null }>({ name: null, email: null });
  const [submitted, setSubmitted] = useState(false);
  const [purchase, setPurchase] = useState<DemoPurchase | null>(null);
  // Whether this page has shown the checkout for a live link: if the link then ends, the purchase stops here.
  const [linked, setLinked] = useState(false);
  if (access.status === "ready" && !linked) setLinked(true);
  const summaryRef = useRef<HTMLDivElement>(null);
  const failRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);
  const timer = useRef<number | null>(null);
  const name = access.status === "ready" ? access.link.name : null;
  usePortalTitle(phase === "done" && purchase ? portalTitle("Demo purchase complete", purchase.child.name) : name ? portalTitle("Checkout", name) : null);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );
  useEffect(() => {
    if (phase === "done") doneRef.current?.focus();
  }, [phase]);

  if (phase === "done" && purchase) return <DemoConfirmation purchase={purchase} doneRef={doneRef} />;
  if (phase === "stopped") return <LinkEnded />;
  if (access.status === "loading" || (access.status === "ready" && !view.guardian)) return <ChildHeadSkeleton />;
  if (access.status === "unavailable") return linked ? <LinkEnded /> : <NotAvailable />;

  const { link, plans } = access;
  const guardian = view.guardian!;
  const buyHref = planStepHref(link.id, "buy");
  if (!result.ok) {
    // The plans flow's reason, in this flow's step names: a parent chooses variants on Add-ons (1D.7 PQA-016).
    const reason = result.reason.replace("on the Subjects step", "on the Add-ons step");
    return <CannotBuy link={link} title="This plan choice can’t be checked out" lede={`${reason} Nothing was charged.`} retry={{ href: buyHref, label: `Choose a plan for ${link.name}` }} />;
  }
  const { snapshot, selection } = result;
  const problem = beneficiaryProblem(planTarget(link), { board: snapshot.board, level: snapshot.level, boardCode: snapshot.boardCode, levelName: snapshot.levelName, subject: selection.subject }, plans);
  if (problem) {
    const text = problemText(problem, link);
    const retry =
      problem.kind === "held"
        ? { href: planStepHref(link.id, "buy", new URLSearchParams({ plan: snapshot.planId, step: "add-ons" }).toString()), label: "Choose another subject" }
        : { href: buyHref, label: `Choose a plan for ${link.name}` };
    return <CannotBuy link={link} title={text.title} lede={text.lede} retry={retry} />;
  }

  const changeHref = planStepHref(link.id, "buy", changeQuery);
  const totalText = formatUsd(snapshot.total);
  const values: Record<FieldId, string> = { "gpc-name": draft.name ?? guardian.name, "gpc-email": draft.email ?? guardian.address };
  const found: FormErrorItem[] = [];
  if (!values["gpc-name"].trim()) found.push({ id: "gpc-name", message: "Enter a name for the receipt." });
  const emailProblem = demoEmailError(values["gpc-email"]);
  if (emailProblem) found.push({ id: "gpc-email", message: emailProblem });
  const errors = submitted ? found : [];
  const errorFor = (id: FieldId) => errors.find((error) => error.id === id)?.message ?? null;
  const busy = phase === "processing";
  const cannotPay = outcome === "unavailable";

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setSubmitted(true);
    if (found.length) {
      setPhase("idle");
      focusSoon(() => summaryRef.current);
      return;
    }
    if (cannotPay) return;
    // The link is checked again before the demo payment goes ahead.
    if (!stillEligible(latest.current(linkId), link, snapshot, selection.subject)) {
      setPhase("stopped");
      return;
    }
    setPhase("processing");
    const chosen = outcome;
    const receiptEmail = values["gpc-email"].trim();
    timer.current = window.setTimeout(() => {
      timer.current = null;
      // And again when it finishes: a link that ended meanwhile stops it, and nothing is charged.
      if (!stillEligible(latest.current(linkId), link, snapshot, selection.subject)) {
        setPhase("stopped");
        announce("The purchase stopped: you’re no longer linked to this student. Nothing was charged.");
        return;
      }
      if (chosen === "decline" || chosen === "cancel") {
        setPhase("failed");
        focusSoon(() => failRef.current);
        return;
      }
      // Nothing is saved or sent: the confirmation lives on this page until you leave it.
      setPurchase({ ref: demoReference(`guardian-plan:${link.id}:${planDemoReference(snapshot)}`), snapshot, child: link, guardian, receiptEmail, day: view.asOf });
      setPhase("done");
    }, DEMO_PROCESSING_MS);
  }

  const set = (field: "name" | "email") => (value: string) => setDraft((prev) => ({ ...prev, [field]: value }));

  return (
    <div className="gd-pay">
      <PageHead
        eyebrow={`${link.name} · ${link.board} · ${link.level}`}
        title="Checkout"
        tags={<SampleTag>Demo</SampleTag>}
        lede={
          <>
            Buying a Student Plan for {link.name}. A demo: <b>no payment is taken</b>, no order is created and no plan is given to {link.name}.
          </>
        }
      />

      <details className="cko__mob">
        <summary>
          <span>
            Order summary <span className="pc-tabular">(1)</span>
          </span>
          <b className="pc-tabular">{totalText}</b>
        </summary>
        <div className="cko__mob-body">
          <PlanOrderSummary plan={snapshot} changeHref={changeHref} />
        </div>
      </details>

      <div className="cko__grid">
        <form className="cko__form" noValidate onSubmit={submit} aria-describedby="gpc-privacy" aria-busy={busy || undefined}>
          <ErrorSummary ref={summaryRef} errors={errors} />

          <section className="cko__step" aria-labelledby="gpc-who-h">
            <h2 className="cko__step-h" id="gpc-who-h">
              <span className="cko__n" aria-hidden="true">
                1
              </span>
              Purchasing as
            </h2>
            <div className="cko__acct">
              <UserRound width={20} height={20} strokeWidth={1.9} aria-hidden="true" />
              <p>
                Parent / Guardian · <b>{guardian.name}</b>
                <span className="cko__acct-mail">{guardian.address}</span>
              </p>
            </div>
            <p className="sample-note">You pay and get the receipt. Signed in to your Parent / Guardian account.</p>
          </section>

          <section className="cko__step" aria-labelledby="gpc-for-h">
            <h2 className="cko__step-h" id="gpc-for-h">
              <span className="cko__n" aria-hidden="true">
                2
              </span>
              Student receiving the plan
            </h2>
            <div className="cko__acct">
              <GraduationCap width={20} height={20} strokeWidth={1.9} aria-hidden="true" />
              <p>
                <b>{link.name}</b>
                <span className="cko__acct-mail">
                  {link.board} · {link.level} · Linked since {formatDay(link.linkedSince)}
                </span>
              </p>
            </div>
            <PurchaseFacts guardian={guardian} link={link} snapshot={snapshot} parties={false} />
            <p className="gd-pay__note">
              <EyeOff width={16} height={16} strokeWidth={2} aria-hidden="true" />
              <span>
                The plan is {link.name}’s. Buying it doesn’t show you more of {link.name}’s information: {link.name} still chooses what you see. To buy for another child,
                open their Student Plan page.
              </span>
            </p>
          </section>

          <fieldset className="cko__step" disabled={busy} aria-describedby="gpc-details-note">
            <legend className="cko__step-h">
              <span className="cko__n" aria-hidden="true">
                3
              </span>
              Receipt details
            </legend>
            <p className="sample-note" id="gpc-details-note">
              Your receipt, in your name. Use made-up details: this demo never sends a receipt.
            </p>
            <div className="cko__fields">
              <TextField
                id="gpc-name"
                label="Name on the receipt"
                autoComplete="off"
                value={values["gpc-name"]}
                onChange={(event) => set("name")(event.target.value)}
                error={errorFor("gpc-name")}
                maxLength={80}
              />
              <TextField
                id="gpc-email"
                label="Your email for the receipt"
                type="email"
                inputMode="email"
                autoComplete="off"
                hint="Example addresses only, such as parent@example.com."
                value={values["gpc-email"]}
                onChange={(event) => set("email")(event.target.value)}
                error={errorFor("gpc-email")}
                maxLength={120}
              />
            </div>
          </fieldset>

          <fieldset className="cko__step" disabled={busy}>
            <legend className="cko__step-h">
              <span className="cko__n" aria-hidden="true">
                4
              </span>
              Payment
            </legend>
            <div className="cko__pay">
              <p className="cko__pay-h">
                <CreditCard width={20} height={20} strokeWidth={1.9} aria-hidden="true" />
                Payment provider not chosen
                <span className="tag tag--amber">Placeholder</span>
              </p>
              <p className="cko__pay-p">
                There are no card, bank or wallet fields: this prototype never collects payment details. When a provider is approved, its secure form goes here.
              </p>
              <fieldset className="cko__outcomes">
                <legend>
                  Demo outcome <span className="tag">Prototype</span>
                </legend>
                {OUTCOMES.map((option) => (
                  <label key={option.id} className="cko__outcome">
                    <input
                      type="radio"
                      name="gpc-outcome"
                      value={option.id}
                      checked={outcome === option.id}
                      onChange={() => {
                        setOutcome(option.id);
                        if (phase === "failed") setPhase("idle");
                      }}
                    />
                    <span>
                      <b>{option.label}</b>
                      <small>{option.hint}</small>
                    </span>
                  </label>
                ))}
              </fieldset>
              {outcome === "unavailable" ? (
                <p className="cko__alert" role="alert">
                  <AlertTriangle width={18} height={18} strokeWidth={2} aria-hidden="true" />
                  <span>Payment is unavailable right now (demo state). Nothing has been charged and your plan choice is kept. Try again later.</span>
                </p>
              ) : null}
            </div>
          </fieldset>

          <section className="cko__step cko__review" aria-labelledby="gpc-review-h">
            <h2 className="cko__step-h" id="gpc-review-h">
              <span className="cko__n" aria-hidden="true">
                5
              </span>
              Review and place the demo order
            </h2>
            <IncludedAndAddons snapshot={snapshot} />
            <ul className="cko__terms">
              <li>
                <b>
                  {snapshot.planName} plan for {link.name}, {snapshot.boardCode} {snapshot.levelName}
                  {snapshot.subjectName ? ` · ${snapshot.subjectName}` : ""}: {snapshot.sampleTotal ? "demo total" : "total"} {totalText}
                </b>
                {snapshot.sampleTotal ? " (includes sample add-on prices)" : ""}, paid by you. Nothing is charged in this demo.
              </li>
              <li>{planTermsText(snapshot)}.</li>
              <li>No plan is given: nothing changes in {link.name}’s account, library or orders, or in your purchases.</li>
              <li>
                Refunds, cancellations, upgrades and renewals are not decided. See the <Link href="/legal/refunds">refund policy draft</Link>.
              </li>
            </ul>

            {phase === "failed" ? (
              <div className="cko__alert cko__alert--fail" role="alert" tabIndex={-1} ref={failRef}>
                <AlertTriangle width={18} height={18} strokeWidth={2} aria-hidden="true" />
                {outcome === "cancel" ? (
                  <span>
                    <b>The demo payment was cancelled.</b> Nothing was charged and your plan choice is kept. Try again when you&rsquo;re ready, or choose another demo outcome.
                  </span>
                ) : (
                  <span>
                    <b>The demo payment didn&rsquo;t go through.</b> Nothing was charged and your plan choice is kept. Try again, or choose another demo outcome.
                  </span>
                )}
              </div>
            ) : null}

            <button
              type="submit"
              className="btn btn--primary btn--block cko__place"
              disabled={cannotPay}
              aria-disabled={busy || undefined}
              aria-describedby={cannotPay ? "gpc-reason" : undefined}
            >
              {busy ? (
                <LoaderCircle className="cko__spin" width={18} height={18} strokeWidth={2} aria-hidden="true" />
              ) : (
                <Lock width={18} height={18} strokeWidth={2} aria-hidden="true" />
              )}
              {busy ? "Processing demo payment…" : `${phase === "failed" ? "Try again" : "Place demo order"} · ${totalText}`}
            </button>
            {cannotPay ? (
              <p className="cko__reason" id="gpc-reason">
                Payment is unavailable in this demo state. Choose another demo outcome to continue.
              </p>
            ) : null}
            <p className="cko__status" role="status">
              {busy ? "Simulating payment processing. Nothing is being charged." : ""}
            </p>
            <p className="sample-note" id="gpc-privacy">
              Nothing you type here leaves this browser tab: no network request is made.
            </p>
          </section>
        </form>

        <aside className="cko__aside" aria-labelledby="gpc-sum-h">
          <div className="cko__sum">
            <h2 className="cartp__sum-h" id="gpc-sum-h">
              Order summary
            </h2>
            <p className="gd-pay__for">For {link.name} · paid by you</p>
            <PlanOrderSummary plan={snapshot} changeHref={changeHref} />
            <div className="otot__notes">
              <p>
                Prices in US dollars, worked out exactly as for a student buying the same plan. Nothing is ever charged.
              </p>
            </div>
          </div>
        </aside>
      </div>

      {phase !== "processing" && process.env.NODE_ENV !== "production" && process.env.PC_FIXTURES === "1" && StudentSim ? <StudentSim linkId={link.id} /> : null}
    </div>
  );
}

/**
 * The demo confirmation (1D.3C): what the purchase would give the student, said as a preview. No
 * payment, plan, entitlement, order, receipt or email exists; the student's account, library and
 * orders and the guardian's purchases are unchanged. Kept on this page only.
 */
function DemoConfirmation({ purchase, doneRef }: { purchase: DemoPurchase; doneRef: RefObject<HTMLHeadingElement | null> }) {
  const { snapshot, child, guardian } = purchase;
  const tier = isStudentPlanId(snapshot.planId) ? studentPlan(snapshot.planId) : null;
  const benefits = tier ? (({ own, also }) => [...own, ...also])(planBenefits(tier)) : [];
  const [open, setOpen] = useState(false);
  return (
    <div className="gd-pay gd-pcf">
      <div className="ocf__head">
        <p className="ocf__tags">
          <span className="tag tag--amber">Demo purchase · not a real purchase</span>
        </p>
        <CircleCheck className="ocf__icon" width={44} height={44} strokeWidth={1.6} aria-hidden="true" />
        <h1 className="gd-head__title" tabIndex={-1} ref={doneRef} data-page-title="">
          Demo purchase complete
        </h1>
        <p className="cko__lede">
          This shows what a confirmation could look like. <b>No payment was taken</b> and <b>no Student Plan was given to {child.name}</b>: nothing changes in{" "}
          {child.name}’s account, library or orders, or in your purchases.
        </p>
        <dl className="ocf__ref">
          <div>
            <dt>Demo reference</dt>
            <dd className="gd-ref pc-tabular">{purchase.ref}</dd>
          </div>
          {purchase.day ? (
            <div>
              <dt>Date</dt>
              <dd>{formatDay(purchase.day)} (sample)</dd>
            </div>
          ) : null}
          <div>
            <dt>Receipt to</dt>
            <dd>{purchase.receiptEmail} (not sent)</dd>
          </div>
        </dl>
      </div>

      <div className="ocf__grid">
        <section aria-labelledby="gpc-items-h" className="ocf__items">
          <h2 className="pg-h2" id="gpc-items-h">
            In this demo purchase
          </h2>
          <PurchaseFacts guardian={guardian} link={child} snapshot={snapshot} />
          <PlanOrderSummary plan={snapshot} />
        </section>

        <section aria-labelledby="gpc-next-h" className="ocf__next">
          <h2 className="pg-h2" id="gpc-next-h">
            What happens next
          </h2>
          <ul className="ocf__steps">
            <li className="ocf__lib">
              <Sparkles width={22} height={22} strokeWidth={1.8} aria-hidden="true" />
              <div>
                <p className="ocf__step-h">What {child.name} would get</p>
                <p>
                  Once a real payment is confirmed, {snapshot.planName}
                  {snapshot.subjectName ? ` for ${snapshot.subjectName}` : ""} would open in {child.name}’s own account. {planTermsText(snapshot)}. This demo gives nothing.
                </p>
                {benefits.length ? (
                  <>
                    <button type="button" className="gd-linkbtn" aria-expanded={open} aria-controls="gpc-benefits" onClick={() => setOpen((value) => !value)}>
                      {open ? `Hide what ${snapshot.planName} includes` : `What ${snapshot.planName} includes · ${benefits.length} benefits`}
                    </button>
                    <ul className="gd-planben__list" id="gpc-benefits" hidden={!open}>
                      {benefits.map((feature) => (
                        <li key={feature.name}>
                          <Check width={16} height={16} strokeWidth={2.4} aria-hidden="true" />
                          {feature.name}
                        </li>
                      ))}
                    </ul>
                  </>
                ) : null}
              </div>
            </li>
            <li>
              <EyeOff width={22} height={22} strokeWidth={1.8} aria-hidden="true" />
              <div>
                <p className="ocf__step-h">What you see doesn’t change</p>
                <p>Paying for a plan doesn’t show you more of {child.name}’s information. {child.name} still chooses what you see.</p>
              </div>
            </li>
            <li>
              <Receipt width={22} height={22} strokeWidth={1.8} aria-hidden="true" />
              <div>
                <p className="ocf__step-h">No receipt or email</p>
                <p>This demo sends nothing and isn’t added to your purchases. No one is invited or told.</p>
              </div>
            </li>
          </ul>
          <div className="ph__ctas gd-pcf__ctas">
            <Link className="btn btn--primary" href={childPageHref(child.id, "plan")}>
              Back to {child.name}’s Student Plan
            </Link>
            <Link className="btn btn--outline" href={getAccountDestination("children").href}>
              Children
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
