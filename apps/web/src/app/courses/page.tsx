import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { CourseCatalog } from "@/components/courses/course-catalog";
import { Info } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Courses",
  description: "Sample catalog of past-paper solving courses and crash courses, by board, qualification and subject.",
};

/** Rendered per request, so a shared or refreshed filtered URL arrives filtered. */
export default async function CoursesPage({ searchParams }: PageProps<"/courses">) {
  await searchParams;
  return (
    <PageContainer>
      <PageIntro
        crumbs={[{ label: "Home", href: "/" }, { label: "Courses" }]}
        eyebrow="Courses"
        title="Video courses"
        description="Courses that work through past papers, or recap the main topics before the exam, for your board and subject."
      />
      <p className="note tt-warn">
        <Info width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
        <span>
          <span className="tag tag--amber">Sample courses</span> These courses are examples for design review. Which
          courses exist, who teaches them, prices and access are not decided, and no course can be bought yet.
        </span>
      </p>
      <CourseCatalog />
      <PrototypeNote>
        Prototype: courses, lessons and durations are sample data. They are not PapaCambridge&rsquo;s course list.
      </PrototypeNote>
    </PageContainer>
  );
}
