import { SignUpForm } from "@/components/auth/sign-up-form";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Create an account",
  description: "Prototype sign-up with example addresses only. Nothing is stored on a server.",
  robots: { index: false, follow: false },
};

/** Prototype account screen (Phase 1A.7C): synthetic inputs only; nothing is sent or stored on a server. */
export default function SignUpPage() {
  return (
    <div className="fs__page">
      <Suspense fallback={<div className="auth" aria-hidden="true" />}>
        <SignUpForm />
      </Suspense>
    </div>
  );
}
