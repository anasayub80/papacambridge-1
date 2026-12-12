"use client";

import "./admin.css";
import { ThemeToggle } from "@/components/header/theme-toggle";
import { useSearch } from "@/context/search-provider";
import { getRole } from "@/data/admin/roles";
import { BrandMark, ModalDialog } from "@papacambridge/ui";
import { Check, EyeOff, Menu, PanelLeftClose, PanelLeftOpen, Search, X } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useEffect, useState, type ReactNode } from "react";
import { AdminProvider, useAdminRail, useAdminUi } from "./admin-context";
import { activeAdminNavId, adminCrumbs, getNavItem, previewShows } from "./nav-config";
import { PageHeader } from "./page-parts";
import { AdminSidebar } from "./sidebar";
import { StaffMenu } from "./staff-menu";

// Opened by few visits: loaded when first opened.
const AdminSearch = dynamic(() => import("./admin-search").then((module) => module.AdminSearch));
// Reviewer-only (role preview, section states): never in a production build.
const ReviewerControls =
  process.env.NODE_ENV !== "production" ? dynamic(() => import("./reviewer-controls").then((module) => module.ReviewerControls)) : null;

function typing(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
}

/** From 1280px: fold the sidebar to the icon rail or open it again (also the [ key). */
function RailToggle() {
  const [rail, toggle] = useAdminRail();
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "[" || event.metaKey || event.ctrlKey || event.altKey || typing(event.target)) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"]') || window.matchMedia?.("(max-width: 1279.98px)").matches) return;
      event.preventDefault();
      toggle();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);
  const label = rail ? "Expand sidebar" : "Collapse sidebar";
  const Icon = rail ? PanelLeftOpen : PanelLeftClose;
  return (
    <button type="button" className="aib atb__rail" aria-expanded={!rail} aria-keyshortcuts="[" aria-label={label} title={`${label} ( [ )`} onClick={toggle}>
      <Icon width={20} height={20} strokeWidth={1.9} aria-hidden="true" />
    </button>
  );
}

function Crumbs() {
  const crumbs = adminCrumbs(usePathname());
  return (
    <nav className="acrumbs" aria-label="Breadcrumb">
      <ol>
        {crumbs.map((crumb, index) => {
          const last = index === crumbs.length - 1;
          return (
            <Fragment key={`${crumb.label}-${index}`}>
              {index ? (
                <li className="acrumbs__sep" aria-hidden="true">
                  /
                </li>
              ) : null}
              <li>{crumb.href && !last ? <Link href={crumb.href}>{crumb.label}</Link> : <span aria-current={last ? "page" : undefined}>{crumb.label}</span>}</li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}

function TopBar() {
  const { drawerOpen, setDrawerOpen } = useAdminUi();
  const { openSearch } = useSearch();
  return (
    <header className="atb">
      <div className="atb__where">
        <RailToggle />
        <button
          type="button"
          className="aib atb__menu"
          aria-label="Open navigation"
          aria-haspopup="dialog"
          aria-expanded={drawerOpen}
          onClick={() => setDrawerOpen(true)}
        >
          <Menu width={20} height={20} strokeWidth={1.9} aria-hidden="true" />
        </button>
        <Link href="/admin" className="atb__brand" aria-label="PapaCambridge admin dashboard">
          <BrandMark size="sm" />
        </Link>
        <Crumbs />
      </div>
      <div className="atb__end">
        {process.env.NODE_ENV !== "production" && ReviewerControls ? (
          <ReviewerControls />
        ) : (
          <span className="aproto">
            <span className="adot" aria-hidden="true" />
            Prototype
          </span>
        )}
        <button type="button" className="asearch" onClick={() => openSearch()} aria-label="Search the admin" title="Search (⌘K)">
          <Search width={18} height={18} strokeWidth={2} aria-hidden="true" />
          <span className="asearch__text" aria-hidden="true">
            Search pages and content
          </span>
          <kbd className="akbd" aria-hidden="true">
            ⌘K
          </kbd>
        </button>
        <ThemeToggle />
        <StaffMenu placement="bar" />
      </div>
    </header>
  );
}

/** Below 1280px: the full sidebar in a left drawer (focus trapped, Escape and the scrim close it). */
function NavDrawer() {
  const { drawerOpen, setDrawerOpen } = useAdminUi();
  const pathname = usePathname();
  // A page change from anywhere (Back, a link elsewhere) closes it.
  useEffect(() => setDrawerOpen(false), [pathname, setDrawerOpen]);
  return (
    <ModalDialog open={drawerOpen} onOpenChange={setDrawerOpen} title="Navigation" hideHeader placement="drawer-left" className="adr">
      <div className="adr__body">
        <button type="button" className="aib adr__close" aria-label="Close navigation" onClick={() => setDrawerOpen(false)}>
          <X width={20} height={20} strokeWidth={1.9} aria-hidden="true" />
        </button>
        <AdminSidebar placement="drawer" onNavigate={() => setDrawerOpen(false)} />
      </div>
    </ModalDialog>
  );
}

function SearchDialog() {
  const { isOpen, setSearchOpen } = useSearch();
  // Mounted (and its code fetched) on first use only.
  const [used, setUsed] = useState(false);
  if (isOpen && !used) setUsed(true);
  return used ? <AdminSearch open={isOpen} onOpenChange={setSearchOpen} /> : null;
}

/**
 * The role preview hides destinations a role would not use. Opening one anyway (a link or the
 * address bar) says so instead of showing it; in production the server decides access.
 */
function RoleGate({ children }: { children: ReactNode }) {
  const { role } = useAdminUi();
  const id = activeAdminNavId(usePathname());
  const item = id ? getNavItem(id) : null;
  if (!item || previewShows(item, role)) return children;
  return (
    <div className="aplanned">
      <PageHeader eyebrow="Role preview" title={item.label} lede={`The ${getRole(role).label} preview leaves this area out. Switch the role preview to see it. In production, the server decides who can open what.`} />
      <p className="amuted" style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <EyeOff width={16} height={16} strokeWidth={2} aria-hidden="true" />
        Hidden in this preview, not protected by it.
      </p>
    </div>
  );
}

function Toast() {
  const { toast } = useAdminUi();
  return (
    <div role="status" aria-live="polite">
      {toast ? (
        <div className="atoast">
          <Check width={18} height={18} strokeWidth={2.2} aria-hidden="true" />
          {toast}
        </div>
      ) : null}
    </div>
  );
}

/**
 * The admin application shell (Phase 1C.1B): a sticky sidebar that folds to an icon rail from
 * 1280px, the rail on its own from 960px with the full list in a drawer, and the drawer alone on
 * phones; a top bar with the breadcrumb, the prototype label, search, theme and the staff menu.
 * It renders at once and stays mounted while pages and their sections load. Sample staff only:
 * there is no staff sign-in and nothing here is authorization.
 */
export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <AdminProvider>
      <div className="as">
        <a className="skip-link" href="#main-content">
          Skip to main content
        </a>
        <aside className="as__side" aria-label="Sidebar">
          <AdminSidebar placement="side" />
        </aside>
        <div className="as__main">
          <TopBar />
          <main id="main-content" className="as__content" tabIndex={-1}>
            <div className="apage">
              <RoleGate>{children}</RoleGate>
            </div>
          </main>
        </div>
        <NavDrawer />
        <SearchDialog />
        <Toast />
      </div>
    </AdminProvider>
  );
}
