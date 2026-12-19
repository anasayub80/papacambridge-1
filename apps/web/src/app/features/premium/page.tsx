import { overviewMetadata } from "@/components/features/feature-overview";
import type { Metadata } from "next";
import { OverviewPage } from "../overview-page";

/** The premium features: Student Plan benefits (owner brief, 19 Dec 2026, Phase 3). Static, public, server-rendered. */
export const metadata: Metadata = overviewMetadata("premium");

export default function PremiumFeaturesPage() {
  return <OverviewPage scope="premium" />;
}
