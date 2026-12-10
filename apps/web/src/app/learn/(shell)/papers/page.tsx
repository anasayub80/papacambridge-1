import { PapersHub } from "@/components/learner/hubs";
import { getAllSubjects } from "@/data/curriculum";
import { hasPastPapers } from "@/data/past-papers";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Past papers" };

/** Which qualifications have past papers is worked out here, so the page never loads the paper index. */
export default function LearnerPapersPage() {
  const qualifications = [...new Set(getAllSubjects().filter(hasPastPapers).map((subject) => `${subject.boardSlug}/${subject.qualificationSlug}`))];
  return <PapersHub paperQualifications={qualifications} />;
}
