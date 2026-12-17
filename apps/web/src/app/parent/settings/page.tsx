import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";

/*
 * Settings (S17, Phase 1D.6): the guardian's own account, opened from the account menu, with a page
 * each for the profile, email and sign-in, notifications, and privacy and data. Parent / Guardian
 * prototype only; see app/parent/layout.tsx.
 */
const SettingsOverview =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/parent/guardian-settings").then((module) => module.SettingsOverview))
    : null;

export function generateMetadata(): Metadata {
  return SettingsOverview ? { title: "Settings" } : {};
}

export default function ParentSettingsPage() {
  if (!SettingsOverview) notFound();
  return <SettingsOverview />;
}
