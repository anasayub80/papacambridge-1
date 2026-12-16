"use client";

import { formatDay } from "@/lib/calendar-date";
import { Info, X } from "lucide-react";
import Link from "next/link";
import { LINK_CHILD_HREF, portalTitle, PORTAL_NAME, SIGN_IN_HREF } from "./nav-config";
import { useParentUi } from "./parent-context";
import { PageHead, PracticeNote, SampleTag, usePortalTitle, WhatYouSee } from "./parts";

/** How a link is made (1D.1 §4, G11 and G12): both people act, each in their own account. */
function HowLinkingWorks() {
  return (
    <section className="gd-sec" aria-labelledby="gd-how-title">
      <h2 id="gd-how-title" className="gd-sec__title">
        How linking works
      </h2>
      <ol className="gd-steps">
        <li>
          <div>
            <b>You ask, or your child shares a code.</b> Send a request to the email address your child uses on PapaCambridge, or enter a one-time code they made in their account.
          </div>
        </li>
        <li>
          <div>
            <b>Your child accepts in their own account.</b> Knowing their email address is never enough: nothing is shared until they agree.
          </div>
        </li>
        <li>
          <div>
            <b>You see a summary of their practice.</b> Your child can always see what you see, and either of you can end the link at any time.
          </div>
        </li>
      </ol>
    </section>
  );
}

/** S1: the portal for someone who is not signed in. Guardian sign-in and accounts come in 1D.3. */
export function SignedOutEntry() {
  usePortalTitle(portalTitle("Welcome"));
  return (
    <div className="gd-entry">
      <PageHead
        eyebrow={PORTAL_NAME}
        title="See how your child’s study is going"
        lede="A calm, private summary of your child’s practice on PapaCambridge: the days they studied, how each topic is going and their mock results. Your child links your account from theirs."
      >
        <p className="gd-head__cta">
          <Link className="btn btn--primary" href={SIGN_IN_HREF}>
            Sign in
          </Link>
          <span>With a one-time code sent to your email. There’s no password.</span>
        </p>
        <p className="gd-note">Got an invitation by email? Open the link in it: it confirms your address and links your child in one go.</p>
      </PageHead>
      <section className="gd-sec" aria-labelledby="gd-see-title">
        <h2 id="gd-see-title" className="gd-sec__title">
          What guardians see
        </h2>
        <WhatYouSee headingLevel={3} />
      </section>
      <HowLinkingWorks />
      <PracticeNote />
    </div>
  );
}

/** Banners appear only when something needs the guardian: a request waiting, or access that ended (1D.1 §8). */
export function Notices() {
  const { view, dismissed, dismiss } = useParentUi();
  const items = [
    ...view.pending.map((request) => ({
      id: request.id,
      title: "A request is waiting for a response",
      body: `Sent to ${request.address} on ${formatDay(request.sent)}. Your child accepts or declines it in their own account; nothing is shared until then.`,
    })),
    ...view.ended.map((link) => ({
      id: link.id,
      title: `Access to ${link.name}’s information ended`,
      body: `On ${formatDay(link.ended)}. This happens when either of you ends the link. Their information no longer shows here.`,
    })),
  ].filter((item) => !dismissed.has(item.id));
  if (!items.length) return null;
  return (
    <div className="gd-notices">
      {items.map((item) => (
        <div key={item.id} className="gd-notice">
          <Info className="gd-notice__icon" width={20} height={20} strokeWidth={2} aria-hidden="true" />
          <div className="gd-notice__text">
            <p className="gd-notice__title">{item.title}</p>
            <p className="gd-notice__body">
              {item.body} <SampleTag />
            </p>
          </div>
          <button type="button" className="gd-ib gd-notice__close" aria-label={`Dismiss: ${item.title}`} onClick={() => dismiss(item.id)}>
            <X width={18} height={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}

/** S3: a guardian with no linked children. "Link your child" is the only primary action. */
export function FirstTime() {
  const { view } = useParentUi();
  usePortalTitle(portalTitle("Link your child"));
  return (
    <div className="gd-entry">
      <Notices />
      <PageHead
        eyebrow={PORTAL_NAME}
        title={view.pending.length ? "Waiting for your child" : "Link your child to get started"}
        lede="Once your child accepts, you’ll see a summary of their practice here: the days they studied, how each topic is going and their results."
        tags={<SampleTag>Sample guardian</SampleTag>}
      >
        <p className="gd-head__cta">
          <Link className="btn btn--primary" href={LINK_CHILD_HREF}>
            {view.pending.length ? "Link another child" : "Link your child"}
          </Link>
          {view.pending.length ? (
            <Link className="btn btn--outline" href="/parent/children">
              See your requests
            </Link>
          ) : null}
        </p>
      </PageHead>
      <HowLinkingWorks />
      <section className="gd-sec" aria-labelledby="gd-see-title">
        <h2 id="gd-see-title" className="gd-sec__title">
          What you’ll see
        </h2>
        <WhatYouSee headingLevel={3} />
      </section>
    </div>
  );
}
