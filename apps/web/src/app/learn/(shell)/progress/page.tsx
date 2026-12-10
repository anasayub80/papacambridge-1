import { ContentSkeleton } from "@/components/learner/session-gate";
import { ProgressPage } from "@/components/progress/progress-page";
import type { Metadata } from "next";
import { Suspense } from "react";
import "../../progress.css";

export const metadata: Metadata = { title: "My progress" };

/**
 * My Progress (Phase 1B.9): overview, strengths and weaknesses, and the Mistakes Center, worked out
 * in the browser from this tab's records and the static progress catalog (`/learn/progress-catalog`).
 */
export default function LearnerProgressPage() {
  return (
    <Suspense fallback={<ContentSkeleton label="Loading your progress" />}>
      <ProgressPage />
    </Suspense>
  );
}
