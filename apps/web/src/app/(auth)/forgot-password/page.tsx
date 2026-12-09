import { ForgotPasswordFlow } from "@/components/auth/recovery-flows";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Reset your password",
  description: "Prototype password recovery. No email is sent.",
  robots: { index: false, follow: false },
};

/** Prototype account screen: synthetic inputs only; nothing is sent or stored on a server. */
export default function ForgotPasswordPage() {
  return <ForgotPasswordFlow />;
}
