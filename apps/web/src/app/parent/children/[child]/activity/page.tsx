import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";

/*
 * One child's Activity (S12, Phase 1D.4): study days week by week, activities finished each week by
 * type, and courses in progress. Days and weeks only, never a time of day, a duration or "online"
 * (G22). A static segment under the child, so it is matched before the planned sections route. An
 * ended, unknown or foreign link shows the non-disclosing "not available" (S22). Parent / Guardian
 * prototype only; see app/parent/layout.tsx for the production check.
 */
const ChildActivity =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/parent/child-activity").then((module) => module.ChildActivity))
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
  return ChildActivity ? { title: "Activity" } : {};
}

export default async function ParentChildActivityPage({ params }: { params: Promise<{ child: string }> }) {
  const { child } = await params;
  if (!ChildActivity) notFound();
  return <ChildActivity linkId={linkIdFrom(child)} />;
}
