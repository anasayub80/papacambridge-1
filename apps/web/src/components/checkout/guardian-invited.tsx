"use client";

import { invitationEmailPath, usePlacedInvitation } from "@/lib/guardian-invitation";
import { routes } from "@/lib/routes";
import { ArrowRight, Mail } from "lucide-react";
import Link from "next/link";

/**
 * The guardian invitation this purchase made, if the student named one (Phase 1D.3B prototype, owner
 * decision G25): made only after the payment succeeded, once. Only this order's: another order of the
 * same plan choice shares its reference, never its invitation (1D.7). No email is sent; the prototype
 * links to a preview of it.
 */
export function GuardianInvited({ orderRef }: { orderRef: string }) {
  const invitation = usePlacedInvitation(orderRef);
  if (!invitation) return null;
  return (
    <li className="ocf__lib">
      <Mail width={22} height={22} strokeWidth={1.8} aria-hidden="true" />
      <div>
        <p className="ocf__step-h">Your parent or guardian is invited</p>
        <p>
          We&rsquo;d email {invitation.address} an invitation to the Parent / Guardian portal. They see nothing about you until
          they confirm that address and accept, and you can change what they see or end the link at any time. No email is
          sent in this demo.
        </p>
        <span className="ocf__links">
          <Link className="link-arrow" href={invitationEmailPath(invitation.token)}>
            Preview the invitation email
            <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
          </Link>
          {/* Phase 1B.12B (SG17): where the student follows or cancels it. */}
          <Link className="link-arrow" href={routes.learnGuardians()}>
            Manage parents and guardians
            <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
          </Link>
        </span>
      </div>
    </li>
  );
}
