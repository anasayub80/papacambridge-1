import { AccountLayout } from "@/components/account/account-layout";
import type { ReactNode } from "react";
import "../../account.css";

/**
 * Settings and account (Phase 1B.10): the settings column beside each section, inside the learner
 * shell. Pages here load no question bank, PDF engine, video player or assistant.
 */
export default function SettingsLayout({ children }: { children: ReactNode }) {
  return <AccountLayout>{children}</AccountLayout>;
}
