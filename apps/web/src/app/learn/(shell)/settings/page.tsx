import { SettingsPage } from "@/components/learner/account-pages";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Settings" };

export default function LearnerSettingsPage() {
  return <SettingsPage />;
}
