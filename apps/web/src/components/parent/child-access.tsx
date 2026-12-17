"use client";

import type { ChildLink, ShareCategory } from "@/data/parent/model";
import { formatDay } from "@/lib/calendar-date";
import { ConfirmDialog } from "@papacambridge/ui/confirm-dialog";
import { CircleCheck, EyeOff, Lock } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ChildHeadSkeleton, NotAvailable } from "./child-overview";
import { eventText } from "./links";
import { childHref, getAccountDestination, portalTitle } from "./nav-config";
import { useParentUi } from "./parent-context";
import { DataSection, PageHead, SampleTag, usePortalTitle } from "./parts";
import { ALWAYS_SHOWN, NEVER_SHARED, SHARE_CATEGORIES } from "./sharing";

// Reviewer-only (simulates the student's sharing choices and ending the link): development builds with fixtures only.
const StudentSim =
  process.env.NODE_ENV !== "production" && process.env.PC_FIXTURES === "1"
    ? dynamic(() => import("./student-sim").then((module) => module.StudentSim))
    : null;

function SharedList({ link, hidden }: { link: ChildLink; hidden: ReadonlySet<ShareCategory> }) {
  return (
    <ul className="gd-share" aria-label={`What ${link.name} shares with you`}>
      {ALWAYS_SHOWN.map((item) => (
        <li key={item.label} className="gd-share__row">
          <span className="gd-share__text">
            <b>{item.label}</b>
            <span>{item.detail}</span>
          </span>
          <span className="gd-share__state">Always, while you’re linked</span>
        </li>
      ))}
      {SHARE_CATEGORIES.map((category) => {
        const shared = !hidden.has(category.id);
        return (
          <li key={category.id} className="gd-share__row" data-shared={shared || undefined}>
            <span className="gd-share__text">
              <b>{category.label}</b>
              <span>{category.detail}</span>
            </span>
            <span className="gd-share__state">
              {shared ? (
                <CircleCheck width={16} height={16} strokeWidth={2} aria-hidden="true" />
              ) : (
                <EyeOff width={16} height={16} strokeWidth={2} aria-hidden="true" />
              )}
              {shared ? "Shared" : "Not shared"}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * S15, what you can see for one child (1D.3A): what the student shares with this guardian (G21, the
 * approved categories, which only the student can narrow), what always stays private, the link's
 * history (G19) and ending access (G16). An ended, unknown or foreign link is "not available" (S22).
 */
export function ChildAccess({ linkId }: { linkId: string }) {
  const { childAccess, view, act, announce, focusTitleOn } = useParentUi();
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const access = childAccess(linkId);
  const name = access.status === "ready" ? access.link.name : null;
  usePortalTitle(name ? portalTitle("What you can see", name) : null);
  if (leaving) return <ChildHeadSkeleton />;
  if (access.status === "unavailable") return <NotAvailable />;
  if (access.status === "loading") return <ChildHeadSkeleton />;
  const { link, hidden } = access;
  const history = view.history[link.id] ?? [];

  const endAccess = () => {
    setLeaving(true);
    setConfirming(false);
    act({ type: "end", linkId: link.id });
    announce(`Access to ${link.name}’s information ended.`);
    // End access leaves with this page, so Children's title takes focus when it opens.
    focusTitleOn("children");
    router.push(getAccountDestination("children").href);
  };

  return (
    <div className="gd-access">
      <PageHead
        eyebrow={`${link.name} · ${link.board} · ${link.level}`}
        title="What you can see"
        tags={<SampleTag />}
        lede={`${link.name} chooses what to share with each parent or guardian, and can change it at any time. You never see their answers, notes or messages.`}
      />

      <DataSection id="gd-shared" title={`What ${link.name} shares with you`} skeletonRows={3}>
        {() => (
          <>
            <SharedList link={link} hidden={hidden} />
            <p className="gd-caption">
              {hidden.size
                ? `Where ${link.name} doesn’t share something, the portal says “Not shared” instead of showing it.`
                : `${link.name} shares everything a parent or guardian can see.`}{" "}
              <Link href={childHref(link.id)}>Open {link.name}’s overview</Link>
            </p>
          </>
        )}
      </DataSection>

      <section className="gd-sec" aria-labelledby="gd-private-title">
        <h2 id="gd-private-title" className="gd-sec__title">
          Always private
        </h2>
        <ul className="gd-private">
          {NEVER_SHARED.map((item) => (
            <li key={item}>
              <Lock width={16} height={16} strokeWidth={2} aria-hidden="true" />
              {item}
            </li>
          ))}
        </ul>
      </section>

      <DataSection id="gd-history" title="About this link" skeletonRows={2}>
        {() => (
          <>
            <dl className="gd-linkfacts">
              <div>
                <dt>You’re their</dt>
                <dd>{link.label.toLowerCase()} (a label only)</dd>
              </div>
              <div>
                <dt>Linked since</dt>
                <dd>{formatDay(link.linkedSince)}</dd>
              </div>
            </dl>
            {history.length ? (
              <ol className="gd-hist" aria-label="Link history">
                {[...history].reverse().map((event, index) => (
                  <li key={`${event.day}-${event.kind}-${index}`}>
                    <span className="gd-hist__day">{formatDay(event.day)}</span>
                    <span>{eventText(event, link.name)}</span>
                  </li>
                ))}
              </ol>
            ) : null}
          </>
        )}
      </DataSection>

      <section className="gd-sec gd-endsec" aria-labelledby="gd-end-title">
        <h2 id="gd-end-title" className="gd-sec__title">
          End access
        </h2>
        <p className="gd-sec__lede">
          You’ll stop seeing {link.name}’s information straight away, and {link.name} will see the link has ended. It only ends what you can see: it doesn’t close {link.name}’s
          account, cancel a Student Plan or give a refund. To see their information again, you’d need a new link that {link.name} accepts.
        </p>
        <button type="button" className="btn btn--outline btn--sm gd-btn-danger" onClick={() => setConfirming(true)}>
          End access to {link.name}
        </button>
      </section>

      {process.env.NODE_ENV !== "production" && process.env.PC_FIXTURES === "1" && StudentSim ? <StudentSim linkId={link.id} /> : null}

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        tone="danger"
        title={`End access to ${link.name}?`}
        description={`You’ll stop seeing ${link.name}’s progress, results and activity straight away, and updates about ${link.name} leave your notifications. It doesn’t close ${link.name}’s account, cancel a Student Plan or give a refund. This can’t be undone: to see their information again, you’d need a new link that ${link.name} accepts.`}
        confirmLabel="End access"
        onConfirm={endAccess}
      />
    </div>
  );
}
