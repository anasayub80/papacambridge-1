import { SignInFlow } from "@/components/auth/sign-in-flow";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Prototype sign-in with example addresses only. No real accounts exist yet.",
  robots: { index: false, follow: false },
};

/** Prototype account screen: synthetic inputs only; nothing is sent, checked or stored on a server. */
export default function SignInPage() {
  return <SignInFlow />;
}
