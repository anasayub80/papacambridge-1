import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { CourseCatalog } from "@/components/courses/course-catalog";
import { COURSE_CATEGORIES, getCourseCategory, isCourseCategory } from "@/data/course-model";
import { currentCourseCatalogAddress } from "@/data/former-course-categories";
import { listNames } from "@/data/pricing";
import { routes } from "@/lib/routes";
import { Info } from "lucide-react";
import type { Metadata } from "next";
import { permanentRedirect, redirect } from "next/navigation";

/** The three categories by their names, in the owner's order. */
const CATEGORY_NAMES = listNames(COURSE_CATEGORIES.map((category) => category.title));
const DESCRIPTION = `Sample catalog of ${CATEGORY_NAMES}, by board, qualification and subject.`;

/**
 * One canonical URL per category (`/courses?category=full-syllabus`), whatever filters or search
 * were added, titled by the category's name. The launch `noindex` (root layout) still applies.
 */
export async function generateMetadata({ searchParams }: PageProps<"/courses">): Promise<Metadata> {
  const { category } = await searchParams;
  return isCourseCategory(category)
    ? {
        title: `${getCourseCategory(category).title} · Courses`,
        description: `${getCourseCategory(category).description} ${DESCRIPTION}`,
        alternates: { canonical: routes.courses({ category }) },
      }
    : { title: "Courses", description: DESCRIPTION, alternates: { canonical: routes.courses() } };
}

/**
 * Rendered per request, so a shared or refreshed filtered URL arrives filtered. Addresses from
 * before the owner's three categories (owner brief, 17 Dec 2026) move on, filters kept: a renamed
 * category for good (308), a Crash Courses address to every course for now (307).
 */
export default async function CoursesPage({ searchParams }: PageProps<"/courses">) {
  const moved = currentCourseCatalogAddress(await searchParams);
  if (moved) (moved.permanent ? permanentRedirect : redirect)(moved.href);
  return (
    <PageContainer>
      <PageIntro
        crumbs={[{ label: "Home", href: "/" }, { label: "Courses" }]}
        eyebrow="Courses"
        title="Video courses"
        description={`${CATEGORY_NAMES} for your board and subject.`}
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
