import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";

/*
 * Guardian sign-in (S2, Phase 1D.3B): an email address and a one-time code, no password (owner
 * decision, 16 Dec 2026; the real sign-in service is not chosen). Open while signed out. Sample
 * service only: nothing is sent, created or saved. Parent / Guardian prototype only; see
 * app/parent/layout.tsx.
 */
const GuardianSignIn =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/parent/sign-in").then((module) => module.GuardianSignIn))
    : null;

export function generateMetadata(): Metadata {
  return GuardianSignIn ? { title: "Sign in", robots: { index: false, follow: false } } : {};
}

export default function ParentSignInPage() {
  if (!GuardianSignIn) notFound();
  return <GuardianSignIn />;
}
