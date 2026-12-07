import type { BoardSlug } from "@/data/boards";
import type { BoardTerms, ResourceCategoryId, Subject } from "@/data/curriculum";
import { SYNTHETIC_SEARCH_ITEMS, type SearchableItem } from "@/data/synthetic-catalog";
import { routes } from "@/lib/routes";
import {
  BookOpenText,
  FileText,
  GraduationCap,
  ListTree,
  Package,
  ScrollText,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { ROW_ITEM, ROW_LINK, ROW_LIST, RowArrow } from "./rows";

interface CategoryEntry {
  id: ResourceCategoryId;
  label: string;
  description: string;
  href: string;
  Icon: LucideIcon;
}

/** Sample courses linked to a subject by board and code. */
export function getCoursesForSubject(subject: Subject): SearchableItem[] {
  if (!subject.code) return [];
  return SYNTHETIC_SEARCH_ITEMS.filter(
    (item) =>
      item.kind === "course" &&
      item.boardSlug === subject.boardSlug &&
      item.syllabusCode === subject.code,
  );
}

/** Only the categories that apply to this subject, in a fixed order. */
export function getSubjectCategories(
  board: BoardSlug,
  subject: Subject,
  terms: BoardTerms,
): CategoryEntry[] {
  const resourceHref = (id: ResourceCategoryId) =>
    routes.subjectResource(board, subject.qualificationSlug, subject.slug, id);
  const courses = getCoursesForSubject(subject);
  const entries: CategoryEntry[] = [];

  for (const id of subject.resources) {
    switch (id) {
      case "yearly-papers":
        entries.push({
          id,
          label: "Yearly past papers",
          description: "Question papers and mark schemes, listed by year and exam series.",
          href: resourceHref(id),
          Icon: FileText,
        });
        break;
      case "topical-papers":
        entries.push({
          id,
          label: "Topical past papers",
          description: "Past questions grouped by topic, for focused practice.",
          href: resourceHref(id),
          Icon: ListTree,
        });
        break;
      case "revision-notes":
        entries.push({
          id,
          label: "Revision notes",
          description: `Concise notes that follow the ${terms.syllabusTerm.toLowerCase()} topic by topic.`,
          href: resourceHref(id),
          Icon: BookOpenText,
        });
        break;
      case "study-packs":
        entries.push({
          id,
          label: "Study packs",
          description: "Downloadable topic packs for revision away from the screen.",
          href: resourceHref(id),
          Icon: Package,
        });
        break;
      case "syllabus":
        entries.push({
          id,
          label: terms.syllabusTerm,
          description: "What the subject covers and how it is assessed.",
          href: resourceHref(id),
          Icon: ScrollText,
        });
        break;
      case "courses":
        break;
    }
  }

  // Courses appear only where a sample course exists for this subject.
  if (courses.length > 0) {
    const [first] = courses;
    const entry: CategoryEntry = {
      id: "courses",
      label: courses.length === 1 ? "Course" : "Courses",
      description:
        courses.length === 1 && first
          ? first.title
          : `${courses.length} video courses for this subject.`,
      href: courses.length === 1 && first ? first.href : resourceHref("courses"),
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
    <ul className={`${ROW_LIST} sm:grid-cols-2 sm:gap-x-10`}>
      {entries.map(({ id, label, description, href, Icon }) => (
        <li key={id} className={ROW_ITEM}>
          <Link href={href} className={`${ROW_LINK} items-start py-5`}>
            <Icon className="mt-0.5 h-5 w-5 shrink-0 text-accent-text" strokeWidth={1.75} aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block text-[16px] font-semibold text-text">{label}</span>
              <span className="mt-1 block text-[14px] leading-relaxed text-muted">{description}</span>
            </span>
            <span className="mt-1">
              <RowArrow />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
