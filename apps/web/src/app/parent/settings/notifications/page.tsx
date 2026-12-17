import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";

/* Notification settings (S19: which kinds of in-app notification the guardian gets; Phase 1D.6). Parent / Guardian prototype only; see app/parent/layout.tsx. */
const NotificationSettings =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/parent/guardian-settings").then((module) => module.NotificationSettings))
    : null;

export function generateMetadata(): Metadata {
  return NotificationSettings ? { title: "Notification settings" } : {};
}

export default function ParentSettingsNotificationSettingsPage() {
  if (!NotificationSettings) notFound();
  return <NotificationSettings />;
}
