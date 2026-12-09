import { PlannedPage } from "@/components/learner/planned-page";
import { routes } from "@/lib/routes";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "My progress" };

/** Planned destination (Phase 1B.9): no invented charts or scores. */
export default function LearnerProgressPage() {
  return (
    <PlannedPage
      title="My progress"
      lede="What you've read, answered and watched, and which topics need more work."
      phase="1B.9"
      plans={[
        "Show a score per topic from MCQ, topic-question and mock-exam answers, once there are enough answers",
        "Sort topics weakest first and link each one to its notes and questions",
        "Keep completion (what you've done) separate from mastery (how well)",
      ]}
      open="whether strengths and weaknesses is free or part of Pro, and the minimum number of answers before a score shows"
      today={[
        { label: "My subjects", href: routes.learnSubjects() },
        { label: "My Library: recent activity", href: routes.learnLibrary("recent") },
      ]}
    />
  );
}
