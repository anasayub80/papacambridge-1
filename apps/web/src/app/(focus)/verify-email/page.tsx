import { VerifyEmailPanel } from "@/components/auth/recovery-forms";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Verify your email",
  description: "Prototype email verification. No email is sent.",
  robots: { index: false, follow: false },
};

/** Prototype account screen (Phase 1A.7C): synthetic inputs only; nothing is sent or stored on a server. */
export default function VerifyEmailPage() {
  return (
    <div className="fs__page">
      <Suspense fallback={<div className="auth" aria-hidden="true" />}>
        <VerifyEmailPanel />
      </Suspense>
    </div>
  );
}
