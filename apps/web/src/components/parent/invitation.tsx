"use client";

import { formatDay } from "@/lib/calendar-date";
import { ConfirmDialog } from "@papacambridge/ui/confirm-dialog";
import { EyeOff, Mail } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { ChildLink, RelationshipLabel, SampleInvitation } from "@/data/parent/model";
import { invitationOpenUntil, nameProblem } from "./accounts";
import { CodeStep } from "./code-step";
import { LabelChoice } from "./link-child";
import { childHref, invitationHref, portalTitle, PORTAL_NAME, SIGN_IN_HREF } from "./nav-config";
import { useParentUi } from "./parent-context";
import { PageHead, SampleTag, usePortalTitle } from "./parts";
import { NameField } from "./sign-in";
import { NEVER_SHARED, SHARE_CATEGORIES } from "./sharing";

/*
 * The invitation a student's Student Plan purchase makes (Phase 1D.3B, owner decision G25), from the
 * guardian's side, against the sample service: the email (a preview), then the invitation page:
 * confirm the address with a one-time code, then accept with a label and a consent statement. The
 * address alone shows nothing about the student; their name appears only after the code, their
 * information only after accepting. An address that already has a guardian account reuses it.
 */

const SUBJECT = "You’re invited to the PapaCambridge Parent / Guardian portal";

function useStepFocus(step: unknown) {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-page-title]")?.focus());
  }, [step]);
}

function Pending() {
  return (
    <div className="gd-linkpage" aria-busy="true">
      <span className="gd-skel__line pc-shimmer" style={{ width: 120, height: 14 }} />
      <span className="gd-skel__line pc-shimmer" style={{ width: 260, height: 32, marginTop: 10 }} />
      <span className="gd-skel__line pc-shimmer" style={{ width: "80%", height: 14, marginTop: 16 }} />
    </div>
  );
}

type ClosedStatus = "unknown" | "expired" | "used" | "declined";

function closedCopy(status: ClosedStatus, invitation: SampleInvitation | null): { title: string; lede: string } {
  return {
    unknown: {
      title: "This invitation link doesn’t work",
      lede: "Check that you opened the whole link from the email. If it still doesn’t work, ask your child to invite you again, or sign in and link with a code from them.",
    },
    expired: {
      title: "This invitation has expired",
      lede: invitation
        ? `It was open until ${formatDay(invitationOpenUntil(invitation.sent))}. Ask your child to invite you again, or sign in and link with a code from them.`
        : "Ask your child to invite you again, or sign in and link with a code from them.",
    },
    used: { title: "This invitation has already been used", lede: "Each invitation works once. If it was you, sign in to see your children." },
    declined: { title: "You declined this invitation", lede: "Nothing was shared and no link was made. If that was a mistake, ask your child to invite you again." },
  }[status];
}

/**
 * Closed invitations: each says what to do next, and none says whose it was. The page sets the tab
 * title (one owner per page: two title hooks would keep overwriting each other).
 */
function Closed({ status, invitation }: { status: ClosedStatus; invitation: SampleInvitation | null }) {
  const copy = closedCopy(status, invitation);
  return (
    <div className="gd-linkpage">
      <PageHead eyebrow={PORTAL_NAME} title={copy.title} lede={copy.lede}>
        <p className="gd-head__cta">
          <Link className="btn btn--primary" href={SIGN_IN_HREF}>
            Sign in
          </Link>
        </p>
      </PageHead>
    </div>
  );
}

/** What accepting shares, and what it never shares (the approved matrix; the student can narrow it). */
function WhatAccepting({ name }: { name: string }) {
  return (
    <section className="gd-sec" aria-labelledby="gd-accept-see">
      <h2 id="gd-accept-see" className="gd-sec__title">
        What you’ll see
      </h2>
      <p className="gd-sec__lede">{name} chooses what to share with you and can change it at any time. At most:</p>
      <ul className="gd-bullets">
        <li>Who they are: their name, exam board, level and subjects, and their Student Plan</li>
        {SHARE_CATEGORIES.map((item) => (
          <li key={item.id}>{item.label}</li>
        ))}
      </ul>
      <p className="gd-sec__lede">Never:</p>
      <ul className="gd-private">
        {NEVER_SHARED.map((item) => (
          <li key={item}>
            <EyeOff width={16} height={16} strokeWidth={1.9} aria-hidden="true" />
            {item}
          </li>
        ))}
      </ul>
    </section>
  );
}

function AcceptStep({ token, invitation, child, onDone, onDecline }: { token: string; invitation: SampleInvitation; child: ChildLink; onDone: (already: boolean) => void; onDecline: () => void }) {
  const { view, accountFor, acceptInvite } = useParentUi();
  const account = accountFor(invitation.address);
  // Signed in as the invited address and already linked to this child (1D.7 PQA-009): say so before accepting.
  const alreadyHere = view.status === "signed-in" && view.guardian?.address === invitation.address && view.linked.some((item) => item.id === child.id);
  const [label, setLabel] = useState<RelationshipLabel>(invitation.label);
  const [name, setName] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [errors, setErrors] = useState<{ name: string | null; agreed: string | null }>({ name: null, agreed: null });
  const nameRef = useRef<HTMLInputElement>(null);

  const accept = (event: FormEvent) => {
    event.preventDefault();
    const next = { name: account ? null : nameProblem(name), agreed: agreed ? null : `Confirm you’re ${child.name}’s parent or guardian to accept.` };
    setErrors(next);
    if (next.name) return nameRef.current?.focus();
    if (next.agreed) return document.getElementById("gd-agree")?.focus();
    const outcome = acceptInvite(token, label, account ? undefined : name);
    if (outcome !== "unavailable") onDone(outcome === "already-linked");
  };

  return (
    <div className="gd-linkpage">
      <PageHead
        eyebrow={`Invitation · Step 2 of 2`}
        title={`${child.name} invited you`}
        lede={alreadyHere ? "Your address is confirmed." : `Your address is confirmed. Accept to link your account to ${child.name}’s. Either of you can end the link at any time.`}
      />
      <form className="gd-form" noValidate onSubmit={accept}>
        {alreadyHere ? (
          <div className="gd-alert" role="note">
            <p>
              <b>You’re already linked to {child.name}</b> on this account ({invitation.address}). Accepting won’t make a second link or change
              what {child.name} shares with you.
            </p>
          </div>
        ) : account ? (
          <div className="gd-alert" role="note">
            <p>
              <b>You already have an account</b> for {invitation.address}. {child.name} will be added to it, next to any children you’ve linked:
              you won’t get a second account.
            </p>
          </div>
        ) : (
          <>
            <p className="gd-sec__lede">
              There’s no guardian account for {invitation.address} yet, so accepting makes one. You’ll sign in with a code each time: there’s
              no password.
            </p>
            <NameField value={name} onChange={setName} error={errors.name} inputRef={nameRef} />
          </>
        )}
        <LabelChoice value={label} onChange={setLabel} name="gd-invite-label" />
        <WhatAccepting name={child.name} />
        <div className={`gd-agree${errors.agreed ? " gd-agree--error" : ""}`}>
          <div className="gd-agree__row">
            <input
              id="gd-agree"
              type="checkbox"
              checked={agreed}
              onChange={(event) => setAgreed(event.target.checked)}
              aria-describedby={errors.agreed ? "gd-agree-error gd-agree-note" : "gd-agree-note"}
              aria-invalid={errors.agreed ? true : undefined}
            />
            <label htmlFor="gd-agree">I’m {child.name}’s parent or guardian, and I’ll use what they share to support their studies.</label>
          </div>
          {errors.agreed ? (
            <p id="gd-agree-error" className="ff__err">
              {errors.agreed}
            </p>
          ) : null}
          <p id="gd-agree-note" className="gd-note">
            Prototype wording: the consent statement, and who may accept for a student of which age, need legal review.
          </p>
        </div>
        <div className="gd-form__acts">
          <button type="submit" className="btn btn--primary">
            Accept
          </button>
          <button type="button" className="btn btn--outline" onClick={onDecline}>
            Decline
          </button>
        </div>
      </form>
    </div>
  );
}

type Step = "intro" | "code" | "accept" | "done";

/** S3, the invitation page (open while signed out). */
export function InvitationPage({ token }: { token: string }) {
  const { view, invitation, declineInvite, announce } = useParentUi();
  const found = invitation(token);
  const [step, setStep] = useState<Step>("intro");
  const [declining, setDeclining] = useState(false);
  const [linked, setLinked] = useState<{ child: ChildLink; already: boolean } | null>(null);
  useStepFocus(step);
  const closed = step !== "done" && found.status !== "loading" && found.status !== "open" ? closedCopy(found.status, found.invitation) : null;
  const title = closed
    ? closed.title
    : step === "done"
      ? linked?.already
        ? "You’re already linked"
        : "You’re linked"
      : step === "accept"
        ? "Accept the invitation"
        : step === "code"
          ? "Check your email"
          : "Invitation";
  usePortalTitle(portalTitle(title));

  if (step === "done" && linked) {
    const { child: done, already } = linked;
    // An invitation for a child this account is already linked to makes no second link (1D.7 PQA-009): it says
    // so, as linking with a code does, rather than "You're linked". What happens to such invitations is the owner's.
    return (
      <div className="gd-linkpage">
        <PageHead
          eyebrow={PORTAL_NAME}
          title={already ? `You’re already linked to ${done.name}` : `You’re linked to ${done.name}`}
          lede={
            already
              ? `Nothing has changed. You were already linked to ${done.name}, so this invitation didn’t make a second link, and what ${done.name} shares with you stays as it was.`
              : `What ${done.name} shares appears on their overview. They can change it, or end the link, at any time.`
          }
        >
          <p className="gd-head__cta">
            <Link className="btn btn--primary" href={childHref(done.id)}>
              Go to {done.name}’s overview
            </Link>
            <Link className="btn btn--outline" href="/parent/children">
              Children
            </Link>
          </p>
        </PageHead>
      </div>
    );
  }
  if (found.status === "loading") return <Pending />;
  if (found.status !== "open") return <Closed status={found.status} invitation={found.invitation} />;

  const { invitation: invite, child } = found;
  const signedInHere = view.status === "signed-in" && view.guardian?.address === invite.address;
  const signedInElsewhere = view.status === "signed-in" && view.guardian && !signedInHere;
  const decline = (
    <ConfirmDialog
      open={declining}
      onOpenChange={setDeclining}
      title="Decline this invitation?"
      description="Nothing is shared and no link is made. Your child can invite you again later."
      confirmLabel="Decline"
      cancelLabel="Keep it"
      onConfirm={() => {
        declineInvite(token);
        setDeclining(false);
        announce("You declined the invitation.");
      }}
    />
  );

  if (step === "accept") {
    return (
      <>
        <AcceptStep
          token={token}
          invitation={invite}
          child={child}
          onDone={(already) => {
            setLinked({ child, already });
            setStep("done");
          }}
          onDecline={() => setDeclining(true)}
        />
        {decline}
      </>
    );
  }

  if (step === "code") {
    return (
      <div className="gd-linkpage">
        <PageHead eyebrow="Invitation · Step 1 of 2" title="Check your email" lede={`We’ve sent a 6-digit code to ${invite.address}. Enter it to confirm the address is yours.`} />
        <CodeStep address={invite.address} onVerified={() => setStep("accept")} onBack={() => setStep("intro")} />
      </div>
    );
  }

  return (
    <div className="gd-linkpage">
      <PageHead
        eyebrow={PORTAL_NAME}
        title="You’ve been invited"
        tags={<SampleTag />}
        lede={`A PapaCambridge student added ${invite.address} as their parent or guardian when they bought a Student Plan. Confirm the address is yours to see who it is and accept.`}
      />
      {signedInElsewhere ? (
        <div className="gd-alert" role="note">
          <p>
            <b>This invitation is for {invite.address}.</b> You’re signed in as {view.guardian!.address}. Confirming the address signs you in
            to its own account instead.
          </p>
        </div>
      ) : null}
      <ul className="gd-bullets">
        <li>Nothing about the student shows until you accept, and they choose what you see.</li>
        <li>If you weren’t expecting this, decline it: nothing is shared.</li>
        <li>Open until {formatDay(invitationOpenUntil(invite.sent))} (prototype default, not decided yet).</li>
      </ul>
      <div className="gd-form__acts">
        <button type="button" className="btn btn--primary" onClick={() => setStep(signedInHere ? "accept" : "code")}>
          {signedInHere ? "Continue" : "Send me a code"}
        </button>
        <button type="button" className="btn btn--outline" onClick={() => setDeclining(true)}>
          This isn’t for me
        </button>
      </div>
      {decline}
    </div>
  );
}

/**
 * A preview of the invitation email (prototype only: nothing is sent). It names no student and
 * holds no study information: only the invited address, what to do, and when it closes.
 */
export function InvitationEmail({ token }: { token: string }) {
  const { invitation } = useParentUi();
  const found = invitation(token);
  usePortalTitle(portalTitle("Invitation email preview"));
  if (found.status === "loading") return <Pending />;
  const invite = found.invitation;
  return (
    <div className="gd-linkpage">
      <PageHead eyebrow="Prototype · no email is sent" title="Invitation email preview" lede="What the invited address would receive after the student’s payment succeeds. It names no student and shows no study information." />
      {invite ? (
        <article className="gd-mail" aria-label="Email preview">
          <dl className="gd-mail__head">
            <div>
              <dt>From</dt>
              <dd>PapaCambridge</dd>
            </div>
            <div>
              <dt>To</dt>
              <dd>{invite.address}</dd>
            </div>
            <div>
              <dt>Subject</dt>
              <dd>{SUBJECT}</dd>
            </div>
          </dl>
          <div className="gd-mail__body">
            <Mail className="gd-mail__icon" width={28} height={28} strokeWidth={1.7} aria-hidden="true" />
            <p>Hello,</p>
            <p>
              A PapaCambridge student added this address as their parent or guardian when they bought a Student Plan. Accept the invitation
              to see how their study is going, in the way they choose.
            </p>
            <p>
              <Link className="btn btn--primary" href={invitationHref(token)}>
                Open the invitation
              </Link>
            </p>
            <p>
              You’ll confirm this address with a one-time code first. The invitation is open until {formatDay(invitationOpenUntil(invite.sent))}.
              If you weren’t expecting it, you can ignore this email: nothing is shared unless you accept.
            </p>
          </div>
        </article>
      ) : (
        <p className="gd-sec__lede">There’s no invitation at this address in this tab. Invitations are made only after a successful Student Plan payment.</p>
      )}
    </div>
  );
}
