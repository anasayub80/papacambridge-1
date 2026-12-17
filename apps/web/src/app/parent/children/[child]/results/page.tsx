import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";

/*
 * One child's Results (S10, Phase 1D.5): their mock exams and practice tests, each with marks by
 * marking source (answer key and self-marked, never added together), filters by subject, type and
 * period, and a link to each result. Never an official or predicted grade. An ended, unknown or
 * foreign link shows the non-disclosing "not available" (S22). Parent / Guardian prototype only; see
 * app/parent/layout.tsx for the production check.
 */
const ChildResults =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/parent/child-results").then((module) => module.ChildResults))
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
  return ChildResults ? { title: "Results" } : {};
}

export default async function ParentChildResultsPage({ params }: { params: Promise<{ child: string }> }) {
  const { child } = await params;
  if (!ChildResults) notFound();
  return <ChildResults linkId={linkIdFrom(child)} />;
}
