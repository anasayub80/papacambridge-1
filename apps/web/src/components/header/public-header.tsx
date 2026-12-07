"use client";

import { useBoard, useBoardHomeHref } from "@/context/board-provider";
import { useCart } from "@/context/cart-provider";
import { useSearch } from "@/context/search-provider";
import { useTheme } from "@/context/theme-provider";
import {
  BrandMark,
  IconButton,
  NavPopover,
  ThemeSwitch,
  buttonClasses,
  cn,
} from "@papacambridge/ui";
import {
  ArrowRight,
  ChevronDown,
  Menu,
  Search,
  ShoppingBag,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { GlobalSearchModal } from "../search/global-search";
import { BoardSelector } from "./board-selector";
import { CartDrawer } from "./cart-drawer";
import { MobileNavDrawer } from "./mobile-nav-drawer";

export function PublicHeader() {
  const { board, boardSlug, isBoardRoute } = useBoard();
  const boardHomeHref = useBoardHomeHref();
  const { preference, setPreference } = useTheme();
  const { items, openCart } = useCart();
  const { isOpen: searchOpen, initialQuery, openSearch, setSearchOpen } = useSearch();

  const [resourcesOpen, setResourcesOpen] = useState(false);
  const [coursesOpen, setCoursesOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[60] focus:rounded-[var(--radius-sm)] focus:bg-accent focus:px-3.5 focus:py-2 focus:text-[13px] focus:font-medium focus:text-accent-ink"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 border-b border-border bg-bg">
        <div className="mx-auto flex h-[60px] lg:h-[64px] max-w-[1200px] items-center justify-between gap-2 px-3 sm:px-5 lg:px-6">
          {/* Left: Official PapaCambridge Wordmark + Board Selector */}
          <div className="flex items-center gap-2 lg:gap-3 min-w-0">
            <Link
              href="/"
              className="inline-flex items-center rounded-[var(--radius-sm)] shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]"
              aria-label="PapaCambridge home"
            >
              <BrandMark size="responsive" />
            </Link>

            <span
              className="hidden lg:block h-5 w-px bg-border shrink-0"
              aria-hidden="true"
            />

            <div className="hidden lg:block">
              <BoardSelector />
            </div>
          </div>

          {/* Center: Desktop Primary Navigation (click/keyboard, never hover-only) */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-0.5"
          >
            <Link
              href={boardHomeHref}
              aria-current={isBoardRoute ? "page" : undefined}
              className={cn(
                "inline-flex h-9 items-center rounded-[var(--radius-sm)] px-3 text-[14px] font-medium hover:bg-hover hover:text-text transition-colors",
                isBoardRoute ? "text-text" : "text-text-secondary",
              )}
            >
              Past Papers
            </Link>

            <NavPopover
              open={resourcesOpen}
              onOpenChange={setResourcesOpen}
              align="start"
              className="w-[480px] p-3"
              trigger={
                <button
                  type="button"
                  aria-expanded={resourcesOpen}
                  className={cn(
                    "inline-flex h-9 items-center gap-1 rounded-[var(--radius-sm)] px-3 text-[14px] font-medium cursor-pointer transition-colors",
                    resourcesOpen
                      ? "bg-hover text-text"
                      : "text-text-secondary hover:bg-hover hover:text-text",
                  )}
                >
                  <span>Resources</span>
                  <ChevronDown
                    className={cn(
                      "h-3.5 w-3.5 text-muted transition-transform duration-[var(--motion-fast)]",
                      resourcesOpen && "rotate-180",
                    )}
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                </button>
              }
            >
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
                    Free study library ({board.code})
                  </p>
                  <div className="space-y-0.5">
                    {[
                      {
                        label: "Syllabuses",
                        desc: "Board-versioned specifications",
                        href: `/preview/boards/${boardSlug}/syllabuses`,
                      },
                      {
                        label: "Exam Timetables",
                        desc: "Session dates & zones",
                        href: `/preview/boards/${boardSlug}/timetables`,
                      },
                      {
                        label: "Revision Notes",
                        desc: "Structured syllabus guides",
                        href: `/preview/boards/${boardSlug}/notes`,
                      },
                      {
                        label: "Other Resources",
                        desc: "Specimens & formula sheets",
                        href: `/preview/boards/${boardSlug}/resources`,
                      },
                    ].map((item) => (
                      <Link
                        key={item.label}
                        href={item.href}
                        onClick={() => setResourcesOpen(false)}
                        className="block rounded-[var(--radius-sm)] px-2 py-2 hover:bg-hover transition-colors"
                      >
                        <p className="text-[13px] font-medium text-text">{item.label}</p>
                        <p className="text-[12px] text-muted">{item.desc}</p>
                      </Link>
                    ))}
                  </div>
                </div>

                <div className="border-l border-border pl-4">
                  <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
                    Study packs & books
                  </p>
                  <div className="space-y-0.5">
                    {[
                      {
                        label: "Predicted Papers",
                        desc: "Upcoming session prep packs",
                        href: "/preview/products/predicted-papers",
                      },
                      {
                        label: "Solved Past Papers",
                        desc: "Yearly & topical worked answers",
                        href: "/preview/products/solved-papers",
                      },
                      {
                        label: "Topical & Practice Packs",
                        desc: "Topic-grouped drills & mocks",
                        href: "/preview/products/topical-papers",
                      },
                      {
                        label: "Recommended Books",
                        desc: "Coursebooks & revision guides",
                        href: "/preview/products/notes-and-books",
                      },
                    ].map((item) => (
                      <Link
                        key={item.label}
                        href={item.href}
                        onClick={() => setResourcesOpen(false)}
                        className="block rounded-[var(--radius-sm)] px-2 py-2 hover:bg-hover transition-colors"
                      >
                        <p className="text-[13px] font-medium text-text">{item.label}</p>
                        <p className="text-[12px] text-muted">{item.desc}</p>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            </NavPopover>

            <NavPopover
              open={coursesOpen}
              onOpenChange={setCoursesOpen}
              align="start"
              className="w-[320px] p-2.5"
              trigger={
                <button
                  type="button"
                  aria-expanded={coursesOpen}
                  className={cn(
                    "inline-flex h-9 items-center gap-1 rounded-[var(--radius-sm)] px-3 text-[14px] font-medium cursor-pointer transition-colors",
                    coursesOpen
                      ? "bg-hover text-text"
                      : "text-text-secondary hover:bg-hover hover:text-text",
                  )}
                >
                  <span>Courses</span>
                  <ChevronDown
                    className={cn(
                      "h-3.5 w-3.5 text-muted transition-transform duration-[var(--motion-fast)]",
                      coursesOpen && "rotate-180",
                    )}
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                </button>
              }
            >
              <div className="space-y-0.5">
                <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
                  Video learning categories
                </p>
                {[
                  {
                    label: "Past-Paper Solving Courses",
                    desc: "Full mark-scheme walkthroughs by paper",
                    href: "/preview/courses/past-paper-solving",
                  },
                  {
                    label: "Crash Courses",
                    desc: "Focused pre-exam revision tracks",
                    href: "/preview/courses/crash-courses",
                  },
                ].map((item) => (
                  <Link
                    key={item.label}
                    href={item.href}
                    onClick={() => setCoursesOpen(false)}
                    className="block rounded-[var(--radius-sm)] px-2.5 py-2 hover:bg-hover transition-colors"
                  >
                    <p className="text-[13px] font-medium text-text">{item.label}</p>
                    <p className="text-[12px] text-muted">{item.desc}</p>
                  </Link>
                ))}
                <div className="mt-1.5 border-t border-border pt-1.5">
                  <Link
                    href="/preview/courses"
                    onClick={() => setCoursesOpen(false)}
                    className="flex items-center justify-between rounded-[var(--radius-sm)] px-2.5 py-2 text-[13px] font-medium text-text hover:bg-hover"
                  >
                    <span>Browse all course categories</span>
                    <ArrowRight className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </NavPopover>

            <Link
              href="/preview/pro"
              className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-sm)] px-3 text-[14px] font-medium text-text-secondary hover:bg-hover hover:text-text transition-colors"
            >
              <span>Pro</span>
              <span
                className="h-1.5 w-1.5 rounded-full bg-accent"
                aria-hidden="true"
              />
            </Link>
          </nav>

          {/* Right: Desktop Utilities + Compact Mobile Controls */}
          <div className="flex items-center gap-1 sm:gap-1.5 lg:gap-2 shrink-0">
            {/* Mobile compact active board selector (always accessible on mobile!) */}
            <div className="lg:hidden">
              <BoardSelector compact align="end" />
            </div>

            {/* Desktop Search Trigger */}
            <button
              type="button"
              onClick={() => openSearch()}
              className="hidden lg:inline-flex h-9 items-center gap-2 rounded-[var(--radius-sm)] border border-border bg-raised px-2.5 xl:w-[224px] justify-between text-[13px] text-muted hover:bg-hover hover:border-border-strong hover:text-text cursor-pointer transition-colors"
            >
              <span className="inline-flex items-center gap-2 whitespace-nowrap">
                <Search className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                <span className="sr-only xl:not-sr-only">Search papers, 0610</span>
              </span>
              <kbd
                aria-hidden="true"
                className="hidden xl:inline-flex items-center rounded-[4px] border border-border bg-surface px-1.5 py-0.5 text-[11px] font-medium text-muted"
              >
                ⌘K
              </kbd>
            </button>

            {/* Mobile Search Icon */}
            <div className="lg:hidden">
              <IconButton
                label="Open search"
                size="sm"
                onClick={() => openSearch()}
              >
                <Search className="h-[18px] w-[18px]" strokeWidth={1.8} />
              </IconButton>
            </div>

            {/* Desktop Theme Switch (System / Light / Dark) */}
            <div className="hidden lg:block">
              <ThemeSwitch preference={preference} onChange={setPreference} compact />
            </div>

            {/* Cart Access (visible >=375px in bar, and always inside Mobile Drawer for 320px) */}
            <button
              type="button"
              onClick={openCart}
              aria-label={`Open cart (${items.length} ${items.length === 1 ? "item" : "items"})`}
              className="relative hidden min-[375px]:inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-sm)] text-text hover:bg-hover cursor-pointer transition-colors"
            >
              <ShoppingBag className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
              {items.length > 0 ? (
                <span className="pc-tabular absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-accent-ink">
                  {items.length}
                </span>
              ) : null}
            </button>

            {/* Desktop Sign-in Entry */}
            <div className="hidden lg:flex">
              <Link
                href="/preview/sign-in"
                className={buttonClasses({
                  variant: "outline",
                  size: "sm",
                })}
              >
                Sign in
              </Link>
            </div>

            {/* Mobile Hamburger Menu */}
            <div className="lg:hidden">
              <IconButton
                label="Open navigation menu"
                size="sm"
                onClick={() => setMobileMenuOpen(true)}
              >
                <Menu className="h-5 w-5" strokeWidth={1.8} />
              </IconButton>
            </div>
          </div>
        </div>
      </header>

      <GlobalSearchModal
        open={searchOpen}
        onOpenChange={setSearchOpen}
        initialQuery={initialQuery}
      />
      <MobileNavDrawer
        open={mobileMenuOpen}
        onOpenChange={setMobileMenuOpen}
        onOpenSearch={() => openSearch()}
      />
      <CartDrawer />
    </>
  );
}
