import type { BoardSlug } from "@/data/boards";
import type { BoardTerms, ResourceCategoryId, Subject } from "@/data/curriculum";
import { hasPastPapers } from "@/data/past-papers";
import { coursesForSubject } from "@/data/course-list";
import { courseCategoryName } from "@/data/course-model";
import { getProduct } from "@/data/products";
import { TOPICAL_SOLVED_ID, YEARLY_SOLVED_ID, type SolvedProductId } from "@/data/solved-past-papers";
import { subjectCoursesHref } from "@/lib/course-links";
import { routes } from "@/lib/routes";
import { topicalPapersHref } from "@/lib/topical-papers";
import {
  ChevronRight,
  FileText,
  GraduationCap,
  ListTree,
  Package,
  PenLine,
  ScrollText,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";

interface CategoryEntry {
  id: ResourceCategoryId | SolvedProductId;
  label: string;
  description: string;
  href: string;
  Icon: LucideIcon;
}

/**
 * Only the categories that apply to this subject, in a fixed order: the three resource categories
 * first (Past Papers, Yearly and Topical Solved Past Papers, Topical Past Papers; owner briefs, 14 and
 * 18 Dec 2026), then courses, all of the subject's products and the syllabus. There is no Revision Notes
 * resource category (owner brief, 14 Dec 2026); notes are sold as the Revision Notes product, under All products. Each
 * solved category is the subject's product page, where the catalogue has one.
 */
export function getSubjectCategories(
  board: BoardSlug,
  subject: Subject,
  terms: BoardTerms,
): CategoryEntry[] {
  const resourceHref = (id: ResourceCategoryId) =>
    routes.subjectResource(board, subject.qualificationSlug, subject.slug, id);
  const courses = coursesForSubject(subject);
  const solvedProduct = (id: SolvedProductId) => getProduct(`${board}-${subject.qualificationSlug}-${subject.slug}-${id}`);
  const solved = [
    { id: YEARLY_SOLVED_ID, label: "Yearly solved past papers", description: "Step-by-step solutions to whole past papers, year by year.", product: solvedProduct(YEARLY_SOLVED_ID) },
    { id: TOPICAL_SOLVED_ID, label: "Topical solved past papers", description: "Step-by-step solutions to past-paper questions, grouped by topic.", product: solvedProduct(TOPICAL_SOLVED_ID) },
  ] as const;
  const coursesHref = subjectCoursesHref(subject);
  const entries: CategoryEntry[] = [];

  for (const id of subject.resources) {
    switch (id) {
      case "yearly-papers":
        entries.push({
          id,
          label: "Past papers",
          description: "Question papers and mark schemes, listed by year and exam series.",
          href: hasPastPapers(subject)
            ? routes.pastPapers(board, subject.qualificationSlug, subject.slug)
            : resourceHref(id),
          Icon: FileText,
        });
        for (const { id: solvedId, label, description, product } of solved) {
          if (product) entries.push({ id: solvedId, label, description, href: routes.product(product.slug), Icon: PenLine });
        }
        break;
      case "topical-papers":
        // Sold only as the product (owner, 18 Dec 2026): the subject's product page, or the category's products.
        entries.push({
          id,
          label: "Topical past papers",
          description: "Past questions grouped by topic, for focused practice.",
          href: topicalPapersHref(board, subject.qualificationSlug, subject.slug),
          Icon: ListTree,
        });
        break;
      case "study-packs":
        entries.push({
          id,
          label: "All products",
          description: "Every paper and note product for this subject, by category.",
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
      // One course: its category's name (the title is the subject's own, already on the page).
      description: courses.length === 1 ? courseCategoryName(first.category) : `${courses.length} sample video courses for this subject.`,
      href: coursesHref,
      Icon: GraduationCap,
    };
    // Keep the fixed display order: courses come before the products and the syllabus.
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
