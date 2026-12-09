import { SignInForm } from "@/components/auth/sign-in-form";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Prototype sign-in with example addresses only. No real accounts exist yet.",
  robots: { index: false, follow: false },
};

/** Prototype account screen (Phase 1A.7C): synthetic inputs only; nothing is sent or stored on a server. */
export default function SignInPage() {
  return (
    <div className="fs__page">
      <Suspense fallback={<div className="auth" aria-hidden="true" />}>
        <SignInForm />
      </Suspense>
    </div>
  );
}
