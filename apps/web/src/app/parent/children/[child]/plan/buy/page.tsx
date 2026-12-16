import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";
// The plans journey's own styles: its cards and steps, and the shop's options control in step 2.
import "../../../../../products/store.css";
import "../../../../../pricing/pricing.css";

/*
 * Buying a Student Plan for a linked child (Phase 1D.3C, G25): the plans page's journey at the child's
 * own board and level. An ended, unknown or foreign link shows "not available" (S22). Parent /
 * Guardian prototype only; see app/parent/layout.tsx.
 */
const ParentPlanBuy =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/parent/plan-buy").then((module) => module.ParentPlanBuy))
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
  return ParentPlanBuy ? { title: "Buy a Student Plan", robots: { index: false, follow: false } } : {};
}

export default async function ParentPlanBuyPage({ params }: { params: Promise<{ child: string }> }) {
  if (!ParentPlanBuy) notFound();
  const { child } = await params;
  return <ParentPlanBuy linkId={linkIdFrom(child)} />;
}
