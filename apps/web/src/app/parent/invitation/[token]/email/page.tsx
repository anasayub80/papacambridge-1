import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";

/*
 * A preview of the invitation email (Phase 1D.3B prototype: no email is ever sent). Open while signed
 * out; never indexed. Parent / Guardian prototype only; see app/parent/layout.tsx.
 */
const InvitationEmail =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/parent/invitation").then((module) => module.InvitationEmail))
    : null;

function tokenFrom(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

export function generateMetadata(): Metadata {
  return InvitationEmail ? { title: "Invitation email preview", robots: { index: false, follow: false }, referrer: "no-referrer" } : {};
}

export default async function ParentInvitationEmailPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!InvitationEmail) notFound();
  return <InvitationEmail token={tokenFrom(token)} />;
}
