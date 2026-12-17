import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";

/*
 * One child's Reports (S13, Phase 1D.5): the reporting periods to choose from, each with what its
 * records cover. Periods are a labelled prototype default (G27 is open). An ended, unknown or foreign
 * link shows the non-disclosing "not available" (S22). Parent / Guardian prototype only; see
 * app/parent/layout.tsx for the production check.
 */
const ChildReports =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/parent/child-reports").then((module) => module.ChildReports))
    : null;

/** The link id from the address; a malformed one is simply an unknown link. */
function linkIdFrom(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

export function generateMetadata(): Metadata {
  return ChildReports ? { title: "Reports" } : {};
}

export default async function ParentChildReportsPage({ params }: { params: Promise<{ child: string }> }) {
  const { child } = await params;
  if (!ChildReports) notFound();
  return <ChildReports linkId={linkIdFrom(child)} />;
}
