import { PlannerPage } from "@/components/planner/planner-page";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ContentSkeleton } from "@/components/learner/session-gate";
import "../../progress.css";

export const metadata: Metadata = { title: "Study planner" };

/** The study planner (Phase 1B.9E/F): set-up steps, then a weekly plan built from the student's own records. */
export default function LearnerPlannerPage() {
  return (
    <Suspense fallback={<ContentSkeleton label="Loading your study plan" />}>
      <PlannerPage />
    </Suspense>
  );
}
