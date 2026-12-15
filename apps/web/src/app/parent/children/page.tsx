import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";

/* Children and linking (1D.3): planned. Parent / Guardian prototype only; see app/parent/layout.tsx. */
const PlannedAccountPage =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/parent/planned-page").then((module) => module.PlannedAccountPage))
    : null;

export function generateMetadata(): Metadata {
  return PlannedAccountPage ? { title: "Children" } : {};
}

export default function ParentChildrenPage() {
  if (!PlannedAccountPage) notFound();
  return <PlannedAccountPage id="children" />;
}
