import { ResetPasswordFlow } from "@/components/auth/recovery-flows";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Choose a new password",
  description: "Prototype password reset. Nothing is stored or sent.",
  robots: { index: false, follow: false },
};

/** Prototype account screen: synthetic inputs only; nothing is sent or stored on a server. */
export default function ResetPasswordPage() {
  return <ResetPasswordFlow />;
}
