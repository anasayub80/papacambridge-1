import { Onboarding } from "@/components/learner/onboarding";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Welcome" };

/** First-time set-up (Phase 1B.1): board, qualification and subjects; skippable. */
export default function WelcomePage() {
  return (
    <div className="fs__page">
      <Suspense fallback={<div className="lwel" aria-hidden="true" />}>
        <Onboarding />
      </Suspense>
    </div>
  );
}
