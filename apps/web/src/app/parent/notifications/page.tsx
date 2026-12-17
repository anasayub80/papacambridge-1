import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";

/*
 * Notifications (S16, Phase 1D.6): the notification centre the bell opens, scoped to what this
 * guardian may see now. Parent / Guardian prototype only; see app/parent/layout.tsx.
 */
const NotificationsPage =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/parent/notifications-page").then((module) => module.NotificationsPage))
    : null;

export function generateMetadata(): Metadata {
  return NotificationsPage ? { title: "Notifications" } : {};
}

export default function ParentNotificationsPage() {
  if (!NotificationsPage) notFound();
  return <NotificationsPage />;
}
