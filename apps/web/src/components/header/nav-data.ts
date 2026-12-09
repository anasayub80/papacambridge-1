import { EXAM_BOARDS, type BoardSlug } from "@/data/boards";
import { routes } from "@/lib/routes";

export type NavLink = { label: string; href: string; sub?: string };
export type NavGroup = { label?: string; items: NavLink[] };
export type NavMenu = { id: string; label: string; groups: NavGroup[] };

/** Destinations shared by the header drawer, the phone menu and the footer. */
export function navMenus(boardSlug: BoardSlug, boardCode: string): NavMenu[] {
  return [
    {
      id: "boards",
      label: "Exam Boards",
      groups: [
        {
          items: [
            { label: "All exam boards", href: routes.boards() },
            ...EXAM_BOARDS.map((board) => ({
              label: board.code,
              sub: board.qualifications.join(" · "),
              href: routes.board(board.slug),
            })),
          ],
        },
      ],
    },
    {
      id: "resources",
      label: "Resources",
      groups: [
        {
          label: `Study library (${boardCode})`,
          items: [
            { label: "Syllabuses", href: routes.boardSyllabuses(boardSlug) },
            { label: "Exam Timetables", href: routes.timetables(boardSlug) },
            { label: "Revision Notes", href: routes.boardNotes(boardSlug) },
            { label: "Topical Papers", href: routes.boardTopical(boardSlug) },
            { label: "Multiple-Choice Practice", href: routes.mcq() },
            { label: "All study resources", href: routes.boardResources(boardSlug) },
          ],
        },
        {
          label: "Study packs & books",
          items: [
            { label: "Predicted Papers", href: routes.products({ type: "predicted-papers" }) },
            { label: "Solved Past Papers", href: routes.products({ type: "solved-papers" }) },
            { label: "Topical & Practice Packs", href: routes.products({ type: "topical-papers" }) },
            { label: "Notes & Books", href: routes.products({ type: "notes-and-books" }) },
            { label: "All study packs", href: routes.products() },
          ],
        },
      ],
    },
    {
      id: "courses",
      label: "Courses",
      groups: [
        {
          items: [
            { label: "Past-Paper Solving Courses", href: routes.courses({ category: "past-paper-solving" }) },
            { label: "Crash Courses", href: routes.courses({ category: "crash-courses" }) },
            { label: "All courses", href: routes.courses() },
          ],
        },
      ],
    },
  ];
}

export const PRO_HREF = routes.pro();
export const SIGN_IN_HREF = routes.signIn();
