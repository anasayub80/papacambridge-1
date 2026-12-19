"use client";

import { PageHead, SampleFootnote } from "@/components/learner/parts";
import { formatDay } from "@/lib/calendar-date";
import type { LinkCode, Relationship } from "@/lib/guardian-links/contract";
import { activeCode, closedOn, currentCodeState, formatLinkCode, studentGroup, studentSees, type StudentState } from "@/lib/guardian-links/lifecycle";
import { routes } from "@/lib/routes";
import { ConfirmDialog } from "@papacambridge/ui/confirm-dialog";
import { ChevronRight, KeyRound, Mail } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AccountMessage, AccountNote, SettingsGroup } from "../rows";
import { asYour, sharedSummary, stampText, STUDENT_CATEGORIES } from "./copy";
import { DefaultTag, focusTitle, GroupState, ReviewerSim, SampleTag, SharingLists, useTitleFocus } from "./parts";
import { useFlash, useGuardianLinks } from "./use-guardian-links";

/*
 * Parents and guardians (Phase 1B.12B, approved 1B.12A §3–§5: T1–T4, T9, T13, T15, T16), in the
 * student's Account settings. Four groups: requests waiting for you, your parents and guardians,
 * links you started (your code and your checkout invitations) and ended or not accepted. Each loads
 * and fails on its own. Synthetic and kept in this tab; nothing is sent and nothing is authorization.
 */

const ENDED_TEXT: Partial<Record<StudentState, string>> = {
  declined: "Request declined",
  expired: "Request expired",
  "not-accepted": "Invitation not accepted",
  cancelled: "Invitation cancelled",
  ended: "Link ended",
};

const byDay = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Who a row names: the guardian's name once known, otherwise the address the invitation went to. */
const who = (rel: Relationship) => rel.guardian.name ?? rel.guardian.address;

export function GuardiansPage() {
  const links = useGuardianLinks();
  const { book, today, now, sample } = links;
  const [flash, clearFlash] = useFlash(links.owner);
  const [message, setMessage] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<Relationship | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);
  useTitleFocus(!!flash);

  const rows = book.relationships.map((rel) => ({ rel, state: studentSees(rel, today) }));
  const waiting = rows.filter((row) => row.state === "waiting").sort((a, b) => byDay(a.rel.sent, b.rel.sent));
  const linked = rows.filter((row) => row.state === "linked");
  const open = rows.filter((row) => row.state === "open").sort((a, b) => byDay(a.rel.sent, b.rel.sent));
  const ended = rows
    .filter((row) => studentGroup(row.state) === "ended")
    .map((row) => ({ ...row, day: closedOn(row.rel, today) ?? row.rel.sent }));
  const code = activeCode(book, now);
  const lapsedCodes = book.codes.filter((item) => currentCodeState(item, now) === "expired").map((item) => ({ code: item, day: item.closed ?? item.until.slice(0, 10) }));
  const history = [...ended.map((row) => ({ key: row.rel.id, day: row.day, row, code: null as LinkCode | null })), ...lapsedCodes.map((item) => ({ key: item.code.code, day: item.day, row: null, code: item.code }))].sort(
    (a, b) => byDay(b.day, a.day),
  );
  const isSample = (rel: Relationship) => !!sample?.isSample(rel);
  const anySample = rows.some((row) => isSample(row.rel));

  const confirmCancel = () => {
    if (!cancelling) return;
    const result = links.act({ type: "cancel-invitation", id: cancelling.id });
    if (!result.ok) {
      setCancelError(result.failed ? "We couldn’t cancel the invitation. Nothing changed. Try again." : "This invitation can’t be cancelled any more.");
      return;
    }
    setCancelling(null);
    setMessage(`The invitation to ${cancelling.guardian.address} was cancelled. It won’t work if they open it.`);
    focusTitle();
  };

  return (
    <div className="lpage gl-page">
      <PageHead
        title="Parents and guardians"
        lede="Who can follow how your studies are going, and what each of them sees."
        actions={
          linked.length ? (
            <Link className="btn btn--outline btn--md" href={routes.learnGuardianLink()}>
              <KeyRound width={18} height={18} strokeWidth={2} aria-hidden="true" />
              Link with a code
            </Link>
          ) : null
        }
      />
      {flash ? (
        <AccountMessage tone="ok" onClose={clearFlash}>
          {flash}
        </AccountMessage>
      ) : null}
      {message ? (
        <AccountMessage tone="ok" onClose={() => setMessage(null)}>
          {message}
        </AccountMessage>
      ) : null}

      <GroupState id="gl-waiting" title="Waiting for you" links={links}>
        {waiting.length ? (
          <SettingsGroup id="gl-waiting" title="Waiting for you" lede="Only accept a request from someone you know.">
            <ul className="gl-rows">
              {waiting.map(({ rel }) => (
                <li key={rel.id} className="gl-row">
                  <div className="gl-row__main">
                    <p className="gl-row__title">
                      {who(rel)} <span className="gl-row__as">{asYour(rel.label)}</span>
                      {isSample(rel) ? <SampleTag /> : null}
                    </p>
                    <p className="gl-row__meta">
                      {rel.guardian.address} · Sent {formatDay(rel.sent)}
                      {rel.openUntil ? <> · Open until {formatDay(rel.openUntil)}</> : null} <DefaultTag />
                    </p>
                  </div>
                  <div className="gl-row__end">
                    <Link className="btn btn--primary btn--sm" href={routes.learnGuardianRequest(rel.id)} aria-label={`Review ${who(rel)}’s request`}>
                      Review
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          </SettingsGroup>
        ) : null}
      </GroupState>

      <GroupState id="gl-linked" title="Your parents and guardians" links={links} rows={2}>
        {linked.length ? (
          <SettingsGroup
            id="gl-linked"
            title="Your parents and guardians"
            lede={linked.length > 1 ? "Each one only sees what you choose for them, and none of them sees the others." : "They only see what you choose for them."}
          >
            <ul className="gl-rows">
              {linked.map(({ rel }) => (
                <li key={rel.id}>
                  <Link className="gl-row gl-row--go" href={routes.learnGuardian(rel.id)}>
                    <span className="gl-row__main">
                      <span className="gl-row__title">
                        {who(rel)} <span className="tag">{rel.label}</span>
                        {isSample(rel) ? <SampleTag /> : null}
                      </span>
                      <span className="gl-row__meta">
                        {rel.guardian.address} · Since {formatDay(rel.sent)} · {sharedSummary(rel.sharing)}
                      </span>
                    </span>
                    <ChevronRight className="gl-row__chev" width={18} height={18} strokeWidth={2} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </SettingsGroup>
        ) : (
          <NoOneLinked />
        )}
      </GroupState>

      <GroupState id="gl-started" title="Links you started" links={links}>
        {code || open.length ? (
          <SettingsGroup id="gl-started" title="Links you started" lede="Your one-time code, and invitations your Student Plan checkout sent.">
            <ul className="gl-rows">
              {code ? (
                <li className="gl-row">
                  <div className="gl-row__main">
                    <p className="gl-row__title">
                      Your one-time code <span className="gl-row__code">{formatLinkCode(code.code)}</span>
                    </p>
                    <p className="gl-row__meta">
                      Works once, until {stampText(code.until)} <DefaultTag />
                    </p>
                  </div>
                  <div className="gl-row__end">
                    <Link className="btn btn--neutral btn--sm" href={routes.learnGuardianLink()}>
                      View code
                    </Link>
                  </div>
                </li>
              ) : null}
              {open.map(({ rel }) => (
                <li key={rel.id} className="gl-row">
                  <div className="gl-row__main">
                    <p className="gl-row__title">
                      {rel.guardian.address} <span className="tag">Open</span>
                      {isSample(rel) ? <SampleTag /> : null}
                    </p>
                    <p className="gl-row__meta">
                      Invited with your Student Plan order {rel.orderRef} · Sent {formatDay(rel.sent)}
                      {rel.openUntil ? <> · Open until {formatDay(rel.openUntil)}</> : null} <DefaultTag />
                    </p>
                  </div>
                  <div className="gl-row__end">
                    <button
                      type="button"
                      className="btn btn--neutral btn--sm acc-danger"
                      aria-haspopup="dialog"
                      aria-label={`Cancel invitation to ${rel.guardian.address}`}
                      onClick={() => {
                        setCancelError(null);
                        setCancelling(rel);
                      }}
                    >
                      Cancel invitation
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </SettingsGroup>
        ) : null}
      </GroupState>

      <GroupState id="gl-ended" title="Ended and not accepted" links={links}>
        {history.length ? (
          <SettingsGroup id="gl-ended" title="Ended and not accepted" lede="Shown with the day only. Nothing here can see your information.">
            <ul className="gl-rows gl-rows--quiet">
              {history.map((item) =>
                item.row ? (
                  <li key={item.key} className="gl-row">
                    <div className="gl-row__main">
                      <p className="gl-row__title">
                        {who(item.row.rel)}
                        {isSample(item.row.rel) ? <SampleTag /> : null}
                      </p>
                      <p className="gl-row__meta">
                        {ENDED_TEXT[item.row.state]} · {formatDay(item.day)}
                      </p>
                    </div>
                  </li>
                ) : (
                  <li key={item.key} className="gl-row">
                    <div className="gl-row__main">
                      <p className="gl-row__title">
                        Your code <span className="gl-row__code">{formatLinkCode(item.code!.code)}</span>
                      </p>
                      <p className="gl-row__meta">Code expired · {formatDay(item.day)}</p>
                    </div>
                  </li>
                ),
              )}
            </ul>
          </SettingsGroup>
        ) : null}
      </GroupState>

      <AccountNote>
        Prototype: nothing here is sent and no real account is linked. Requests, codes and links are kept in this browser tab for this demo account.
      </AccountNote>
      {anySample && sample ? <SampleFootnote>{sample.note}</SampleFootnote> : <SampleFootnote />}

      <ConfirmDialog
        open={!!cancelling}
        onOpenChange={(next) => {
          if (!next) setCancelling(null);
        }}
        title={cancelling ? `Cancel the invitation to ${cancelling.guardian.address}?` : "Cancel the invitation?"}
        description={
          <>
            {cancelling?.guardian.address} won&rsquo;t be able to use it. Nothing about you was shared. Your Student Plan isn&rsquo;t affected.
          </>
        }
        confirmLabel="Cancel invitation"
        cancelLabel="Keep it"
        tone="danger"
        error={cancelError}
        onConfirm={confirmCancel}
      />
      <ReviewerSim links={links} />
    </div>
  );
}

/** No one linked yet (T1): what linking is, the two ways a link starts, what they could and never see. */
function NoOneLinked() {
  return (
    <SettingsGroup id="gl-linked" title="Your parents and guardians" lede="No one is linked to your account.">
      <div className="gl-empty">
        <p className="gl-empty__text">
          Linking lets a parent or guardian follow how your studies are going, from their own account. You both take part: nothing is shared until you agree.
        </p>
        <h3 className="gl-lists__title">How a link starts</h3>
        <ul className="gl-ways">
          <li>
            <Mail width={20} height={20} strokeWidth={1.8} aria-hidden="true" />
            <span>
              <b>They send a request to your email address.</b> You review it here, and accept or decline.
            </span>
          </li>
          <li>
            <KeyRound width={20} height={20} strokeWidth={1.8} aria-hidden="true" />
            <span>
              <b>You make a one-time code and give it to them.</b> They enter it in their own account.
            </span>
          </li>
        </ul>
        <h3 className="gl-lists__title">What they could see</h3>
        <p className="gl-empty__text">You choose, separately for each person: {STUDENT_CATEGORIES.map((category) => category.label).join(", ")}.</p>
        <SharingLists headingLevel={3} />
        <p>
          <Link className="btn btn--primary btn--md" href={routes.learnGuardianLink()}>
            <KeyRound width={18} height={18} strokeWidth={2} aria-hidden="true" />
            Link with a code
          </Link>
        </p>
      </div>
    </SettingsGroup>
  );
}
