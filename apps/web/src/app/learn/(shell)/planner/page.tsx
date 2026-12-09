import { PlannedPage } from "@/components/learner/planned-page";
import { routes } from "@/lib/routes";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Study planner" };

/** Planned destination (Phase 1B.9): an honest placeholder, no fake plan. */
export default function LearnerPlannerPage() {
  return (
    <PlannedPage
      title="Study planner"
      lede="A weekly plan built from your subjects, exam dates and the time you have."
      phase="1B.9"
      plans={[
        "Ask for each subject's exam session and the hours you can study each week",
        "Suggest daily tasks across notes, past papers, MCQ practice and flashcards",
        "Let you tick tasks off and re-plan when you fall behind",
      ]}
      open="whether the planner is free or part of Pro"
      today={[
        { label: "Sample exam timetables", href: routes.timetables("caie") },
        { label: "My subjects", href: routes.learnSubjects() },
      ]}
    />
  );
}
