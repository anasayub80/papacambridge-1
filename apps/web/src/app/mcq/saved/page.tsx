import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { SavedQuestionList } from "@/components/mcq/collections";
import { mcqDirectory } from "@/data/mcq/topics";
import { routes } from "@/lib/routes";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Saved questions · multiple-choice practice",
  robots: { index: false },
};

export default function McqSavedPage() {
  return (
    <PageContainer>
      <PageIntro
        crumbs={[{ label: "Home", href: "/" }, { label: "Multiple-choice practice", href: routes.mcq() }, { label: "Saved questions" }]}
        title="Saved questions"
        description="Questions you bookmarked while solving, to practise again as a set."
      />
      <SavedQuestionList dir={mcqDirectory()} />
      <PrototypeNote />
    </PageContainer>
  );
}
