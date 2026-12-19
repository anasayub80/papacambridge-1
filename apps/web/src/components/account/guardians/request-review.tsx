"use client";

import { PageHead, SampleFootnote } from "@/components/learner/parts";
import { formatDay } from "@/lib/calendar-date";
import { SHARE_CATEGORY_ORDER, type ShareCategory } from "@/lib/guardian-links/contract";
import { closedOn, studentSees } from "@/lib/guardian-links/lifecycle";
import { routes } from "@/lib/routes";
import { ConfirmDialog } from "@papacambridge/ui/confirm-dialog";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AccountMessage, AccountNote } from "../rows";
import { asYour } from "./copy";
import { DefaultTag, NotAvailable, ReviewerSim, SampleTag, ShareChoices, SharingLists, useTitleFocus } from "./parts";
import { setFlash, useGuardianLinks } from "./use-guardian-links";

/*
 * Review one request (Phase 1B.12B, T5–T7, SG4, SG12): who is asking (name, label, the address they
 * sign in with), a warning to accept only someone you know, the five categories ticked to start (the
 * approved default, G21) which the student may narrow before accepting, what is always and never
 * shared, then Accept or Decline (confirmed). Accepting links only this student and this guardian.
 * An unknown, withdrawn or another account's request id shows the one "not available" (T14).
 */
export function RequestReview({ requestId }: { requestId: string }) {
  const links = useGuardianLinks();
  const router = useRouter();
  const [sharing, setSharing] = useState<readonly ShareCategory[]>(SHARE_CATEGORY_ORDER);
  const [error, setError] = useState<string | null>(null);
  const [declining, setDeclining] = useState(false);
  const [declineError, setDeclineError] = useState<string | null>(null);
  const rel = links.book.relationships.find((item) => item.id === requestId && item.kind === "request") ?? null;
  const state = rel ? studentSees(rel, links.today) : null;
  useTitleFocus(links.status === "ready" && !!rel);

  if (links.status === "loading") {
    return (
      <div className="lpage" aria-busy="true">
        <PageHead title="Review a request" />
        <div className="gl-skel">
          <p className="sr-only" role="status">
            Loading the request
          </p>
          <div className="lskel lskel--row" />
          <div className="lskel lskel--block" />
        </div>
      </div>
    );
  }
  if (!rel || !state || state === "withdrawn") return <NotAvailable />;

  const name = rel.guardian.name ?? rel.guardian.address;
  const sample = links.sample?.isSample(rel) ?? false;

  const accept = () => {
    setError(null);
    const result = links.act({ type: "accept", id: rel.id, sharing });
    if (!result.ok) {
      setError(result.failed ? "We couldn’t accept the request. Nothing changed. Try again." : "This request can’t be accepted any more.");
      return;
    }
    const linkId = result.outcome.kind === "linked" || result.outcome.kind === "already-linked" ? result.outcome.linkId : null;
    setFlash(links.owner, `You’re linked with ${name}. They see what’s listed as shared below.`);
    router.push(linkId ? routes.learnGuardian(linkId) : routes.learnGuardians());
  };

  const decline = () => {
    const result = links.act({ type: "decline", id: rel.id });
    if (!result.ok) {
      setDeclineError(result.failed ? "We couldn’t decline the request. Nothing changed. Try again." : "This request can’t be declined any more.");
      return;
    }
    setDeclining(false);
    setFlash(links.owner, `You declined ${name}’s request. They’ll see it wasn’t accepted.`);
    router.push(routes.learnGuardians());
  };

  const who = (
    <div className="gl-who">
      <p className="gl-who__name">
        {name} <span className="gl-row__as">{asYour(rel.label)}</span>
        {sample ? <SampleTag /> : null}
      </p>
      <p className="gl-row__meta">Signs in with {rel.guardian.address}</p>
      <p className="gl-row__meta">
        Sent {formatDay(rel.sent)}
        {rel.openUntil ? <> · Open until {formatDay(rel.openUntil)}</> : null} <DefaultTag />
      </p>
    </div>
  );

  if (state !== "waiting") {
    const day = closedOn(rel, links.today);
    return (
      <div className="lpage gl-page">
        <PageHead title={state === "expired" ? "This request has expired" : "You’ve answered this request"} />
        {who}
        {state === "answered" && rel.linkId ? (
          <AccountMessage tone="info">
            You accepted this request{day ? ` on ${formatDay(day)}` : ""}.{" "}
            <Link className="gl-inline" href={routes.learnGuardian(rel.linkId)}>
              Open {name}&rsquo;s page
            </Link>
          </AccountMessage>
        ) : state === "declined" ? (
          <AccountMessage tone="info">You declined this request{day ? ` on ${formatDay(day)}` : ""}. They can send a new one later.</AccountMessage>
        ) : (
          <AccountMessage tone="info">
            It stopped waiting{day ? ` on ${formatDay(day)}` : ""}, so nothing was shared. They can send a new one, or you can{" "}
            <Link className="gl-inline" href={routes.learnGuardianLink()}>
              make a one-time code
            </Link>
            .
          </AccountMessage>
        )}
        <p>
          <Link className="btn btn--neutral btn--md" href={routes.learnGuardians()}>
            Back to Parents and guardians
          </Link>
        </p>
        <ReviewerSim links={links} />
      </div>
    );
  }

  return (
    <div className="lpage gl-page">
      <PageHead title="Review a request" lede={`${name} would like to link with you ${asYour(rel.label)}.`} />
      {who}
      <AccountMessage tone="warn">
        <b>Only accept if you know them.</b> Accepting lets {name} see what you tick below, from their own account, until you or they end the link.
        Knowing your email address doesn&rsquo;t show them anything.
      </AccountMessage>
      <form
        className="gl-form"
        onSubmit={(event) => {
          event.preventDefault();
          accept();
        }}
      >
        <ShareChoices legend={`What ${name} can see`} value={sharing} onChange={setSharing} idPrefix="gl-rq" />
        <SharingLists headingLevel={2} />
        {error ? <AccountMessage tone="danger">{error}</AccountMessage> : null}
        <div className="gl-actions">
          <button type="submit" className="btn btn--primary btn--md">
            Accept and link
          </button>
          <button
            type="button"
            className="btn btn--neutral btn--md"
            aria-haspopup="dialog"
            onClick={() => {
              setDeclineError(null);
              setDeclining(true);
            }}
          >
            Decline
          </button>
        </div>
      </form>
      <AccountNote>Prototype: accepting links nothing real and sends nothing. {sample ? "This request is sample data." : ""}</AccountNote>
      {sample && links.sample ? <SampleFootnote>{links.sample.note}</SampleFootnote> : null}
      <ConfirmDialog
        open={declining}
        onOpenChange={setDeclining}
        title={`Decline ${name}’s request?`}
        description="They’ll see that the request wasn’t accepted, not that you declined it. They can send a new one later."
        confirmLabel="Decline request"
        cancelLabel="Keep it"
        error={declineError}
        onConfirm={decline}
      />
      <ReviewerSim links={links} />
    </div>
  );
}
