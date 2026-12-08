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
            { label: "Syllabuses", href: `/preview/boards/${boardSlug}/syllabuses` },
            { label: "Exam Timetables", href: `/preview/boards/${boardSlug}/timetables` },
            { label: "Revision Notes", href: `/preview/boards/${boardSlug}/notes` },
            { label: "Other Resources", href: `/preview/boards/${boardSlug}/resources` },
          ],
        },
        {
          label: "Study packs & books",
          items: [
            { label: "Predicted Papers", href: "/preview/products/predicted-papers" },
            { label: "Solved Past Papers", href: "/preview/products/solved-papers" },
            { label: "Topical & Practice Packs", href: "/preview/products/topical-papers" },
            { label: "Recommended Books", href: "/preview/products/notes-and-books" },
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
            { label: "Past-Paper Solving Courses", href: "/preview/courses/past-paper-solving" },
            { label: "Crash Courses", href: "/preview/courses/crash-courses" },
            { label: "All course categories", href: "/preview/courses" },
          ],
        },
      ],
    },
  ];
}

export const PRO_HREF = "/preview/pro";
export const SIGN_IN_HREF = "/preview/sign-in";
