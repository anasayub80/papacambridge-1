import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";

/* Privacy and data (S20, what the guardian can see and the guardian's own data requests; Phase 1D.6). Parent / Guardian prototype only; see app/parent/layout.tsx. */
const PrivacySettings =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/parent/guardian-settings").then((module) => module.PrivacySettings))
    : null;

export function generateMetadata(): Metadata {
  return PrivacySettings ? { title: "Privacy and data" } : {};
}

export default function ParentSettingsPrivacySettingsPage() {
  if (!PrivacySettings) notFound();
  return <PrivacySettings />;
}
