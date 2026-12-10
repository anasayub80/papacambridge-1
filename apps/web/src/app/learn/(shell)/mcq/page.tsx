import { McqHub } from "@/components/learner/hubs";
import { MCQ_SUBJECTS } from "@/data/mcq/registry";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "MCQ practice" };

export default function LearnerMcqPage() {
  return <McqHub mcqSubjects={MCQ_SUBJECTS.map((rule) => rule.subjectKey)} />;
}
