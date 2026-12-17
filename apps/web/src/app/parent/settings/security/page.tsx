import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";

/* Email and sign-in (S21: the sign-in email, its simulated change with a one-time code, and signing out; Phase 1D.6). Parent / Guardian prototype only; see app/parent/layout.tsx. */
const EmailSettings =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/parent/guardian-settings").then((module) => module.EmailSettings))
    : null;

export function generateMetadata(): Metadata {
  return EmailSettings ? { title: "Email and sign-in" } : {};
}

export default function ParentSettingsEmailSettingsPage() {
  if (!EmailSettings) notFound();
  return <EmailSettings />;
}
