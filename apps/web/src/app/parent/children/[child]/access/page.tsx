import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";

/*
 * What you can see for one child, link history and ending access (S15, Phase 1D.3A). A static
 * segment under the child, so it is matched before the planned sections route. An ended, unknown or
 * foreign link shows the non-disclosing "not available" (S22). Parent / Guardian prototype only; see
 * app/parent/layout.tsx.
 */
const ChildAccess =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/parent/child-access").then((module) => module.ChildAccess))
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
  return ChildAccess ? { title: "What you can see" } : {};
}

export default async function ParentChildAccessPage({ params }: { params: Promise<{ child: string }> }) {
  const { child } = await params;
  if (!ChildAccess) notFound();
  return <ChildAccess linkId={linkIdFrom(child)} />;
}
