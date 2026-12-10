import { AppearanceSettings } from "@/components/account/appearance";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Appearance" };

export default function AppearancePage() {
  return <AppearanceSettings />;
}
