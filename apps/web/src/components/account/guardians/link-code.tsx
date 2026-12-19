"use client";

import { PageHead, SampleFootnote } from "@/components/learner/parts";
import { formatDay } from "@/lib/calendar-date";
import { PROTOTYPE_LIMITS, SHARE_CATEGORY_ORDER, type ShareCategory } from "@/lib/guardian-links/contract";
import { activeCode, currentCodeState, formatLinkCode, latestCode } from "@/lib/guardian-links/lifecycle";
import { routes } from "@/lib/routes";
import { Copy, Check } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AccountMessage, AccountNote } from "../rows";
import { STUDENT_CATEGORIES, stampText } from "./copy";
import { DefaultTag, ReviewerSim, ShareChoices, SharingLists } from "./parts";
import { newLinkCode, useGuardianLinks } from "./use-guardian-links";

/*
 * Link with a code (Phase 1B.12B, T8, SG13, PD1–PD2): the student chooses what the person will see,
 * then makes a one-time code and gives it to them. Whoever enters it, signed in to their own parent
 * or guardian account, is linked with those categories: the code is the student's consent, made
 * before anyone enters it. One code works at a time; a new one stops the old. The code works once,
 * for 24 hours (a labelled prototype default, G14). The student isn't told about wrong tries (SG20).
 */
export function LinkCodePage() {
  const links = useGuardianLinks();
  const { book, now } = links;
  const [sharing, setSharing] = useState<readonly ShareCategory[]>(SHARE_CATEGORY_ORDER);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const codeRef = useRef<HTMLParagraphElement>(null);
  const copyTimer = useRef<number | null>(null);
  useEffect(() => () => {
    if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
  }, []);

  if (links.status === "loading") {
    return (
      <div className="lpage" aria-busy="true">
        <PageHead title="Link with a code" />
        <div className="gl-skel">
          <p className="sr-only" role="status">
            Loading your code
          </p>
          <div className="lskel lskel--block" />
        </div>
      </div>
    );
  }

  const code = activeCode(book, now);
  const last = latestCode(book);
  const lastState = last ? currentCodeState(last, now) : null;

  const make = (shared: readonly ShareCategory[], replacing: boolean) => {
    setError(null);
    setStatus(null);
    const result = links.act({ type: "make-code", code: newLinkCode(), made: now, sharing: shared });
    if (!result.ok) {
      setError(result.failed ? "We couldn’t make a code. Nothing was made. Try again." : "We couldn’t make a code. Try again.");
      return;
    }
    setStatus(replacing ? "New code made. The old one no longer works." : "Code made. Give it to your parent or guardian.");
    window.setTimeout(() => codeRef.current?.focus(), 0);
  };

  const cancel = () => {
    setError(null);
    setStatus(null);
    const result = links.act({ type: "cancel-code" });
    if (!result.ok) {
      setError(result.failed ? "We couldn’t cancel the code. It still works. Try again." : "This code can’t be cancelled any more.");
      return;
    }
    setStatus("Code cancelled. It no longer works.");
    window.setTimeout(() => document.querySelector<HTMLElement>(".acc__main .lhead__title")?.focus(), 0);
  };

  const copy = async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(formatLinkCode(code.code));
      setCopied(true);
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Your browser didn’t let us copy it. Select the code and copy it yourself.");
    }
  };

  return (
    <div className="lpage gl-page">
      <PageHead title="Link with a code" lede="Make a one-time code and give it to your parent or guardian. They enter it in their own account." />
      {status ? (
        <AccountMessage tone="ok" onClose={() => setStatus(null)}>
          {status}
        </AccountMessage>
      ) : null}
      {error ? <AccountMessage tone="danger">{error}</AccountMessage> : null}

      {code ? (
        <section className="gl-code" aria-labelledby="gl-code-title">
          <h2 className="acc-group__title" id="gl-code-title">
            Your code
          </h2>
          {/* Focus moves here once a code is made (the button that made it is gone); plain text, so it can be selected and copied. */}
          <p className="gl-code__value" ref={codeRef} tabIndex={-1}>
            {formatLinkCode(code.code)}
          </p>
          <p className="gl-row__meta">
            Works once, until {stampText(code.until)} <DefaultTag />
          </p>
          <p className="gl-code__sees">
            Whoever uses it sees:{" "}
            {code.sharing.length
              ? STUDENT_CATEGORIES.filter((category) => code.sharing.includes(category.id))
                  .map((category) => category.label)
                  .join(", ")
              : "only what’s always shared"}
            .
          </p>
          <div className="gl-actions">
            <button type="button" className="btn btn--primary btn--md" onClick={copy}>
              {copied ? <Check width={18} height={18} strokeWidth={2} aria-hidden="true" /> : <Copy width={18} height={18} strokeWidth={2} aria-hidden="true" />}
              {copied ? "Copied" : "Copy code"}
            </button>
            <button type="button" className="btn btn--neutral btn--md" onClick={() => make(code.sharing, true)}>
              Make a new code
            </button>
            <button type="button" className="btn btn--neutral btn--md acc-danger" onClick={cancel}>
              Cancel code
            </button>
          </div>
          <AccountNote>
            Only give it to a parent or guardian you know. Anyone who enters it while it works is linked with you. Making a new code stops this one.
          </AccountNote>
        </section>
      ) : (
        <>
          {last && lastState === "used" && last.usedBy ? (
            <AccountMessage tone="ok">
              {last.usedBy.name} linked with your last code{last.closed ? ` on ${formatDay(last.closed)}` : ""}.{" "}
              <Link className="gl-inline" href={routes.learnGuardian(last.usedBy.linkId)}>
                Open their page
              </Link>
            </AccountMessage>
          ) : last && lastState === "expired" ? (
            <AccountMessage tone="info">Your last code has expired, so it no longer works. Make a new one below.</AccountMessage>
          ) : null}
          <section className="gl-how" aria-labelledby="gl-how-title">
            <h2 className="acc-group__title" id="gl-how-title">
              How it works
            </h2>
            <ul className="acc-dlg__list">
              <li>Whoever enters your code, signed in as a parent or guardian, is linked with you.</li>
              <li>
                It works once, for {PROTOTYPE_LIMITS.codeHours} hours <DefaultTag />. You can cancel it before then.
              </li>
              <li>Only give it to someone you know.</li>
            </ul>
          </section>
          <form
            className="gl-form"
            onSubmit={(event) => {
              event.preventDefault();
              make(sharing, false);
            }}
          >
            <ShareChoices legend="What they’ll see" value={sharing} onChange={setSharing} idPrefix="gl-code" />
            <SharingLists headingLevel={2} />
            <div className="gl-actions">
              <button type="submit" className="btn btn--primary btn--md">
                Make a code
              </button>
            </div>
          </form>
        </>
      )}
      <AccountNote>Prototype: the code is made in this browser and isn&rsquo;t sent anywhere. No real account can use it.</AccountNote>
      <SampleFootnote />
      <ReviewerSim links={links} focus="code" />
    </div>
  );
}
