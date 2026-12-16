"use client";

import { TextField } from "@/components/forms/fields";
import type { ChildLink, PendingRequest, RelationshipLabel } from "@/data/parent/model";
import { formatDay } from "@/lib/calendar-date";
import { ChevronRight, KeyRound, Mail } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { addressProblem, CODE_LENGTH, LIMITS_NOTE, linkCodeProblem, normalizeAddress, PROTOTYPE_LIMITS } from "./links";
import { childHref, getAccountDestination, portalTitle } from "./nav-config";
import { useParentUi } from "./parent-context";
import { PageHead, usePortalTitle, WhatYouSee } from "./parts";

type Step =
  | { readonly name: "choose" }
  | { readonly name: "email" }
  | { readonly name: "code" }
  | { readonly name: "sent"; readonly address: string }
  | { readonly name: "linked"; readonly link: ChildLink };

const STEP_TITLES: Record<Step["name"], string> = {
  choose: "Link a child",
  email: "Send a request",
  code: "Enter your child’s code",
  sent: "Request sent",
  linked: "Linked",
};

const LABELS: readonly RelationshipLabel[] = ["Parent", "Guardian"];

/** "You are their": Parent or Guardian. A display label only: every link has the same scope (G9). */
export function LabelChoice({ value, onChange, name }: { value: RelationshipLabel; onChange: (next: RelationshipLabel) => void; name: string }) {
  return (
    <fieldset className="gd-fieldset" aria-describedby={`${name}-hint`}>
      <legend className="ff__label">You are their</legend>
      <div className="gd-opts">
        {LABELS.map((label) => (
          <label key={label} className="gd-opt">
            <input type="radio" name={name} value={label} checked={value === label} onChange={() => onChange(label)} />
            {label}
          </label>
        ))}
      </div>
      <p id={`${name}-hint`} className="ff__hint">
        A label only: it doesn’t change what you can see.
      </p>
    </fieldset>
  );
}

const stepEyebrow = (step: 2 | 3) => `Link a child · Step ${step} of 3`;

/** Step 2a: a request to the student's address. The answer never says whether a student uses it. */
function EmailStep({ onSent, onBack }: { onSent: (address: string) => void; onBack: () => void }) {
  const { act } = useParentUi();
  const [address, setAddress] = useState("");
  const [label, setLabel] = useState<RelationshipLabel>("Parent");
  const [error, setError] = useState<string | null>(null);
  const [waiting, setWaiting] = useState<PendingRequest | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const notice = useRef<HTMLDivElement>(null);
  const children = getAccountDestination("children");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const problem = addressProblem(address);
    setError(problem);
    setWaiting(null);
    if (problem) {
      field.current?.focus();
      return;
    }
    const outcome = act({ type: "request", address, label });
    if (outcome.kind === "already-waiting") {
      setWaiting(outcome.request);
      requestAnimationFrame(() => notice.current?.focus());
    } else if (outcome.kind === "sent") onSent(outcome.address);
  };

  return (
    <form className="gd-form" noValidate onSubmit={submit}>
      <TextField
        ref={field}
        id="gd-link-address"
        label="Your child’s email address"
        hint="The address they use to sign in to PapaCambridge."
        type="email"
        inputMode="email"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        value={address}
        error={error}
        onChange={(event) => {
          setAddress(event.target.value);
          if (waiting && normalizeAddress(event.target.value) !== waiting.address) setWaiting(null);
        }}
      />
      <LabelChoice name="gd-link-label-email" value={label} onChange={setLabel} />
      {waiting ? (
        <div className="gd-alert" role="status" tabIndex={-1} ref={notice}>
          <p>
            <b>You’ve already sent a request to {waiting.address}.</b> It was sent on {formatDay(waiting.sent)} and is waiting for a response.
          </p>
          <Link href={children.href}>See your requests</Link>
        </div>
      ) : null}
      <div className="gd-form__acts">
        <button type="submit" className="btn btn--primary">
          Send request
        </button>
        <button type="button" className="btn btn--outline" onClick={onBack}>
          Back
        </button>
      </div>
    </form>
  );
}

type CodeAnswer = { readonly kind: "failed" } | { readonly kind: "wait" } | { readonly kind: "already"; readonly link: ChildLink } | null;

/** Step 2b: a one-time code the student made in their own account. Wrong, expired and used codes answer alike. */
function CodeStep({ onLinked, onBack }: { onLinked: (link: ChildLink) => void; onBack: () => void }) {
  const { act, view } = useParentUi();
  const [code, setCode] = useState("");
  const [label, setLabel] = useState<RelationshipLabel>("Parent");
  const [error, setError] = useState<string | null>(null);
  const [answer, setAnswer] = useState<CodeAnswer>(view.failedCodes >= PROTOTYPE_LIMITS.codeTries ? { kind: "wait" } : null);
  const field = useRef<HTMLInputElement>(null);
  const notice = useRef<HTMLDivElement>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const problem = linkCodeProblem(code);
    setError(problem);
    if (problem) {
      setAnswer(null);
      field.current?.focus();
      return;
    }
    const outcome = act({ type: "code", code, label });
    if (outcome.kind === "linked") {
      onLinked(outcome.link);
      return;
    }
    setAnswer(outcome.kind === "already-linked" ? { kind: "already", link: outcome.link } : outcome.kind === "wait" ? { kind: "wait" } : { kind: "failed" });
    requestAnimationFrame(() => notice.current?.focus());
  };

  return (
    <form className="gd-form" noValidate onSubmit={submit}>
      <TextField
        ref={field}
        id="gd-link-code"
        label="Link code"
        hint={`${CODE_LENGTH} letters and numbers, for example ABCD-2345.`}
        className="gd-code"
        autoComplete="off"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        maxLength={CODE_LENGTH + 1}
        value={code}
        error={error}
        disabled={answer?.kind === "wait"}
        onChange={(event) => setCode(event.target.value.toUpperCase())}
      />
      <LabelChoice name="gd-link-label-code" value={label} onChange={setLabel} />
      {answer?.kind === "failed" ? (
        <div className="gd-alert gd-alert--danger" role="alert" tabIndex={-1} ref={notice}>
          <p>
            <b>That code didn’t work.</b> A code works once, for a limited time. Check it with your child, or ask them to make a new one in their account.
          </p>
        </div>
      ) : answer?.kind === "wait" ? (
        <div className="gd-alert gd-alert--danger" role="alert" tabIndex={-1} ref={notice}>
          <p>
            <b>Too many tries.</b> Wait {PROTOTYPE_LIMITS.waitMinutes} minutes, then try again. In this prototype, reload the page to start over.
          </p>
        </div>
      ) : answer?.kind === "already" ? (
        <div className="gd-alert" role="status" tabIndex={-1} ref={notice}>
          <p>
            <b>You’re already linked to {answer.link.name}.</b> Nothing has changed.
          </p>
          <Link href={childHref(answer.link.id)}>Open {answer.link.name}’s overview</Link>
        </div>
      ) : null}
      <div className="gd-form__acts">
        <button type="submit" className="btn btn--primary" disabled={answer?.kind === "wait"}>
          Link
        </button>
        <button type="button" className="btn btn--outline" onClick={onBack}>
          Back
        </button>
      </div>
    </form>
  );
}

/**
 * S4, Link a child (1D.3A): how it works, then a request to the student's email or a code the student
 * made, then the answer. Both people take part in every link (G11, G12): the guardian's request waits
 * for the student to accept in their own account; a code means the student acted first. Knowing an
 * email address shows nothing. Sample service only: nothing is sent, saved or verified.
 */
export function LinkChild() {
  const { view } = useParentUi();
  const [step, setStep] = useState<Step>({ name: "choose" });
  const first = useRef(true);
  const children = getAccountDestination("children");
  const title = step.name === "linked" ? `You’re linked to ${step.link.name}` : STEP_TITLES[step.name];
  usePortalTitle(step.name === "choose" ? portalTitle("Link a child") : portalTitle(STEP_TITLES[step.name], "Link a child"));

  // Each step is a new page of the flow: its title takes focus, as after a route change.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-page-title]")?.focus());
  }, [step]);

  const back = () => setStep({ name: "choose" });

  if (step.name === "email" || step.name === "code") {
    return (
      <div className="gd-linkpage">
        <PageHead
          eyebrow={stepEyebrow(2)}
          title={title}
          lede={
            step.name === "email"
              ? "We’ll never tell you whether a student uses the address. Your child sees the request in their own account and decides."
              : "Your child makes a one-time code in their own PapaCambridge account and gives it to you. Entering it completes the link."
          }
        />
        {step.name === "email" ? <EmailStep onSent={(address) => setStep({ name: "sent", address })} onBack={back} /> : <CodeStep onLinked={(link) => setStep({ name: "linked", link })} onBack={back} />}
        <p className="gd-note">{LIMITS_NOTE}</p>
      </div>
    );
  }

  if (step.name === "sent") {
    return (
      <div className="gd-linkpage">
        <PageHead
          eyebrow={stepEyebrow(3)}
          title={title}
          lede={`If a PapaCambridge student uses ${step.address}, they’ll see your request in their account. Nothing is shared with you until they accept.`}
        >
          <p className="gd-head__cta">
            <Link className="btn btn--primary" href={children.href}>
              Back to Children
            </Link>
            <button type="button" className="btn btn--outline" onClick={back}>
              Link another child
            </button>
          </p>
        </PageHead>
        <p className="gd-note">No email is sent in this prototype. The request shows under Children while it waits.</p>
      </div>
    );
  }

  if (step.name === "linked") {
    const { link } = step;
    return (
      <div className="gd-linkpage">
        <PageHead eyebrow={stepEyebrow(3)} title={title} lede={`You can now see a summary of ${link.name}’s practice. ${link.name} chooses what you see and can change it or end the link at any time.`}>
          <p className="gd-head__cta">
            <Link className="btn btn--primary" href={childHref(link.id)}>
              Open {link.name}’s overview
            </Link>
            <Link className="btn btn--outline" href={children.href}>
              Back to Children
            </Link>
          </p>
        </PageHead>
      </div>
    );
  }

  return (
    <div className="gd-linkpage">
      <PageHead
        eyebrow={
          <Link className="gd-head__back" href={children.href}>
            Children
          </Link>
        }
        title={title}
        lede="Your child takes part in every link: they accept your request, or they give you a code from their own account. Nothing is shared until they do."
      />
      <section className="gd-sec" aria-labelledby="gd-how-link-title">
        <h2 id="gd-how-link-title" className="gd-sec__title">
          How would you like to link?
        </h2>
        <ul className="gd-choices">
          <li>
            <button type="button" className="gd-choice" onClick={() => setStep({ name: "email" })}>
              <Mail className="gd-choice__icon" width={20} height={20} strokeWidth={1.9} aria-hidden="true" />
              <span className="gd-choice__text">
                <b>Send a request to their email</b>
                <span>Your child accepts it in their PapaCambridge account.</span>
              </span>
              <ChevronRight className="gd-choice__go" width={20} height={20} strokeWidth={2} aria-hidden="true" />
            </button>
          </li>
          <li>
            <button type="button" className="gd-choice" onClick={() => setStep({ name: "code" })}>
              <KeyRound className="gd-choice__icon" width={20} height={20} strokeWidth={1.9} aria-hidden="true" />
              <span className="gd-choice__text">
                <b>Enter a code from your child</b>
                <span>Your child makes a one-time code in their account and gives it to you.</span>
              </span>
              <ChevronRight className="gd-choice__go" width={20} height={20} strokeWidth={2} aria-hidden="true" />
            </button>
          </li>
        </ul>
      </section>
      <details className="gd-more">
        <summary>What you’ll see</summary>
        <WhatYouSee headingLevel={3} />
      </details>
      {view.note ? <p className="gd-note">{view.note}</p> : null}
    </div>
  );
}
