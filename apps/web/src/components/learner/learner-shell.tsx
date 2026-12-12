"use client";

import { ThemeToggle } from "@/components/header/theme-toggle";
import { GlobalSearchModal } from "@/components/search/global-search";
import { useSearch } from "@/context/search-provider";
import { useTheme } from "@/context/theme-provider";
import { contextLabel, learnerSubjectHref, resolveSubject, subjectLabel } from "@/data/learner";
import { getTopic } from "@/data/topics";
import { isFoldPath } from "@/lib/learner-paths";
import { useAutoFold, useSidebarRail } from "@/lib/learner-state";
import { routes } from "@/lib/routes";
import { BrandMark, ModalDialog, ThemeSwitch } from "@papacambridge/ui";
import { Menu as MenuRoot, MenuItem, MenuLabel } from "@papacambridge/ui/menu";
import { ChevronDown, ChevronLeft, Ellipsis, Menu, PanelLeftClose, PanelLeftOpen, Search, X } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Fragment, useEffect, useState, type ReactNode } from "react";
import { AccountMenu } from "./account-menu";
import { ContextDialog } from "./context-dialog";
import { LearnerProvider, useLearnerUi, useMaybeLearner } from "./learner-context";
import { activeNavId, BOTTOM_BAR_ITEMS, learnerCrumbs, MORE_ITEMS, type LearnerCrumb } from "./nav-config";
import { ACCOUNT_SECTIONS, activeAccountSection } from "@/components/account/account-nav";
import { SessionGate } from "./session-gate";
import { proLine, SidebarContent, splitSubjects } from "./sidebar";

const PrototypeStates =
  process.env.NODE_ENV !== "production"
    ? dynamic(() => import("./prototype-states").then((module) => module.PrototypeStates), { ssr: false })
    : null;

/** The settings section a path names, after "Settings" (an order and its receipt name themselves). */
function settingsLabel(path: string): string | null {
  if (/\/orders\/[^/]+\/receipt$/.test(path)) return "Receipt";
  if (/\/orders\/[^/]+$/.test(path)) return "Order";
  const id = activeAccountSection(path);
  return id && id !== "overview" ? (ACCOUNT_SECTIONS.find((section) => section.id === id)?.label ?? null) : null;
}

/** Where the student is, for the top bar: "My subjects / Physics 0625 / Motion", each level a link. */
function useCrumbs(): LearnerCrumb[] {
  const pathname = usePathname() ?? "";
  return learnerCrumbs(pathname, {
    subject: (key) => {
      const subject = resolveSubject(key);
      return subject ? subjectLabel(subject.subject) : null;
    },
    topic: (key, topic) => {
      const subject = resolveSubject(key);
      return subject ? (getTopic(subject.subject, topic)?.name ?? null) : null;
    },
    settings: settingsLabel,
  });
}

function typing(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
}

/** Desktop: collapse or expand the sidebar (also the [ key). Hidden below 1060px. */
function RailToggle() {
  const [rail, toggle] = useSidebarRail(isFoldPath(usePathname()));
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "[" || event.metaKey || event.ctrlKey || event.altKey || typing(event.target)) return;
      if (document.querySelector('[role="dialog"]') || window.matchMedia?.("(max-width: 1059.98px)").matches) return;
      event.preventDefault();
      toggle();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);
  const label = rail ? "Expand sidebar" : "Collapse sidebar";
  return (
    <button
      type="button"
      className="ltb__btn ltb__rail"
      aria-expanded={!rail}
      aria-keyshortcuts="["
      aria-label={label}
      title={`${label} ( [ )`}
      onClick={toggle}
    >
      {rail ? <PanelLeftOpen width={20} height={20} strokeWidth={1.9} aria-hidden="true" /> : <PanelLeftClose width={20} height={20} strokeWidth={1.9} aria-hidden="true" />}
    </button>
  );
}

/** The subject level of the trail: a menu of the student's other subjects, when there are any. */
function SubjectSwitch({ crumb }: { crumb: LearnerCrumb }) {
  const router = useRouter();
  const { current, others } = splitSubjects(useMaybeLearner());
  const choices = [...current, ...others].filter((subject) => subject.key !== crumb.subjectKey);
  if (!choices.length) return null;
  return (
    <MenuRoot
      align="start"
      trigger={
        <button type="button" className="ltb__switch" aria-label={`Switch subject from ${crumb.label}`}>
          <ChevronDown width={16} height={16} strokeWidth={2} aria-hidden="true" />
        </button>
      }
    >
      <MenuLabel>Switch subject</MenuLabel>
      {choices.map((subject) => (
        <MenuItem key={subject.key} onClick={() => router.push(learnerSubjectHref(subject.key))}>
          <span className="ltb__switch-item">
            <span>{subjectLabel(subject.subject)}</span>
            {others.includes(subject) ? <span className="ltb__switch-ctx">{contextLabel(subject.board, subject.qualification.slug)}</span> : null}
          </span>
        </MenuItem>
      ))}
    </MenuRoot>
  );
}

function Crumbs({ crumbs }: { crumbs: LearnerCrumb[] }) {
  return (
    <nav className="ltb__crumbs" aria-label="Breadcrumb">
      <ol>
        {crumbs.map((crumb, index) => {
          const last = index === crumbs.length - 1;
          return (
            <Fragment key={`${crumb.label}-${index}`}>
              {index ? (
                <li className="ltb__sep" aria-hidden="true">
                  /
                </li>
              ) : null}
              <li className={last ? "ltb__here" : "ltb__up"}>
                {crumb.href && !last ? (
                  <Link href={crumb.href}>{crumb.label}</Link>
                ) : (
                  <span aria-current={last ? "page" : undefined}>{crumb.label}</span>
                )}
                {crumb.subjectKey ? <SubjectSwitch crumb={crumb} /> : null}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}

function TopBar() {
  const crumbs = useCrumbs();
  const { openSearch } = useSearch();
  const { drawerOpen, setDrawerOpen } = useLearnerUi();
  // Phones show the logo on top-level pages and a way back up everywhere deeper.
  const parent = crumbs.length > 1 ? crumbs[crumbs.length - 2] : null;
  return (
    <header className="ltb" data-deep={parent?.href ? "" : undefined}>
      <div className="ltb__where">
        <RailToggle />
        <button
          type="button"
          className="ltb__btn ltb__menu"
          aria-label="Open navigation"
          aria-haspopup="dialog"
          aria-expanded={drawerOpen}
          onClick={() => setDrawerOpen(true)}
        >
          <Menu width={20} height={20} strokeWidth={1.9} aria-hidden="true" />
        </button>
        <Link href={routes.learn()} className="ltb__brand" aria-label="PapaCambridge learner home">
          <BrandMark size="sm" />
        </Link>
        {parent?.href ? (
          <Link href={parent.href} className="ltb__back">
            <ChevronLeft width={20} height={20} strokeWidth={2} aria-hidden="true" />
            <span>
              <span className="sr-only">Back to </span>
              {parent.label}
            </span>
          </Link>
        ) : null}
        <Crumbs crumbs={crumbs} />
      </div>
      <div className="ltb__end">
        <button type="button" className="ltb__search" onClick={() => openSearch()} aria-label="Search papers, subjects and courses" title="Search (⌘K)">
          <Search width={18} height={18} strokeWidth={2} aria-hidden="true" />
          <span className="ltb__search-text" aria-hidden="true">
            Search papers, subjects, codes
          </span>
          <kbd className="ltb__kbd" aria-hidden="true">
            ⌘K
          </kbd>
        </button>
        <span className="ltb__theme">
          <ThemeToggle />
        </span>
        <AccountMenu />
      </div>
    </header>
  );
}

/** Phones: four destinations and More, from the same list as the sidebar. */
function BottomBar({ moreOpen, onMore }: { moreOpen: boolean; onMore: () => void }) {
  const pathname = usePathname();
  const active = activeNavId(pathname);
  const inMore = active !== null && MORE_ITEMS.some((item) => item.id === active);
  return (
    <nav className="lbb" aria-label="Learner shortcuts">
      <ul>
        {BOTTOM_BAR_ITEMS.map((item) => {
          const Icon = item.icon;
          const current = item.id === active;
          return (
            <li key={item.id}>
              <Link href={item.href} className="lbb__item" aria-current={current ? "page" : undefined}>
                <span className="lbb__icon">
                  <Icon width={22} height={22} strokeWidth={1.9} aria-hidden="true" />
                </span>
                <span className="lbb__label">{item.short}</span>
              </Link>
            </li>
          );
        })}
        <li>
          <button
            type="button"
            className="lbb__item"
            aria-haspopup="dialog"
            aria-expanded={moreOpen}
            data-current={inMore ? "" : undefined}
            onClick={onMore}
          >
            <span className="lbb__icon">
              <Ellipsis width={22} height={22} strokeWidth={1.9} aria-hidden="true" />
            </span>
            <span className="lbb__label">More</span>
            {inMore ? <span className="sr-only">, current page is in this menu</span> : null}
          </button>
        </li>
      </ul>
    </nav>
  );
}

/**
 * Phones: everything the bottom bar doesn't hold, once each, under the study context (the only
 * place phones show it) and the theme. A bottom sheet: focus trapped, Escape or the scrim closes.
 */
function MoreSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const pathname = usePathname();
  const active = activeNavId(pathname);
  const session = useMaybeLearner();
  const { setContextOpen } = useLearnerUi();
  const { preference, setPreference } = useTheme();
  const profile = session?.profile;
  const context = profile?.board ? contextLabel(profile.board, profile.qualification ?? "") : null;
  return (
    <ModalDialog open={open} onOpenChange={onOpenChange} title="More" hideHeader placement="bottom-sheet" className="lms">
      <div className="lms__body">
        <span className="lms__grab" aria-hidden="true" />
        <div className="lms__ctx">
          <span className="lms__ctx-text">
            <b>{context ?? "No exam board chosen"}</b>
            <span>Exam board and qualification</span>
          </span>
          <button
            type="button"
            className="btn btn--neutral btn--sm"
            aria-haspopup="dialog"
            onClick={() => {
              onOpenChange(false);
              setContextOpen(true);
            }}
          >
            {context ? "Change" : "Choose"} <span className="sr-only">exam board and qualification</span>
          </button>
        </div>
        <nav aria-label="More destinations">
          <ul className="lms__list">
            {MORE_ITEMS.map((item) => {
              const Icon = item.icon;
              const line = item.id === "pro" ? proLine(session) : null;
              return (
                <li key={item.id}>
                  <Link href={item.href} className="lms__item" aria-current={item.id === active ? "page" : undefined} onClick={() => onOpenChange(false)}>
                    <Icon width={20} height={20} strokeWidth={1.9} aria-hidden="true" />
                    <span className="lms__text">
                      <span>{item.label}</span>
                      {line ? <span className="lms__line"><span className="sr-only">,</span> {line}</span> : null}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="lms__theme">
          <ThemeSwitch preference={preference} onChange={setPreference} label="Color theme" fill />
        </div>
      </div>
    </ModalDialog>
  );
}

/** Tablets: the full sidebar in a left drawer (focus trapped, Escape closes). */
function NavDrawer() {
  const { drawerOpen, setDrawerOpen } = useLearnerUi();
  const { preference, setPreference } = useTheme();
  return (
    <ModalDialog open={drawerOpen} onOpenChange={setDrawerOpen} title="Navigation" hideHeader placement="drawer-left" className="ldr">
      <div className="ldr__body">
        <button type="button" className="ltb__btn ldr__close" aria-label="Close navigation" onClick={() => setDrawerOpen(false)}>
          <X width={20} height={20} strokeWidth={1.9} aria-hidden="true" />
        </button>
        <SidebarContent placement="drawer" onNavigate={() => setDrawerOpen(false)} />
        <div className="ldr__theme">
          <ThemeSwitch preference={preference} onChange={setPreference} label="Navigation color theme" />
        </div>
      </div>
    </ModalDialog>
  );
}

function PhoneNav() {
  const [moreOpen, setMoreOpen] = useState(false);
  const pathname = usePathname();
  // A page change from anywhere (a bottom bar link, Back) closes the sheet.
  const [at, setAt] = useState(pathname);
  if (at !== pathname) {
    setAt(pathname);
    setMoreOpen(false);
  }
  return (
    <>
      <BottomBar moreOpen={moreOpen} onMore={() => setMoreOpen(true)} />
      <MoreSheet open={moreOpen} onOpenChange={setMoreOpen} />
    </>
  );
}

function SearchDialog() {
  const { isOpen, initialQuery, setSearchOpen } = useSearch();
  return <GlobalSearchModal open={isOpen} onOpenChange={setSearchOpen} initialQuery={initialQuery} />;
}

/**
 * The learner application shell (Phase 1B.1), adapted from the reference dashboard: a sticky
 * sidebar that collapses to an icon rail on desktop, a compact top bar, and the content area. From
 * 721 to 1059px the sidebar is always the rail and the full list opens as a drawer; on phones a
 * bottom bar holds four destinations and More opens a sheet with the rest and the study context
 * (1B.11B). The shell renders at once and stays put while pages and their sections load.
 */
export function LearnerShell({ children }: { children: ReactNode }) {
  const fold = useAutoFold(isFoldPath(usePathname()));
  return (
    <LearnerProvider>
      <div className="ls" data-fold={fold ? "" : undefined}>
        <a className="skip-link" href="#main-content">
          Skip to main content
        </a>
        <aside className="ls__side" aria-label="Sidebar">
          <SidebarContent placement="side" />
        </aside>
        <div className="ls__main">
          <TopBar />
          <main id="main-content" className="ls__content" tabIndex={-1}>
            <SessionGate>{children}</SessionGate>
          </main>
        </div>
        <PhoneNav />
        <NavDrawer />
        <ContextDialog />
        <SearchDialog />
        {process.env.NODE_ENV !== "production" && PrototypeStates ? <PrototypeStates /> : null}
      </div>
    </LearnerProvider>
  );
}
