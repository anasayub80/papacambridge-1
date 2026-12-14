"use client";

import { PageContainer } from "@/components/discovery/page-intro";
import type { BoardSlug } from "@/data/boards";
import type { FreeAccessOffer } from "@/data/free-access-offers";
import { SAMPLE_STUDENT_CONTEXT } from "@/data/learner";
import { listNames } from "@/data/pricing";
import { useOwnedIds } from "@/lib/account/owned-items";
import { samplePlanHolding } from "@/lib/access/ai-marking-access";
import { FREE_METERS, freeLimit, unitCount, type FreeLimit, type FreeMeterId } from "@/lib/access/free-limits";
import { recordFreeUse, resetFreeUse, useFreeUse } from "@/lib/access/free-use";
import { freeAccess, resourceAccess, type FreeAccess, type ResourceRef, type Viewer } from "@/lib/access/resource-access";
import { useLearnerSession } from "@/lib/learner-state";
import { routes } from "@/lib/routes";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, type ReactNode } from "react";

/*
 * Free access limits on a resource page (owner brief, 14 Dec 2026, "Unified catalogue" §3–§6): the
 * same page and URL for every student; only what it shows differs. Within the free part the resource
 * opens (and, while a limit applies, is counted once); past the category's limit for the subject the
 * next new item locks with why, what is still open and both ways to get more. A product the student
 * owns lifts the limit for its category and subject. Without an approved limit (every ordinary
 * build) these components render their children and count nothing.
 */

export interface FreeSubject {
  readonly board: BoardSlug;
  readonly qualification: string;
  /** "caie/igcse/mathematics-0580" */
  readonly key: string;
  /** "Mathematics 0580" */
  readonly label: string;
}

/** Display only: production decides access on the server (BLUEPRINT §6). */
function useFreeViewer(): Viewer | null {
  const learner = useLearnerSession();
  const owned = useOwnedIds();
  if (learner.status === "loading") return null;
  if (learner.status === "signed-out") return { signedIn: false, owned: [], plan: null };
  const { accessState, profile } = learner.session;
  return { signedIn: true, owned, plan: samplePlanHolding(accessState, profile, SAMPLE_STUDENT_CONTEXT) };
}

const resourceOf = (meter: FreeMeterId, subject: FreeSubject, offer: FreeAccessOffer): ResourceRef => ({
  // Owning a category's resource means owning the subject's product of that category.
  id: offer.product?.slug ?? `${meter}:${subject.key}`,
  board: subject.board,
  qualification: subject.qualification,
  inPlan: offer.plan.names.length > 0,
  meter,
});

/** The access for one item, or null while the visitor isn't known yet (server render, hydration). */
function useFreeAccess(meter: FreeMeterId, subject: FreeSubject, offer: FreeAccessOffer, item: string): FreeAccess | null {
  const viewer = useFreeViewer();
  const used = useFreeUse(meter, subject.key);
  const access = viewer ? freeAccess(viewer, resourceOf(meter, subject, offer), { used, item }) : null;
  const count = access?.status === "free" && access.count;
  useEffect(() => {
    if (count) recordFreeUse(meter, subject.key, item);
  }, [count, meter, subject.key, item]);
  return access;
}

/**
 * Wraps a metered resource: renders it within the free part (and on the server, so the page and
 * its content are always there for search engines and first paint), or the limit-reached panel.
 * `intro` frames a whole-page resource (the reader) that the panel replaces.
 */
export function FreeAccessGate(props: {
  meter: FreeMeterId;
  subject: FreeSubject;
  item: string;
  offer: FreeAccessOffer;
  intro?: ReactNode;
  back?: { readonly label: string; readonly href: string };
  children: ReactNode;
}) {
  // The literal check inside `freeLimit` is per build, so the hooks below run on every render or never.
  if (!freeLimit(props.meter)) return <>{props.children}</>;
  return <MeteredGate {...props} />;
}

function MeteredGate({
  meter,
  subject,
  item,
  offer,
  intro,
  back,
  children,
}: {
  meter: FreeMeterId;
  subject: FreeSubject;
  item: string;
  offer: FreeAccessOffer;
  intro?: ReactNode;
  back?: { readonly label: string; readonly href: string };
  children: ReactNode;
}) {
  const access = useFreeAccess(meter, subject, offer, item);
  if (access?.status !== "limit-reached") return <>{children}</>;
  const panel = <FreeLimitReached meter={meter} subject={subject} offer={offer} limit={access.limit} planNote={access.access.planNote} />;
  if (!intro) return panel;
  return (
    <PageContainer>
      {intro}
      {panel}
      {back ? (
        <Link href={back.href} className="pg__back">
          <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
          <span>{back.label}</span>
        </Link>
      ) : null}
    </PageContainer>
  );
}

/**
 * Where a category's free part stands for a subject, said once above its list: how much is used, or
 * that a bought product includes it. Nothing without a limit.
 */
export function FreeUseNote({ meter, subject, offer }: { meter: FreeMeterId; subject: FreeSubject; offer: FreeAccessOffer }) {
  if (!freeLimit(meter)) return null;
  return <MeteredNote meter={meter} subject={subject} offer={offer} />;
}

function MeteredNote({ meter, subject, offer }: { meter: FreeMeterId; subject: FreeSubject; offer: FreeAccessOffer }) {
  const viewer = useFreeViewer();
  const used = useFreeUse(meter, subject.key);
  const limit = freeLimit(meter)!;
  if (!viewer) return <p className="flimit-note" aria-hidden="true" />;
  const access = resourceAccess(viewer, resourceOf(meter, subject, offer));
  if (access.state === "owned")
    return (
      <p className="flimit-note">
        No free limit: included with {offer.product?.title ?? "your purchase"}.
      </p>
    );
  if (access.state === "plan") return <p className="flimit-note">No free limit: included with your Student Plan.</p>;
  const count = Math.min(used.length, limit.items);
  return (
    <p className="flimit-note">
      <span>
        Free access: {count} of {unitCount(meter, limit.items)} opened for {subject.label}
        {count >= limit.items ? `. Ones you’ve opened stay open.` : "."}
      </span>
      <SampleTag limit={limit} />
    </p>
  );
}

function SampleTag({ limit }: { limit: FreeLimit }) {
  return limit.sample ? <span className="tag tag--amber">{limit.sample}</span> : null;
}

/**
 * The limit-reached panel: why it's locked, what stays open, and both ways to get more: a Student
 * Plan (option A, never forced, no plan named while inclusions are unconfirmed) and the subject's
 * product on its own (option B, always shown where it exists).
 */
export function FreeLimitReached({
  meter,
  subject,
  offer,
  limit,
  planNote,
}: {
  meter: FreeMeterId;
  subject: FreeSubject;
  offer: FreeAccessOffer;
  limit: FreeLimit;
  planNote: ReturnType<typeof resourceAccess>["planNote"];
}) {
  const headingId = useId();
  const pathname = usePathname();
  const learner = useLearnerSession();
  const { one, many } = FREE_METERS[meter].unit;
  const category = offer.category.title;
  const named = offer.plan.names.length > 0;
  return (
    <section className="flimit" aria-labelledby={headingId}>
      <h2 id={headingId} className="flimit__title">
        You’ve used the free {many} for {subject.label}
      </h2>
      <p className="flimit__lede">
        Free access includes {unitCount(meter, limit.items)} per subject, and you’ve opened them all, so this {one} is locked. The{" "}
        {many} you’ve opened stay open. <SampleTag limit={limit} />
      </p>
      {planNote === "not-included" ? (
        <p className="flimit__lede">Your Student Plan doesn’t open more {category} yet: which plans include them isn’t confirmed.</p>
      ) : planNote === "expired" ? (
        <p className="flimit__lede">Your Student Plan has ended.</p>
      ) : planNote === "other-board" || planNote === "other-level" ? (
        <p className="flimit__lede">Your Student Plan is for another {planNote === "other-board" ? "exam board" : "level"}.</p>
      ) : null}
      <div className="proute__opts">
        <div className="proute__opt">
          <p className="proute__k">Option A · with a Student Plan</p>
          <p>
            {named
              ? `The ${listNames(offer.plan.names)} ${offer.plan.names.length === 1 ? "plan includes" : "plans include"} ${category} for ${offer.plan.level}.`
              : `A Student Plan for ${offer.plan.level} may include ${category}. Which plans include them isn’t confirmed yet.`}
          </p>
          <Link className="btn btn--sm btn--neutral" href={offer.plan.href}>
            See Student Plans
          </Link>
        </div>
        <div className="proute__opt">
          <p className="proute__k">Option B · buy it on its own</p>
          {offer.product ? (
            <>
              <p>
                {offer.product.buyable
                  ? `${offer.product.title} opens every ${one} of ${subject.label} here, with no free limit, with or without a plan.`
                  : `${offer.product.title} would open every ${one} of ${subject.label} here. Its options and price aren’t published yet, so it can’t be bought yet.`}
              </p>
              <Link className="btn btn--sm btn--neutral" href={offer.product.href}>
                See {offer.product.title}
              </Link>
            </>
          ) : (
            <p>
              No {category} product for {subject.label} is in the catalogue.{" "}
              <Link href={offer.category.href}>All {category} for {offer.plan.level}</Link>
            </p>
          )}
        </div>
      </div>
      {learner.status === "signed-out" ? (
        <p className="flimit__foot">
          Already bought it? <Link href={routes.signIn(pathname)}>Sign in</Link> to open it.
        </p>
      ) : null}
      {/* Reviewers only: the literal guard drops the button from an ordinary build. */}
      {process.env.PC_FIXTURES === "1" ? (
        <p className="flimit__foot">
          <button type="button" className="btn btn--sm btn--outline" onClick={resetFreeUse}>
            Reset sample free use
          </button>
        </p>
      ) : null}
    </section>
  );
}
