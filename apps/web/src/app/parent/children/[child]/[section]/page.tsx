import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";

/*
 * A child's sections that later subphases build (Progress and Activity 1D.4, Results and Reports
 * 1D.5): an honest "planned" page each. The segments match `PLANNED_SECTION_IDS` in
 * components/parent/nav-config.ts (a test keeps them in step); a built section gets its own folder,
 * which takes precedence over this route. Any other segment is the portal's 404. Parent / Guardian
 * prototype only; see app/parent/layout.tsx for the production check.
 */
const SECTIONS = ["progress", "results", "activity", "reports"] as const;
type SectionId = (typeof SECTIONS)[number];

const PlannedChildSection =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/parent/planned-page").then((module) => module.PlannedChildSection))
    : null;

const isSection = (value: string): value is SectionId => (SECTIONS as readonly string[]).includes(value);

const LABELS: Record<SectionId, string> = { progress: "Progress", results: "Results", activity: "Activity", reports: "Reports" };

/** The link id from the address; a malformed one is simply an unknown link. */
function linkIdFrom(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ section: string }> }): Promise<Metadata> {
  const { section } = await params;
  return PlannedChildSection && isSection(section) ? { title: LABELS[section] } : {};
}

export default async function ParentChildSectionPage({ params }: { params: Promise<{ child: string; section: string }> }) {
  const { child, section } = await params;
  if (!PlannedChildSection || !isSection(section)) notFound();
  return <PlannedChildSection linkId={linkIdFrom(child)} section={section} />;
}
