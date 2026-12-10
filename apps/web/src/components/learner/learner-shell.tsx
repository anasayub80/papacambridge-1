"use client";

import { ThemeToggle } from "@/components/header/theme-toggle";
import { GlobalSearchModal } from "@/components/search/global-search";
import { useSearch } from "@/context/search-provider";
import { useTheme } from "@/context/theme-provider";
import { resolveSubject, subjectLabel } from "@/data/learner";
import { useSidebarRail } from "@/lib/learner-state";
import { routes } from "@/lib/routes";
import { BrandMark, ModalDialog, ThemeSwitch } from "@papacambridge/ui";
import { Ellipsis, Menu, PanelLeftClose, PanelLeftOpen, Search, X } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { AccountMenu } from "./account-menu";
import { ContextDialog } from "./context-dialog";
import { LearnerProvider, useLearnerUi } from "./learner-context";
import { activeNavId, LEARNER_NAV_ITEMS } from "./nav-config";
import { ACCOUNT_SECTIONS, activeAccountSection } from "@/components/account/account-nav";
import { SessionGate } from "./session-gate";
import { ContextButton, SidebarContent } from "./sidebar";

const PrototypeStates =
  process.env.NODE_ENV !== "production"
    ? dynamic(() => import("./prototype-states").then((module) => module.PrototypeStates), { ssr: false })
    : null;

/** Where the student is, for the top bar: "My subjects / Mathematics 0580". */
function useWhere(): { section: string; detail: string | null } {
  const pathname = usePathname() ?? "";
  const id = activeNavId(pathname);
  const item = LEARNER_NAV_ITEMS.find((entry) => entry.id === id);
  const subjectPath = pathname.match(/^\/learn\/subjects\/([^/]+\/[^/]+\/[^/]+)(?:\/topics\/[^/]+)?\/?$/);
  const subject = subjectPath ? resolveSubject(subjectPath[1]!) : null;
  // Settings sections (1B.10) name themselves after "Settings"; Pro is its own sidebar entry.
  const account = id === "settings" ? activeAccountSection(pathname) : null;
  const accountLabel = account && account !== "overview" ? (ACCOUNT_SECTIONS.find((section) => section.id === account)?.label ?? null) : null;
  return { section: item?.label ?? "Learner area", detail: subject ? subjectLabel(subject.subject) : accountLabel };
}

function typing(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
}

/** Desktop: collapse or expand the sidebar (also the [ key). Hidden below 1060px. */
function RailToggle() {
  const [rail, toggle] = useSidebarRail();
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

function TopBar() {
  const { section, detail } = useWhere();
  const { openSearch } = useSearch();
  const { drawerOpen, setDrawerOpen } = useLearnerUi();
  return (
    <header className="ltb">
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
        <p className="ltb__crumb">
          <span className="ltb__crumb-root">My learning</span>
          <span className="ltb__sep" aria-hidden="true">
            /
          </span>
          {detail ? (
            <>
              <span className="ltb__crumb-mid">{section}</span>
              <span className="ltb__sep" aria-hidden="true">
                /
              </span>
              <span className="ltb__here">{detail}</span>
            </>
          ) : (
            <span className="ltb__here">{section}</span>
          )}
        </p>
        <ContextButton variant="bar" />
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

/** Phones: the four most used destinations, with everything else under More (the drawer). */
function BottomBar() {
  const pathname = usePathname();
  const active = activeNavId(pathname);
  const { drawerOpen, setDrawerOpen } = useLearnerUi();
  const items = LEARNER_NAV_ITEMS.filter((item) => item.bottomBar);
  const inMore = active !== null && !items.some((item) => item.id === active);
  return (
    <nav className="lbb" aria-label="Learner shortcuts">
      <ul>
        {items.map((item) => {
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
            aria-expanded={drawerOpen}
            data-current={inMore ? "" : undefined}
            onClick={() => setDrawerOpen(true)}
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

/** Tablets and phones: the full sidebar in a left drawer (focus trapped, Escape closes). */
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

function SearchDialog() {
  const { isOpen, initialQuery, setSearchOpen } = useSearch();
  return <GlobalSearchModal open={isOpen} onOpenChange={setSearchOpen} initialQuery={initialQuery} />;
}

/**
 * The learner application shell (Phase 1B.1), adapted from the reference dashboard: a sticky
 * sidebar that collapses to an icon rail on desktop, a compact top bar, and the content area. From
 * 721 to 1059px the sidebar is always the rail and the full list opens as a drawer; on phones a
 * bottom bar holds the main destinations and More opens the same drawer. The shell renders at once
 * and stays put while pages and their sections load.
 */
export function LearnerShell({ children }: { children: ReactNode }) {
  return (
    <LearnerProvider>
      <div className="ls">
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
        <BottomBar />
        <NavDrawer />
        <ContextDialog />
        <SearchDialog />
        {process.env.NODE_ENV !== "production" && PrototypeStates ? <PrototypeStates /> : null}
      </div>
    </LearnerProvider>
  );
}
