import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";

/*
 * One subject's progress for one child (S9, Phase 1D.4): topics by practice category with their
 * evidence by marking source, a topic filter, and course and resource completion. `[subject]` is the
 * subject's name and code ("mathematics-0580"), which a linked guardian always sees; one the child
 * doesn't take is a calm "not one of their subjects" page, and an ended, unknown or foreign link the
 * non-disclosing "not available" (S22). Parent / Guardian prototype only; see app/parent/layout.tsx.
 */
const SubjectProgress =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/parent/child-progress").then((module) => module.SubjectProgress))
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
  return SubjectProgress ? { title: "Progress" } : {};
}

export default async function ParentChildSubjectPage({ params }: { params: Promise<{ child: string; subject: string }> }) {
  const { child, subject } = await params;
  if (!SubjectProgress) notFound();
  return <SubjectProgress linkId={decoded(child)} subject={decoded(subject)} />;
}
