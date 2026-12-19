import { DemoConfirmation, type SolvedProductLink } from "@/components/checkout/demo-confirmation";
import { PlanConfirmationPreview } from "@/components/checkout/plan-access-preview";
import { listRevisionNotesBySubject } from "@/lib/revision-notes/store";
import { routes } from "@/lib/routes";
import { listSolvedPapersBySubject } from "@/lib/yearly-solved-papers/store";
import type { Metadata } from "next";
// A plan demo's access preview draws My Library's own cards (fixture environment, 16 Dec 2026).
import "../../../learn/library.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Demo order confirmation",
  description: "What an order confirmation could look like. Demo only: nothing was ordered or charged.",
  robots: { index: false, follow: false },
};

export default function ConfirmationPage() {
  const solvedProducts: Record<string, SolvedProductLink> = {};
  for (const group of listSolvedPapersBySubject()) {
    const first = group.papers[0];
    solvedProducts[group.productSlug] = {
      title: `${group.subjectName} ${group.syllabusCode}`,
      count: group.papers.length,
      listHref: group.listHref,
      solveHref: first
        ? routes.paperAnswer(first.boardSlug, first.qualificationSlug, first.subjectSlug, first.paperSlug)
        : group.listHref,
    };
  }
  for (const group of listRevisionNotesBySubject()) {
    const first = group.topics[0];
    if (!first) continue;
    solvedProducts[group.productSlug] = {
      title: `${group.subjectName} ${group.syllabusCode} Revision Notes`,
      count: group.topics.length,
      listHref: first.href,
      solveHref: first.cheatSheetHref ?? first.href,
    };
  }
  return (
    <div className="wrap fs__page">
      <DemoConfirmation solvedProducts={solvedProducts} />
      <PlanConfirmationPreview />
    </div>
  );
}
