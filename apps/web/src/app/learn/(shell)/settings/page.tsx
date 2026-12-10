import { SettingsOverview } from "@/components/account/overview";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Settings" };

export default function LearnerSettingsPage() {
  return <SettingsOverview />;
}
