import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";

/*
 * An invitation a student's Student Plan purchase made (S3, Phase 1D.3B, owner decision G25): confirm
 * the address with a one-time code, then accept. Open while signed out; never indexed, and the token
 * is not sent on as a referrer. Unknown, expired, used and declined tokens each say what to do and
 * never whose they were. Parent / Guardian prototype only; see app/parent/layout.tsx.
 */
const InvitationPage =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/parent/invitation").then((module) => module.InvitationPage))
    : null;

function tokenFrom(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

export function generateMetadata(): Metadata {
  return InvitationPage ? { title: "Invitation", robots: { index: false, follow: false }, referrer: "no-referrer" } : {};
}

export default async function ParentInvitationPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!InvitationPage) notFound();
  return <InvitationPage token={tokenFrom(token)} />;
}
