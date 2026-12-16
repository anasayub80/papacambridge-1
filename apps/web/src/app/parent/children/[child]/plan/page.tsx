import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";
// The plan summary in "View purchase details" is the student checkout's (its `.plines` and totals).
import "../../../../(focus)/focus.css";

/*
 * A linked child's Student Plan page (Phase 1D.3C, G25): the plans they hold, this guardian's own
 * purchases for them, and buying one. A static segment under the child, so it is matched before the
 * planned sections route. An ended, unknown or foreign link shows the non-disclosing "not available"
 * (S22). Parent / Guardian prototype only; see app/parent/layout.tsx.
 */
const ChildPlanPage =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/parent/child-plan").then((module) => module.ChildPlanPage))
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
  return ChildPlanPage ? { title: "Student Plan" } : {};
}

export default async function ParentChildPlanPage({ params }: { params: Promise<{ child: string }> }) {
  const { child } = await params;
  if (!ChildPlanPage) notFound();
  return <ChildPlanPage linkId={linkIdFrom(child)} />;
}
