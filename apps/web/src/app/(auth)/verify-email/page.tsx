import { VerifyEmailFlow } from "@/components/auth/recovery-flows";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Verify your email",
  description: "Prototype email verification. No email is sent.",
  robots: { index: false, follow: false },
};

/** Prototype account screen: synthetic inputs only; nothing is sent or stored on a server. */
export default function VerifyEmailPage() {
  return <VerifyEmailFlow />;
}
