import { BoardList } from "@/components/discovery/board-list";
import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Exam boards",
  description: "Choose an exam board to browse its qualifications and subjects.",
};

export default function BoardsPage() {
  return (
    <PageContainer>
      <PageIntro
        crumbs={[{ label: "Home", href: "/" }, { label: "Exam boards" }]}
        title="Exam boards"
        description="Choose your board to browse its qualifications and subjects. Your choice is remembered on this device, so you only pick it once."
      />
      <BoardList />
      <PrototypeNote />
    </PageContainer>
  );
}
