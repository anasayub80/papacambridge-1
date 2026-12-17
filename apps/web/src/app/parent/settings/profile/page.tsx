import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";

/* Profile (S18, the guardian's name and how they're described to each child; Phase 1D.6). Parent / Guardian prototype only; see app/parent/layout.tsx. */
const ProfileSettings =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/parent/guardian-settings").then((module) => module.ProfileSettings))
    : null;

export function generateMetadata(): Metadata {
  return ProfileSettings ? { title: "Profile" } : {};
}

export default function ParentSettingsProfileSettingsPage() {
  if (!ProfileSettings) notFound();
  return <ProfileSettings />;
}
