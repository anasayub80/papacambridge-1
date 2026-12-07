"use client";

import { useBoard, useBoardHomeHref } from "@/context/board-provider";
import { routes } from "@/lib/routes";
import { useTheme } from "@/context/theme-provider";
import { BRAND_MANIFEST } from "@papacambridge/theme";
import { BrandMark, ThemeSwitch } from "@papacambridge/ui";
import Link from "next/link";

export function PublicFooter() {
  const { board, boardSlug } = useBoard();
  const boardHomeHref = useBoardHomeHref();
  const { preference, setPreference } = useTheme();

  const columns = [
    {
      heading: "Resources",
      links: [
        { label: `${board.code} Past Papers`, href: boardHomeHref },
        { label: "All Exam Boards", href: routes.boards() },
        { label: "Syllabuses", href: `/preview/boards/${boardSlug}/syllabuses` },
        { label: "Revision Notes", href: `/preview/boards/${boardSlug}/notes` },
        { label: "Exam Timetables", href: `/preview/boards/${boardSlug}/timetables` },
      ],
    },
    {
      heading: "Study Packs",
      links: [
        { label: "Predicted Papers", href: "/preview/products/predicted-papers" },
        { label: "Solved Past Papers", href: "/preview/products/solved-papers" },
        { label: "Topical Past Papers", href: "/preview/products/topical-papers" },
        { label: "Practice & Mock Sets", href: "/preview/products/practice-papers" },
      ],
    },
    {
      heading: "Courses & Pro",
      links: [
        { label: "Past-Paper Solving", href: "/preview/courses/past-paper-solving" },
        { label: "Crash Courses", href: "/preview/courses/crash-courses" },
        { label: "All Courses", href: "/preview/courses" },
        { label: "PapaCambridge Pro", href: "/preview/pro" },
      ],
    },
    {
      heading: "Company & Legal",
      links: [
        { label: "About PapaCambridge", href: "/preview/company/about" },
        { label: "Help & Support", href: "/preview/support" },
        { label: "Terms of Use", href: "/preview/legal/terms" },
        { label: "Privacy Notice", href: "/preview/legal/privacy" },
      ],
    },
  ] as const;

  return (
    <footer className="border-t border-border bg-sidebar">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 py-10 lg:py-12">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-4 space-y-3">
            <Link href="/" className="inline-flex items-center">
              <BrandMark size="md" />
            </Link>
            <p className="max-w-xs text-[13px] leading-relaxed text-muted">
              {BRAND_MANIFEST.tagline}
            </p>
            <div className="pt-1">
              <ThemeSwitch
                preference={preference}
                onChange={setPreference}
                label="Footer color theme"
              />
            </div>
          </div>

          <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-6">
            {columns.map((col) => (
              <div key={col.heading}>
                <h2 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-text">
                  {col.heading}
                </h2>
                <ul className="mt-2.5 space-y-1.5">
                  {col.links.map((item) => (
                    <li key={item.label}>
                      <Link
                        href={item.href}
                        className="text-[13px] text-muted hover:text-text underline-offset-4 hover:underline transition-colors"
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between text-[12px] text-muted">
          <p>{BRAND_MANIFEST.name} · Public UI Preview (sample educational data)</p>
          <p>
            Active board: <span className="font-medium text-text">{board.code}</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
