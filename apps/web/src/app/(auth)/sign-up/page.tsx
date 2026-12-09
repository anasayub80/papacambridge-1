import { SignUpFlow } from "@/components/auth/sign-up-flow";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create an account",
  description: "Prototype sign-up with example addresses only. Nothing is stored on a server.",
  robots: { index: false, follow: false },
};

/** Prototype account screen: synthetic inputs only; nothing is sent, checked or stored on a server. */
export default function SignUpPage() {
  return <SignUpFlow />;
}
