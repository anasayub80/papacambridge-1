"use client";

import { useBoard, useBoardPastPapersHref } from "@/context/board-provider";
import { useTheme } from "@/context/theme-provider";
import { EXAM_BOARDS } from "@/data/boards";
import { PRICING_PATH, STUDENT_PLANS } from "@/data/pricing";
import { routes } from "@/lib/routes";
import { BrandMark, ThemeSwitch } from "@papacambridge/ui";
import Link from "next/link";

/**
 * Footer: brand line, five link columns, the prototype notice and a bottom bar with the
 * policy links and the Light / Dark / System switch. No social accounts, contact details or
 * company information until they are approved (docs/PRODUCT.md §4).
 */
export function PublicFooter() {
  // Board links follow the header's board; until one is chosen they open the board list.
  const { selectedBoard, selectedBoardSlug } = useBoard();
  const forBoard = (href: (slug: NonNullable<typeof selectedBoardSlug>) => string) => (selectedBoardSlug ? href(selectedBoardSlug) : routes.boards());
  const pastPapersHref = useBoardPastPapersHref();
  const { preference, setPreference } = useTheme();

  const cols = [
    {
      h: "Exam boards",
      items: [
        { label: "All exam boards", href: routes.boards() },
        ...EXAM_BOARDS.slice(0, 5).map((b) => ({ label: b.code, href: routes.board(b.slug) })),
      ],
    },
    {
      h: "Resources",
      items: [
        { label: selectedBoard ? `${selectedBoard.code} past papers` : "Past papers", href: pastPapersHref },
        { label: "Syllabuses", href: forBoard(routes.boardSyllabuses) },
        { label: "Revision notes", href: forBoard(routes.boardNotes) },
        { label: "Exam timetables", href: forBoard(routes.timetables) },
        { label: "Search subjects", href: routes.search() },
      ],
    },
    {
      h: "Products",
      items: [
        { label: "Predicted papers", href: routes.products({ type: "predicted-papers" }) },
        { label: "Solved past papers", href: routes.products({ type: "solved-papers" }) },
        { label: "Topical past papers", href: routes.products({ type: "topical-papers" }) },
        { label: "Practice & mock sets", href: routes.products({ type: "practice-papers" }) },
      ],
    },
    {
      h: "Courses & Plans",
      items: [
        { label: "Past-paper solving", href: routes.courses({ category: "past-paper-solving" }) },
        { label: "Crash courses", href: routes.courses({ category: "crash-courses" }) },
        { label: "All courses", href: routes.courses() },
        { label: STUDENT_PLANS, href: PRICING_PATH },
      ],
    },
    {
      h: "Help & information",
      items: [
        { label: "About PapaCambridge", href: routes.about() },
        { label: "Help centre", href: routes.help() },
        { label: "Contact support", href: routes.contact() },
        { label: "Your wishlist", href: routes.wishlist() },
        { label: "Terms of use (draft)", href: routes.legal("terms") },
        { label: "Privacy notice (draft)", href: routes.legal("privacy") },
      ],
    },
  ];

  return (
    <footer className="foot">
      <div className="wrap">
        <div className="foot__top">
          <p className="foot__follow">
            <BrandMark size="sm" /> <span className="sep" aria-hidden="true" /> Past papers, study resources and
            courses for your exam board.
          </p>
          <p className="foot__copy">
            {selectedBoard ? (
              <>
                Active board: <b className="text-text font-medium">{selectedBoard.code}</b>
              </>
            ) : (
              "No exam board chosen yet"
            )}
          </p>
        </div>

        <nav className="foot__cols" aria-label="Footer">
          {cols.map((col) => (
            <div key={col.h}>
              <p className="foot__h">{col.h}</p>
              <ul>
                {col.items.map((item) => (
                  <li key={item.label}>
                    <Link href={item.href}>{item.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className="foot__company">
          <p>
            <b>Public UI preview</b>
            <br />
            Not a live service.
          </p>
          <p>
            Exam boards, qualifications, subjects, codes, papers, products and courses shown on this preview are sample data
            for design review. Product and course prices, which subjects the Student Plans cover, and checkout are not decided yet.
          </p>
        </div>

        <div className="foot__bar">
          <div className="foot__barl">
            <Link href="/" aria-label="PapaCambridge home" className="rounded-[8px]">
              <BrandMark size="sm" />
            </Link>
            <nav aria-label="Policies">
              <Link href={routes.legal("privacy")}>Privacy</Link>
              <Link href={routes.legal("terms")}>Terms</Link>
              <Link href={routes.legal("cookies")}>Cookies</Link>
              <Link href={routes.help()}>Help</Link>
            </nav>
          </div>
          <div className="foot__barr">
            <ThemeSwitch preference={preference} onChange={setPreference} label="Footer color theme" />
          </div>
        </div>
      </div>
    </footer>
  );
}
