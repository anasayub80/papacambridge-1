import { EXAM_BOARDS, type BoardSlug } from "@/data/boards";
import { getQualifications } from "@/data/curriculum";
import { routes } from "@/lib/routes";

export type NavLink = { label: string; href: string; sub?: string };
/** A column: an optional heading (a link for a board), its links, and an optional "All …" link. */
export type NavGroup = { label?: string; href?: string; items: NavLink[]; more?: NavLink };
export type NavMenu = { id: "boards" | "resources"; label: string; groups: NavGroup[]; more?: NavLink };

/**
 * Destinations shared by the header menus and the phone menu (1B.11E): two compact menus.
 * Exam Boards lists every board's qualifications as links; Resources keeps the free study
 * resources for the chosen board apart from the separately sold study packs and courses
 * (owner decision Q3-A, 10 Dec 2026: the Courses menu is folded in here).
 */
export function navMenus(boardSlug: BoardSlug, boardCode: string): NavMenu[] {
  return [
    {
      id: "boards",
      label: "Exam Boards",
      groups: EXAM_BOARDS.map((board) => ({
        label: board.code,
        href: routes.board(board.slug),
        items: getQualifications(board.slug).map((qualification) => ({
          label: qualification.name,
          href: routes.qualification(board.slug, qualification.slug),
        })),
      })),
      more: { label: "All exam boards", href: routes.boards() },
    },
    {
      id: "resources",
      label: "Resources",
      groups: [
        {
          label: `Study resources · ${boardCode}`,
          items: [
            { label: "Revision notes", sub: "Notes by topic", href: routes.boardNotes(boardSlug) },
            // Topical past papers are PDF sets of past-paper questions, not the interactive
            // topical questions in the learner area or the printed packs sold separately.
            { label: "Topical past papers", sub: "Past-paper questions sorted by topic", href: routes.boardTopical(boardSlug) },
            { label: "MCQ practice", sub: "Solve multiple-choice papers online", href: routes.mcq() },
            { label: "Syllabuses", href: routes.boardSyllabuses(boardSlug) },
            { label: "Exam timetables", href: routes.timetables(boardSlug) },
          ],
          more: { label: `All ${boardCode} resources`, href: routes.boardResources(boardSlug) },
        },
        {
          label: "Study packs and courses",
          items: [
            { label: "Courses", sub: "Past-paper solving and crash courses", href: routes.courses() },
            { label: "Predicted papers", href: routes.products({ type: "predicted-papers" }) },
            { label: "Solved past papers", href: routes.products({ type: "solved-papers" }) },
            { label: "Topical and practice packs", sub: "Bought separately · printable", href: routes.products({ type: "topical-papers" }) },
            { label: "Notes and books", href: routes.products({ type: "notes-and-books" }) },
          ],
          more: { label: "All study packs", href: routes.products() },
        },
      ],
    },
  ];
}

/**
 * Which top-level section a public path belongs to, for the header's current state. Board
 * routes split in two: a board's study resources (notes, topical papers, syllabuses,
 * timetables, its resource library) belong to Resources; its qualification, subject and
 * past-paper pages to Past Papers. MCQ, courses and study packs are Resources too.
 */
export type PublicSection = "boards" | "papers" | "resources" | "pro" | null;
const BOARD_RESOURCES = new Set(["resources", "syllabuses", "revision-notes", "topical-papers", "timetables"]);
const SUBJECT_RESOURCES = new Set(["topical-papers", "revision-notes", "syllabus"]);

export function publicSection(pathname: string | null): PublicSection {
  if (!pathname) return null;
  const parts = pathname.split("/").filter(Boolean);
  const [root] = parts;
  if (root === "pro") return "pro";
  if (root === "mcq" || root === "courses" || root === "products") return "resources";
  if (root !== "boards") return null;
  if (parts.length === 1) return "boards";
  // /boards/{board}/{resource}
  if (parts.length >= 3 && BOARD_RESOURCES.has(parts[2]!)) return "resources";
  // /boards/{board}/{qualification}/{subject}/{resource}
  if (parts.length >= 5 && SUBJECT_RESOURCES.has(parts[4]!)) return "resources";
  return "papers";
}

export const PRO_HREF = routes.pro();
export const SIGN_IN_HREF = routes.signIn();
