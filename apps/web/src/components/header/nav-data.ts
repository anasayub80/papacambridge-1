import { getBoardBySlug, type BoardSlug } from "@/data/boards";
import { YEARLY_PAST_PAPER_COURSES } from "@/data/course-model";
import { getQualification } from "@/data/curriculum";
import { PRICING_PATH, STUDENT_PLAN, plansLabel } from "@/data/pricing";
import { routes } from "@/lib/routes";

/** `sub` is a muted line under the label. */
export type NavLink = { label: string; href: string; sub?: string };
/** A column: an optional heading (a link when `href` is set), its links and an "All …" link. */
export type NavGroup = { label?: string; href?: string; items: NavLink[]; more?: NavLink };
export type NavMenuId = "papers" | "predicted" | "courses" | "resources";
export type NavMenu = { id: NavMenuId; label: string; groups: NavGroup[] };

/**
 * The header's order (owner, 12 Dec 2026): four menus and Student Plans, a plain link to the
 * plans page (no menu: `/pricing` already shows the three plans, from `data/pricing.ts`).
 * The header and phone menu label it "Plans" and the last menu "Others" (owner, 12 Dec 2026:
 * shorter labels so the menus keep the reference header's type size); the rest of the site
 * still says Student Plans.
 */
export const NAV_ORDER = ["papers", "predicted", "courses", "plans", "resources"] as const;
export type NavEntryId = (typeof NAV_ORDER)[number];
export const STUDENT_PLANS_LINK = { id: "plans", label: "Plans", href: PRICING_PATH } as const;

/** The qualifications the owner listed under Predicted Papers, in their order (Cambridge's names). */
const PREDICTED_BOARD: BoardSlug = "caie";
const PREDICTED_QUALIFICATIONS = ["as-a-level", "o-level", "igcse"] as const;

/**
 * Destinations shared by the header menus and the phone menu: the owner's menus (12 Dec 2026),
 * in the owner's order with the owner's labels. Every item opens a real page, a real catalog
 * filter, or an honest "not available yet" page (`routes.notBuilt`). Others also keeps
 * the free resources and study packs the earlier Resources menu linked (owner, 12 Dec 2026:
 * nothing is removed from the header).
 *
 * `pastPapersHref` is where Yearly Past Papers starts: the board's levels, then the level's
 * subjects (`useBoardPastPapersHref`). Like Topical Past Papers, Revision Notes and Syllabus, a
 * subject chosen there opens that resource, never the subject page that asks for it again.
 */
export function navMenus(
  boardSlug: BoardSlug,
  boardCode: string,
  pastPapersHref: string = routes.boardPastPapers(boardSlug),
): NavMenu[] {
  return [
    {
      id: "papers",
      label: "Past Papers",
      groups: [
        {
          label: `Free · ${boardCode}`,
          items: [
            { label: "Yearly Past Papers", sub: "Question papers and mark schemes", href: pastPapersHref },
            // Topical past papers are free PDF sets of past-paper questions, not the interactive
            // topical questions of a plan or the printed packs sold separately.
            { label: "Topical Past Papers", sub: "Past-paper questions by topic", href: routes.boardTopical(boardSlug) },
          ],
        },
        {
          label: `With a ${STUDENT_PLAN}`,
          items: [
            { label: "Yearly Solved Past Papers", sub: plansLabel("yearly-papers"), href: routes.notBuilt("yearly-solved-papers") },
            { label: "Topical Solved Past Papers", sub: plansLabel("topical-papers"), href: routes.notBuilt("topical-solved-papers") },
            { label: "Mocks / Practice Papers", sub: plansLabel("mock-papers"), href: routes.notBuilt("mock-papers") },
          ],
        },
      ],
    },
    {
      id: "predicted",
      label: "Predicted Papers",
      groups: [
        {
          label: `Study packs · ${getBoardBySlug(PREDICTED_BOARD).code}`,
          items: PREDICTED_QUALIFICATIONS.map((slug) => ({
            label: getQualification(PREDICTED_BOARD, slug)?.name ?? slug,
            href: routes.products({ type: "predicted-papers", board: PREDICTED_BOARD, qualification: slug }),
          })),
          more: { label: "All predicted papers", href: routes.products({ type: "predicted-papers" }) },
        },
      ],
    },
    {
      id: "courses",
      label: "Courses",
      groups: [
        {
          items: [
            { label: "Full Syllabus Video Courses", href: routes.courses({ category: "full-syllabus" }) },
            { label: "Topical Past Papers Video Courses", href: routes.courses({ category: "topical-past-papers" }) },
            { label: "Yearly Past Papers Video Courses", href: routes.courses({ category: YEARLY_PAST_PAPER_COURSES }) },
          ],
          more: { label: "All courses", href: routes.courses() },
        },
      ],
    },
    {
      id: "resources",
      label: "Others",
      groups: [
        {
          label: `Exam information · ${boardCode}`,
          items: [
            { label: "Syllabus", href: routes.boardSyllabuses(boardSlug) },
            { label: "Timetable", href: routes.timetables(boardSlug) },
            { label: "Grade Thresholds", href: routes.notBuilt("grade-thresholds") },
            { label: "Exam Prep Guidance", href: routes.notBuilt("exam-prep-guidance") },
          ],
        },
        {
          label: `Free study resources · ${boardCode}`,
          items: [
            { label: "Revision Notes", sub: "Notes by topic", href: routes.boardNotes(boardSlug) },
            { label: "MCQ Practice", sub: "Solve multiple-choice papers online", href: routes.mcq() },
          ],
          more: { label: `All ${boardCode} resources`, href: routes.boardResources(boardSlug) },
        },
        {
          label: "Study packs · bought separately",
          items: [
            { label: "Solved Past Paper Packs", sub: "Printable", href: routes.products({ type: "solved-papers" }) },
            { label: "Topical and Practice Packs", sub: "Printable", href: routes.products({ type: "topical-papers" }) },
            { label: "Notes and Books", href: routes.products({ type: "notes-and-books" }) },
          ],
          more: { label: "All study packs", href: routes.products() },
        },
      ],
    },
  ];
}

/**
 * Which menu a public path belongs to, for the header's current state. Board routes split in two:
 * a board's past papers (its qualification, subject, past-paper and topical pages) belong to Past
 * Papers; its syllabuses, timetables, notes and resource library to Others. The study-pack
 * catalog belongs to no single menu, so nothing is underlined there.
 */
export type PublicSection = NavEntryId | null;
const BOARD_RESOURCES = new Set(["resources", "syllabuses", "revision-notes", "timetables"]);
const LEVEL_RESOURCES = new Set(["revision-notes", "syllabuses"]);
const SUBJECT_RESOURCES = new Set(["revision-notes", "syllabus"]);
const PREVIEW_SECTIONS: Readonly<Record<string, PublicSection>> = {
  "yearly-solved-papers": "papers",
  "topical-solved-papers": "papers",
  "mock-papers": "papers",
  "grade-thresholds": "resources",
  "exam-prep-guidance": "resources",
};

export function publicSection(pathname: string | null): PublicSection {
  if (!pathname) return null;
  const parts = pathname.split("/").filter(Boolean);
  const [root] = parts;
  if (root === "pricing" || root === "pro") return "plans";
  if (root === "courses") return "courses";
  if (root === "mcq") return "resources";
  if (root === "preview") return parts.length === 2 ? (PREVIEW_SECTIONS[parts[1]!] ?? null) : null;
  if (root !== "boards") return null;
  // /boards/{board}/{resource}
  if (parts.length >= 3 && BOARD_RESOURCES.has(parts[2]!)) return "resources";
  // /boards/{board}/{qualification}/{resource}: a level's notes or syllabuses
  if (parts.length === 4 && LEVEL_RESOURCES.has(parts[3]!)) return "resources";
  // /boards/{board}/{qualification}/{subject}/{resource}
  if (parts.length >= 5 && SUBJECT_RESOURCES.has(parts[4]!)) return "resources";
  return "papers";
}

export const SIGN_IN_HREF = routes.signIn();
