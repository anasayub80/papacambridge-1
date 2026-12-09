import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { AttemptHistory } from "@/components/mcq/collections";
import { mcqDirectory } from "@/data/mcq/topics";
import { routes } from "@/lib/routes";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Your attempts · multiple-choice practice",
  robots: { index: false },
};

export default function McqHistoryPage() {
  return (
    <PageContainer>
      <PageIntro
        crumbs={[{ label: "Home", href: "/" }, { label: "Multiple-choice practice", href: routes.mcq() }, { label: "Your attempts" }]}
        title="Your attempts"
        description="Resume unfinished papers and sets, or look back at results and answers."
      />
      <AttemptHistory dir={mcqDirectory()} />
      <PrototypeNote />
    </PageContainer>
  );
}
