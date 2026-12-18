import { isBoardSlug } from "@/data/boards";
import { LEGACY_COURSE_SLUGS } from "@/data/course-list";
import { isCourseCategory } from "@/data/course-model";
import { FORMER_COURSE_CATEGORY_IDS } from "@/data/former-course-categories";
import { getSubject } from "@/data/curriculum";
import { PRICING_PATH } from "@/data/pricing";
import { readSection } from "@/data/resource-catalog";
import { TOPICAL_SOLVED_ID, YEARLY_SOLVED_ID } from "@/data/solved-past-papers";
import { hasSyllabusPage } from "@/data/topics";
import { subjectCoursesHref } from "./course-links";
import { routes } from "./routes";
import { topicalPapersHref } from "./topical-papers";

/** Placeholder links that earlier prototype pages handed out for products, before 1A.4. */
const LEGACY_PRODUCTS: Readonly<Record<string, string>> = {
  "igcse-math-0580-topical-solved": "caie-igcse-mathematics-0580-topical-papers",
  "igcse-physics-0625-predicted": "caie-igcse-physics-0625-predicted-papers",
};

/**
 * Where a `/preview/...` placeholder URL lives now that Phase 1A.4 or 1A.5 built the page, or null
 * when it is still a placeholder (subject sections without sample data). Keeps old links, bookmarks and history working.
 */
export function previewRedirect(segments: readonly string[]): string | null {
  const [first, second, third, fourth, fifth] = segments;
  // The Pro pass page is retired; its placeholder goes straight to the Student Plans (D1).
  if (segments.length === 1 && first === "pro") return PRICING_PATH;
  if (segments.length === 1 && first === "sign-in") return routes.signIn();
  // Phase 1A.7 built the help centre, about page and draft policy layouts.
  if (segments.length === 1 && first === "support") return routes.help();
  if (segments.length === 2 && first === "company" && second === "about") return routes.about();
  if (segments.length === 2 && first === "legal") {
    if (second === "terms" || second === "privacy" || second === "cookies") return routes.legal(second);
    if (second === "refunds" || second === "refund") return routes.legal("refunds");
  }
  // Header items without a page until the unified catalogue (owner brief, 14 Dec 2026): now their own
  // categories (Yearly and Topical Solved Past Papers, owner brief 18 Dec 2026).
  if (segments.length === 1 && (first === YEARLY_SOLVED_ID || first === TOPICAL_SOLVED_ID)) return routes.products({ type: first });
  if (segments.length === 1 && first === "mock-papers") return routes.products({ type: "practice-papers" });
  if (first === "products") {
    if (segments.length === 1) return routes.products();
    // A category, by today's id or an earlier one (Compiled's, Solved Past Papers').
    const section = segments.length === 2 ? readSection(second) : undefined;
    if (section) return routes.products({ type: section });
    if (segments.length === 2 && second && LEGACY_PRODUCTS[second]) return routes.product(LEGACY_PRODUCTS[second]);
    return null;
  }
  if (first === "courses") {
    if (segments.length === 1) return routes.courses();
    if (segments.length === 2 && isCourseCategory(second)) return routes.courses({ category: second });
    // A category from before the owner's three (17 Dec 2026): today's, or every course where it has none.
    if (segments.length === 2 && second && Object.hasOwn(FORMER_COURSE_CATEGORY_IDS, second)) {
      const next = FORMER_COURSE_CATEGORY_IDS[second];
      return next ? routes.courses({ category: next }) : routes.courses();
    }
    if (segments.length === 2 && second && LEGACY_COURSE_SLUGS[second]) return routes.course(LEGACY_COURSE_SLUGS[second]);
    return null;
  }
  if (first === "resources" && second === "timetables" && segments.length === 2) return routes.timetables("caie");
  if (first !== "boards" || !isBoardSlug(second)) return null;

  // /preview/boards/<board>/<library page>
  if (segments.length === 3) {
    switch (third) {
      case "syllabuses":
        return routes.boardSyllabuses(second);
      // No standalone Revision Notes section (owner brief, 14 Dec 2026): an old notes link opens the
      // board's study library, where the section was listed, never the Revision Notes product.
      case "notes":
      case "revision-notes":
        return routes.boardResources(second);
      case "timetables":
        return routes.timetables(second);
      case "resources":
        return routes.boardResources(second);
      case "past-papers":
        return routes.boardPastPapers(second);
      default:
        return null;
    }
  }

  // /preview/boards/<board>/<qualification>/<subject>/<category>
  if (segments.length === 5 && third && fourth) {
    const subject = getSubject(second, third, fourth);
    if (!subject) return null;
    // No free topical papers (owner, 18 Dec 2026): the subject's Topical Past Papers product.
    if (fifth === "topical-papers") return topicalPapersHref(second, third, fourth);
    // An old subject notes link opens the subject's page, where its resources are listed.
    if (fifth === "revision-notes") return routes.subject(second, third, fourth);
    if (fifth === "syllabus" && hasSyllabusPage(subject)) return routes.syllabus(second, third, fourth);
    if (fifth === "study-packs") return routes.products({ board: second, q: subject.code ?? subject.name });
    if (fifth === "courses") return subjectCoursesHref(subject) ?? routes.courses({ board: second });
  }
  return null;
}
