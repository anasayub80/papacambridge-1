"use client";

import { useBoard, useBoardPastPapersHref } from "@/context/board-provider";
import { useTheme } from "@/context/theme-provider";
import { EXAM_BOARDS } from "@/data/boards";
import { CATALOG_SECTION_NAMES } from "@/data/catalog-names";
import { COURSE_MENU_ORDER, getCourseCategory } from "@/data/course-model";
import { PRICING_PATH, STUDENT_PLANS } from "@/data/pricing";
import { routes } from "@/lib/routes";
import { BrandMark, ThemeSwitch } from "@papacambridge/ui";
import Link from "next/link";

/**
 * Footer: brand line, five link columns, the prototype notice and a bottom bar with the
 * policy links and the Light / Dark / System switch. No social accounts, contact details or
 * company information until they are approved (docs/PRODUCT.md §4).
 *
 * Batch 4B, owner decision D6 (15 Dec 2026): every exam board, the catalogue's six sections by their
 * catalogue names, every course category by the course model's names (D5), the policy links once (in
 * the bar) and the wordmark once (at the top).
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
        ...EXAM_BOARDS.map((b) => ({ label: b.code, href: routes.board(b.slug) })),
      ],
    },
    {
      h: "Resources",
      items: [
        { label: selectedBoard ? `${selectedBoard.code} past papers` : "Past papers", href: pastPapersHref },
        { label: "Syllabuses", href: forBoard(routes.boardSyllabuses) },
        { label: "Exam timetables", href: forBoard(routes.timetables) },
        { label: "Search subjects", href: routes.search() },
      ],
    },
    {
      h: "Products",
      items: CATALOG_SECTION_NAMES.map((section) => ({ label: section.title, href: routes.products({ type: section.id }) })),
    },
    {
      h: "Courses & Plans",
      items: [
        ...COURSE_MENU_ORDER.map((id) => ({ label: getCourseCategory(id).title, href: routes.courses({ category: id }) })),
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
            Papers, products and courses shown on this preview are sample data for design review; the exam boards, levels
            and subjects are real. Product and course prices, which subjects the Student Plans cover, and checkout are not decided yet.
          </p>
        </div>

        <div className="foot__bar">
          <div className="foot__barl">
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
