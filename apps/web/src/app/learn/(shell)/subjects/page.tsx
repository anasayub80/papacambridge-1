import { SubjectsPage } from "@/components/learner/subjects-page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "My subjects" };

export default function LearnerSubjectsPage() {
  return <SubjectsPage />;
}
