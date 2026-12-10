import { PrivacySettings } from "@/components/account/privacy";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy and data" };

export default function PrivacyPage() {
  return <PrivacySettings />;
}
