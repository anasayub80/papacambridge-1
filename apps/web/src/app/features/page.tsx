import { overviewMetadata } from "@/components/features/feature-overview";
import type { Metadata } from "next";
import { OverviewPage } from "./overview-page";

/** Every feature: the overview of PapaCambridge's tools (owner brief, 19 Dec 2026, Phase 3). Static, public, server-rendered. */
export const metadata: Metadata = overviewMetadata("all");

export default function FeaturesPage() {
  return <OverviewPage scope="all" />;
}
