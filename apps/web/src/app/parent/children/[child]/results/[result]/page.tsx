import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";

/*
 * One mock or test result for one child (S11, Phase 1D.5): marks by marking source, by topic, and
 * the attempts of the same mock or test, compared only when they can be. `[result]` is the result's
 * opaque id; one this child doesn't have is a calm "not here" page, and an ended, unknown or foreign
 * link the non-disclosing "not available" (S22). Never questions, answers or working. Parent /
 * Guardian prototype only; see app/parent/layout.tsx for the production check.
 */
const ResultDetail =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/parent/child-results").then((module) => module.ResultDetail))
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
  return ResultDetail ? { title: "Results" } : {};
}

export default async function ParentChildResultPage({ params }: { params: Promise<{ child: string; result: string }> }) {
  const { child, result } = await params;
  if (!ResultDetail) notFound();
  return <ResultDetail linkId={decoded(child)} resultId={decoded(result)} />;
}
