import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";

/* Parent / Guardian prototype only; see app/parent/layout.tsx for the production check. */
const PortalHome =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/parent/portal-home").then((module) => module.PortalHome))
    : null;

export function generateMetadata(): Metadata {
  return PortalHome ? { title: { absolute: "Parent / Guardian · PapaCambridge" } } : {};
}

export default function ParentHomePage() {
  if (!PortalHome) notFound();
  return <PortalHome />;
}
