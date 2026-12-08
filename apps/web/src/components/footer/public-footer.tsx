"use client";

import { useBoard, useBoardHomeHref } from "@/context/board-provider";
import { useTheme } from "@/context/theme-provider";
import { EXAM_BOARDS } from "@/data/boards";
import { routes } from "@/lib/routes";
import { BRAND_MANIFEST } from "@papacambridge/theme";
import { BrandMark, ThemeSwitch } from "@papacambridge/ui";
import Link from "next/link";

/**
 * Footer: brand line, five link columns, the prototype notice and a bottom bar with the
 * policy links and the Light / Dark / System switch. No social accounts, contact details or
 * company information until they are approved (docs/PRODUCT.md §4).
 */
export function PublicFooter() {
  const { board, boardSlug } = useBoard();
  const boardHomeHref = useBoardHomeHref();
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
        { label: `${board.code} past papers`, href: boardHomeHref },
        { label: "Syllabuses", href: `/preview/boards/${boardSlug}/syllabuses` },
        { label: "Revision notes", href: `/preview/boards/${boardSlug}/notes` },
        { label: "Exam timetables", href: `/preview/boards/${boardSlug}/timetables` },
        { label: "Search subjects", href: routes.search() },
      ],
    },
    {
      h: "Study packs",
      items: [
        { label: "Predicted papers", href: "/preview/products/predicted-papers" },
        { label: "Solved past papers", href: "/preview/products/solved-papers" },
        { label: "Topical past papers", href: "/preview/products/topical-papers" },
        { label: "Practice & mock sets", href: "/preview/products/practice-papers" },
      ],
    },
    {
      h: "Courses & Pro",
      items: [
        { label: "Past-paper solving", href: "/preview/courses/past-paper-solving" },
        { label: "Crash courses", href: "/preview/courses/crash-courses" },
        { label: "All courses", href: "/preview/courses" },
        { label: "PapaCambridge Pro", href: "/preview/pro" },
      ],
    },
    {
      h: "Help & information",
      items: [
        { label: "About PapaCambridge", href: "/preview/company/about" },
        { label: "Help & support", href: "/preview/support" },
        { label: "Terms of use", href: "/preview/legal/terms" },
        { label: "Privacy notice", href: "/preview/legal/privacy" },
      ],
    },
  ];

  return (
    <footer className="foot">
      <div className="wrap">
        <div className="foot__top">
          <p className="foot__follow">
            <b>{BRAND_MANIFEST.name}</b> <span className="sep" aria-hidden="true" /> Past papers, study resources and
            courses for your exam board.
          </p>
          <p className="foot__copy">
            Active board: <b className="text-text font-medium">{board.code}</b>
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
            Exam boards, qualifications, subjects, codes, papers, packs and courses shown on this preview are sample data
            for design review. Prices, coverage and what PapaCambridge Pro includes are not decided yet.
          </p>
        </div>

        <div className="foot__bar">
          <div className="foot__barl">
            <Link href="/" aria-label="PapaCambridge home" className="rounded-[8px]">
              <BrandMark size="sm" />
            </Link>
            <nav aria-label="Policies">
              <Link href="/preview/legal/privacy">Privacy</Link>
              <Link href="/preview/legal/terms">Terms</Link>
              <Link href="/preview/support">Help</Link>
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
