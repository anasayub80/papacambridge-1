import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";

/*
 * One period's report for one child (S14, Phase 1D.5): a document-style summary of what the student
 * shares, with the browser's own Print (no PDF, download, email or sharing link). `[period]` is a
 * prototype period id ("last-4-weeks"); an unknown one is a calm page, and an ended, unknown or
 * foreign link the non-disclosing "not available" (S22). Parent / Guardian prototype only; see
 * app/parent/layout.tsx for the production check.
 */
const PeriodReport =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/parent/child-reports").then((module) => module.PeriodReportPage))
    : null;

/** A segment from the address; a malformed one simply matches nothing. */
function decoded(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

export function generateMetadata(): Metadata {
  return PeriodReport ? { title: "Reports" } : {};
}

export default async function ParentChildReportPage({ params }: { params: Promise<{ child: string; period: string }> }) {
  const { child, period } = await params;
  if (!PeriodReport) notFound();
  return <PeriodReport linkId={decoded(child)} periodId={decoded(period)} />;
}
