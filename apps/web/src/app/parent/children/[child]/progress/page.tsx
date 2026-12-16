import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";

/*
 * One child's Progress (S8, Phase 1D.4): every subject's practice categories, questions marked by
 * marking source, topics that may need practice, and course and resource completion. A static segment
 * under the child, so it is matched before the planned sections route. An ended, unknown or foreign
 * link shows the non-disclosing "not available" (S22). Parent / Guardian prototype only; see
 * app/parent/layout.tsx for the production check.
 */
const ChildProgress =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/parent/child-progress").then((module) => module.ChildProgress))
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
  return ChildProgress ? { title: "Progress" } : {};
}

export default async function ParentChildProgressPage({ params }: { params: Promise<{ child: string }> }) {
  const { child } = await params;
  if (!ChildProgress) notFound();
  return <ChildProgress linkId={linkIdFrom(child)} />;
}
