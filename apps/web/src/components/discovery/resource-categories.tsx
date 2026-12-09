import type { BoardSlug } from "@/data/boards";
import type { BoardTerms, ResourceCategoryId, Subject } from "@/data/curriculum";
import { hasPastPapers } from "@/data/past-papers";
import { coursesForSubject } from "@/data/course-list";
import { hasTopicalPapers } from "@/data/topics";
import { subjectCoursesHref } from "@/lib/course-links";
import { routes } from "@/lib/routes";
import {
  BookOpenText,
  ChevronRight,
  FileText,
  GraduationCap,
  ListTree,
  Package,
  ScrollText,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";

interface CategoryEntry {
  id: ResourceCategoryId;
  label: string;
  description: string;
  href: string;
  Icon: LucideIcon;
}

/** Only the categories that apply to this subject, in a fixed order. */
export function getSubjectCategories(
  board: BoardSlug,
  subject: Subject,
  terms: BoardTerms,
): CategoryEntry[] {
  const resourceHref = (id: ResourceCategoryId) =>
    routes.subjectResource(board, subject.qualificationSlug, subject.slug, id);
  const courses = coursesForSubject(subject);
  const coursesHref = subjectCoursesHref(subject);
  const entries: CategoryEntry[] = [];

  for (const id of subject.resources) {
    switch (id) {
      case "yearly-papers":
        entries.push({
          id,
          label: "Yearly past papers",
          description: "Question papers and mark schemes, listed by year and exam series.",
          href: hasPastPapers(subject)
            ? routes.pastPapers(board, subject.qualificationSlug, subject.slug)
            : resourceHref(id),
          Icon: FileText,
        });
        break;
      case "topical-papers":
        entries.push({
          id,
          label: "Topical past papers",
          description: "Past questions grouped by topic, for focused practice.",
          href: hasTopicalPapers(subject)
            ? routes.topical(board, subject.qualificationSlug, subject.slug)
            : resourceHref(id),
          Icon: ListTree,
        });
        break;
      case "revision-notes":
        entries.push({
          id,
          label: "Revision notes",
          description: `Concise notes that follow the ${terms.syllabusTerm.toLowerCase()} topic by topic.`,
          href: routes.notes(board, subject.qualificationSlug, subject.slug),
          Icon: BookOpenText,
        });
        break;
      case "study-packs":
        entries.push({
          id,
          label: "Study packs",
          description: "Paper and note packs for this subject, from the study pack catalogue.",
          href: routes.products({ board, q: subject.code ?? subject.name }),
          Icon: Package,
        });
        break;
      case "syllabus":
        entries.push({
          id,
          label: terms.syllabusTerm,
          description: "What the subject covers and how it is assessed.",
          href: routes.syllabus(board, subject.qualificationSlug, subject.slug),
          Icon: ScrollText,
        });
        break;
      case "courses":
        break;
    }
  }

  // Courses appear only where a sample course exists for this subject.
  const [first] = courses;
  if (first && coursesHref) {
    const entry: CategoryEntry = {
      id: "courses",
      label: courses.length === 1 ? "Course" : "Courses",
      description: courses.length === 1 ? first.title : `${courses.length} sample video courses for this subject.`,
      href: coursesHref,
      Icon: GraduationCap,
    };
    // Keep the fixed display order: courses follow revision notes.
    const index = entries.findIndex((e) => e.id === "study-packs" || e.id === "syllabus");
    entries.splice(index === -1 ? entries.length : index, 0, entry);
  }

  return entries;
}

export function ResourceCategoryList({ entries }: { entries: readonly CategoryEntry[] }) {
  return (
    <ul className="cards cards--3">
      {entries.map(({ id, label, description, href, Icon }) => (
        <li key={id}>
          <Link href={href} className="card-link card-link--res">
            <span className="card-link__top">
              <Icon className="card-link__ic" width={28} height={28} strokeWidth={1.7} aria-hidden="true" />
              <ChevronRight className="card-link__go" width={20} height={20} strokeWidth={2} aria-hidden="true" />
            </span>
            <span className="card-link__txt">
              <span className="card-link__title">{label}</span>
              <span className="card-link__desc">{description}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
