import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";

/*
 * One child's overview (S7). `[child]` is an opaque sample link id, never a student id, email or
 * name. Whether it is an active link is decided per request (here, from the sample family in the
 * page); an ended, unknown or foreign link shows one non-disclosing "not available" (S22).
 * Parent / Guardian prototype only; see app/parent/layout.tsx for the production check.
 */
const ChildOverview =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/parent/child-overview").then((module) => module.ChildOverview))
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
  return ChildOverview ? { title: "Overview" } : {};
}

export default async function ParentChildPage({ params }: { params: Promise<{ child: string }> }) {
  const { child } = await params;
  if (!ChildOverview) notFound();
  return <ChildOverview linkId={linkIdFrom(child)} />;
}
