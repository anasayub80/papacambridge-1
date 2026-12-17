"use client";

import type { ChildLink, ClosedRequest, EndedLink, PendingRequest } from "@/data/parent/model";
import { formatDay } from "@/lib/calendar-date";
import { ConfirmDialog } from "@papacambridge/ui/confirm-dialog";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LIMITS_NOTE, requestOpenUntil } from "./links";
import { childHref, childPageHref, invitationHref, LINK_CHILD_HREF, portalTitle, PORTAL_NAME } from "./nav-config";
import { useParentUi, type InvitationToYou } from "./parent-context";
import { DataSection, PageHead, SampleTag, usePortalTitle } from "./parts";
import { ALL_CATEGORIES, sharedFor } from "./sharing";

// Reviewer-only (simulates the student's answers): development builds with fixtures only.
const StudentSim =
  process.env.NODE_ENV !== "production" && process.env.PC_FIXTURES === "1"
    ? dynamic(() => import("./student-sim").then((module) => module.StudentSim))
    : null;

/** Focus after a row leaves the page: its section's title if the section stays, else the page title. */
function focusAfterRemoval(sectionTitleId: string) {
  requestAnimationFrame(() => {
    const target = document.getElementById(sectionTitleId) ?? document.querySelector<HTMLElement>("[data-page-title]");
    target?.focus();
  });
}

function sharingText(shared: number): string {
  if (shared === ALL_CATEGORIES.length) return "Shares everything a guardian can see";
  if (shared === 0) return "Shares only who they are and their plan";
  return `Shares ${shared} of ${ALL_CATEGORIES.length} kinds of information with you`;
}

function LinkedRow({ child }: { child: ChildLink }) {
  const { view } = useParentUi();
  const shared = sharedFor(view.sharing, child.id).length;
  return (
    <li className="gd-link">
      <div className="gd-link__main">
        <h3 className="gd-link__name">
          <Link href={childHref(child.id)}>{child.name}</Link>
        </h3>
        <p className="gd-link__ctx">
          {child.board} · {child.level} · {child.subjects.length ? child.subjects.map((subject) => subject.name).join(", ") : "No subjects yet"}
        </p>
        <p className="gd-link__meta">
          <span className="tag tag--green">Linked</span>
          <span>
            You’re their {child.label.toLowerCase()} · Since {formatDay(child.linkedSince)} · {sharingText(shared)}
          </span>
        </p>
      </div>
      <div className="gd-link__acts">
        <Link className="btn btn--outline btn--sm" href={childPageHref(child.id, "plan")} aria-label={`Student Plan for ${child.name}`}>
          Student Plan
        </Link>
        <Link className="btn btn--outline btn--sm" href={childPageHref(child.id, "access")} aria-label={`Manage access to ${child.name}`}>
          Manage
        </Link>
      </div>
    </li>
  );
}

function PendingRow({ request, onCancel }: { request: PendingRequest; onCancel: () => void }) {
  return (
    <li className="gd-link">
      <div className="gd-link__main">
        <h3 className="gd-link__name gd-link__addr">{request.address}</h3>
        <p className="gd-link__meta">
          <span className="tag">Waiting for a response</span>
          <span>
            As their {request.label.toLowerCase()} · Sent {formatDay(request.sent)} · Open until {formatDay(requestOpenUntil(request.sent))}
          </span>
        </p>
      </div>
      <div className="gd-link__acts">
        <button type="button" className="btn btn--outline btn--sm" onClick={onCancel} aria-label={`Cancel request to ${request.address}`}>
          Cancel request
        </button>
      </div>
    </li>
  );
}

function NotAcceptedRow({ request, onSendAgain, onDismiss }: { request: ClosedRequest; onSendAgain: () => void; onDismiss: () => void }) {
  return (
    <li className="gd-link">
      <div className="gd-link__main">
        <h3 className="gd-link__name gd-link__addr">{request.address}</h3>
        <p className="gd-link__meta">
          <span className="tag">Not accepted</span>
          <span>
            As their {request.label.toLowerCase()} · Sent {formatDay(request.sent)}
          </span>
        </p>
      </div>
      <div className="gd-link__acts">
        <button type="button" className="btn btn--outline btn--sm" onClick={onSendAgain} aria-label={`Send again to ${request.address}`}>
          Send again
        </button>
        <button type="button" className="btn btn--neutral btn--sm" onClick={onDismiss} aria-label={`Dismiss the request to ${request.address}`}>
          Dismiss
        </button>
      </div>
    </li>
  );
}

/**
 * An invitation to the guardian's own address (1D.3B, shown here from 1D.6): the student is never
 * named before the guardian opens it and confirms the address, as on the invitation page itself.
 */
function InvitationRow({ item }: { item: InvitationToYou }) {
  const open = item.status === "open";
  const sent = formatDay(item.invitation.sent);
  return (
    <li className="gd-link">
      <div className="gd-link__main">
        <h3 className="gd-link__name">Invitation from a PapaCambridge student</h3>
        <p className="gd-link__meta">
          <span className="tag">{open ? "Waiting for you" : "Expired"}</span>
          <span>
            Sent {sent} · {open ? `Open until ${formatDay(item.openUntil)}` : `Ran out of time on ${formatDay(item.openUntil)}`}
          </span>
        </p>
        {open ? null : <p className="gd-link__ctx">Ask your child to invite you again, or to make a link code in their account.</p>}
      </div>
      {open ? (
        <div className="gd-link__acts">
          <Link className="btn btn--primary btn--sm" href={invitationHref(item.invitation.token)} aria-label={`Review the invitation sent on ${sent}`}>
            Review invitation
          </Link>
        </div>
      ) : null}
    </li>
  );
}

function EndedRow({ link }: { link: EndedLink }) {
  return (
    <li className="gd-link">
      <div className="gd-link__main">
        <h3 className="gd-link__name">{link.name}</h3>
        <p className="gd-link__meta">
          <span className="tag">Access ended</span>
          <span>Ended {formatDay(link.ended)} · Their information no longer shows here</span>
        </p>
      </div>
    </li>
  );
}

/**
 * S5, Children (1D.3A): every link this guardian has, by state. Linked children open their overview,
 * their Student Plan (1D.3C) and what you can see (S15). Requests show only the address the guardian
 * typed; declined and expired requests read the same ("Not accepted", G15); an ended link keeps a
 * history row with no information. Other guardians never appear (G17).
 */
export function ChildrenPage() {
  const { view, act, announce, invitationsToYou, takeTitleFocus } = useParentUi();
  const [cancelling, setCancelling] = useState<PendingRequest | null>(null);
  usePortalTitle(portalTitle("Children"));
  // Arriving from End access: its button left with the page, so the title takes focus.
  useEffect(() => {
    if (takeTitleFocus("children")) requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-page-title]")?.focus());
  }, [takeTitleFocus]);
  const empty = view.linked.length === 0 && view.pending.length === 0 && view.notAccepted.length === 0;

  const confirmCancel = () => {
    if (!cancelling) return;
    act({ type: "cancel", id: cancelling.id });
    announce(`Request to ${cancelling.address} cancelled.`);
    setCancelling(null);
    focusAfterRemoval(view.pending.length > 1 ? "gd-waiting-title" : "gd-linked-title");
  };

  return (
    <div className="gd-children">
      <PageHead
        eyebrow={PORTAL_NAME}
        title="Children"
        tags={view.status === "signed-in" ? <SampleTag>Sample data</SampleTag> : undefined}
        lede="Each child you link is separate. Your child takes part in every link and chooses what you see."
      >
        <p className="gd-head__cta">
          <Link className="btn btn--primary" href={LINK_CHILD_HREF}>
            Link a child
          </Link>
        </p>
      </PageHead>

      <DataSection id="gd-linked" title="Linked" failsInPreview skeletonRows={2}>
        {() =>
          view.linked.length ? (
            <ul className="gd-links" aria-label="Linked children">
              {view.linked.map((child) => (
                <LinkedRow key={child.id} child={child} />
              ))}
            </ul>
          ) : (
            <p className="gd-empty">
              {empty
                ? "No children linked yet. Send your child a request, or enter a code they made in their account."
                : "No children linked yet. A child appears here once they accept."}
            </p>
          )
        }
      </DataSection>

      {invitationsToYou.length ? (
        <DataSection id="gd-invited" title="Invitations to you" skeletonRows={1}>
          {() => (
            <>
              <p className="gd-sec__lede">A child can invite you by adding your email address when they buy a Student Plan. Open an invitation to see who it is, then accept or decline.</p>
              <ul className="gd-links" aria-label="Invitations to you">
                {invitationsToYou.map((item) => (
                  <InvitationRow key={item.invitation.token} item={item} />
                ))}
              </ul>
            </>
          )}
        </DataSection>
      ) : null}

      {view.pending.length ? (
        <DataSection id="gd-waiting" title="Waiting for a response" skeletonRows={1}>
          {() => (
            <>
              <p className="gd-sec__lede">If a PapaCambridge student uses the address, they’ll see your request in their own account. Nothing is shared with you until they accept.</p>
              <ul className="gd-links" aria-label="Requests waiting for a response">
                {view.pending.map((request) => (
                  <PendingRow key={request.id} request={request} onCancel={() => setCancelling(request)} />
                ))}
              </ul>
            </>
          )}
        </DataSection>
      ) : null}

      {view.notAccepted.length ? (
        <DataSection id="gd-closed" title="Not accepted" skeletonRows={1}>
          {() => (
            <>
              <p className="gd-sec__lede">The request was declined or ran out of time. You can send it again or dismiss it.</p>
              <ul className="gd-links" aria-label="Requests not accepted">
                {view.notAccepted.map((request) => (
                  <NotAcceptedRow
                    key={request.id}
                    request={request}
                    onSendAgain={() => {
                      act({ type: "send-again", id: request.id });
                      announce(`Request sent again to ${request.address}.`);
                      focusAfterRemoval("gd-waiting-title");
                    }}
                    onDismiss={() => {
                      act({ type: "dismiss", id: request.id });
                      announce(`Request to ${request.address} dismissed.`);
                      focusAfterRemoval(view.notAccepted.length > 1 ? "gd-closed-title" : "gd-linked-title");
                    }}
                  />
                ))}
              </ul>
            </>
          )}
        </DataSection>
      ) : null}

      {view.ended.length ? (
        <DataSection id="gd-ended" title="Ended" skeletonRows={1}>
          {() => (
            <>
              <p className="gd-sec__lede">Either of you can end a link. To see a child’s information again, link again: they’ll need to accept.</p>
              <ul className="gd-links" aria-label="Ended links">
                {view.ended.map((link) => (
                  <EndedRow key={`${link.id}-${link.ended}`} link={link} />
                ))}
              </ul>
            </>
          )}
        </DataSection>
      ) : null}

      {/* Only once the guardian has loaded: nothing waits under the skeleton, so the lists move nothing when they arrive. */}
      {view.status === "loading" ? null : (
        <p className="gd-note">
          {LIMITS_NOTE} No email is sent in this prototype.
          {view.note ? <span className="gd-note__sample">{view.note}</span> : null}
        </p>
      )}

      {process.env.NODE_ENV !== "production" && process.env.PC_FIXTURES === "1" && StudentSim ? <StudentSim /> : null}

      <ConfirmDialog
        open={cancelling !== null}
        onOpenChange={(open) => (open ? undefined : setCancelling(null))}
        title="Cancel this request?"
        description={cancelling ? `The request to ${cancelling.address} will be withdrawn. You can send a new one at any time.` : ""}
        confirmLabel="Cancel request"
        cancelLabel="Keep it"
        onConfirm={confirmCancel}
      />
    </div>
  );
}
