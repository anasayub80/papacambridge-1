import { StudySettings } from "@/components/account/study-settings";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Study preferences" };

export default function StudySettingsPage() {
  return <StudySettings />;
}
