import { overviewMetadata } from "@/components/features/feature-overview";
import type { Metadata } from "next";
import { OverviewPage } from "../overview-page";

/** The free features (owner brief, 19 Dec 2026, Phase 3). Static, public, server-rendered. */
export const metadata: Metadata = overviewMetadata("free");

export default function FreeFeaturesOverviewPage() {
  return <OverviewPage scope="free" />;
}
