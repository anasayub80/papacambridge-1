import { ResetPasswordForm } from "@/components/auth/recovery-forms";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Choose a new password",
  description: "Prototype password reset. Nothing is stored or sent.",
  robots: { index: false, follow: false },
};

/** Prototype account screen (Phase 1A.7C): synthetic inputs only; nothing is sent or stored on a server. */
export default function ResetPasswordPage() {
  return (
    <div className="fs__page">
      <Suspense fallback={<div className="auth" aria-hidden="true" />}>
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}
