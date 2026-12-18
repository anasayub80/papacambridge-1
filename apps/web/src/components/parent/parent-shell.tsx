"use client";

import "./parent.css";
import { ThemeToggle } from "@/components/header/theme-toggle";
import { BrandMark } from "@papacambridge/ui";
import { Bell } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { AccountMenu } from "./account-menu";
import { ChildSwitcher } from "./child-switcher";
import { SignedOutEntry } from "./entry-screens";
import { getAccountDestination, isOpenWhileSignedOut, locationLinkId, parentLocation, PORTAL_NAME } from "./nav-config";
import { bellLabel } from "./notifications";
import { ParentProvider, useParentUi } from "./parent-context";
import { SectionNav } from "./section-nav";

// Reviewer-only (sample scenarios, section states): development builds with fixtures only.
const ReviewerControls =
  process.env.NODE_ENV !== "production" && process.env.PC_FIXTURES === "1"
    ? dynamic(() => import("./reviewer-controls").then((module) => module.ReviewerControls))
    : null;

function PrototypeLabel() {
  if (process.env.NODE_ENV !== "production" && process.env.PC_FIXTURES === "1" && ReviewerControls) return <ReviewerControls />;
  return (
    <span className="gd-proto gd-proto--static">
      <span className="gd-proto__dot" aria-hidden="true" />
      <span className="gd-proto__text">Prototype</span>
    </span>
  );
}

/**
 * The bell (1D.6): opens the notification centre, with the unread count as a badge and in its name.
 * The count is the scoped one (notifications.ts), so nothing restricted or ended is counted; while
 * the notifications load it shows no count rather than a zero.
 */
function NotificationBell() {
  const { notifications } = useParentUi();
  const pathname = usePathname();
  const destination = getAccountDestination("notifications");
  const unread = notifications.status === "ready" ? notifications.unread : null;
  const location = parentLocation(pathname);
  const here = location.kind === "account" && location.id === "notifications";
  return (
    <Link className="gd-ib gd-bell" href={destination.href} aria-label={bellLabel(unread)} aria-current={here ? "page" : undefined} title={destination.label}>
      <Bell width={20} height={20} strokeWidth={1.9} aria-hidden="true" />
      {unread ? (
        <span className="gd-bell__n" aria-hidden="true">
          {unread > 9 ? "9+" : unread}
        </span>
      ) : null}
    </Link>
  );
}

function TopBar() {
  const { view } = useParentUi();
  const signedIn = view.status !== "signed-out";
  return (
    <header className="gd-top" data-signed-in={signedIn || undefined}>
      <div className="gd-top__in">
        <div className="gd-top__start">
          <Link href="/parent" className="gd-top__brand" aria-label={`PapaCambridge ${PORTAL_NAME} home`}>
            <BrandMark size="sm" className="gd-top__word" />
            <BrandMark size="sm" showWordmark={false} className="gd-top__mark" />
          </Link>
          <span className="gd-portal">{PORTAL_NAME}</span>
          {signedIn ? (
            <>
              <span className="gd-top__sep" aria-hidden="true">
                /
              </span>
              <ChildSwitcher />
            </>
          ) : null}
        </div>
        <div className="gd-top__end">
          <PrototypeLabel />
          {view.status === "signed-in" ? <NotificationBell /> : null}
          <span className="gd-top__theme">
            <ThemeToggle />
          </span>
          <AccountMenu />
        </div>
      </div>
    </header>
  );
}

/** Says which child is showing when the child changes (switcher, links, Back), for screen readers. */
function ChildAnnouncer({ linkId }: { linkId: string | null }) {
  const { view, announce } = useParentUi();
  const previous = useRef<string | null>(linkId);
  useEffect(() => {
    const before = previous.current;
    previous.current = linkId;
    if (!linkId || !before || before === linkId) return;
    const child = view.linked.find((item) => item.id === linkId);
    if (child) announce(`Now showing ${child.name}, ${child.board} ${child.level}.`);
  }, [linkId, view.linked, announce]);
  return null;
}

function Main({ children }: { children: ReactNode }) {
  const { view, announcement } = useParentUi();
  const location = parentLocation(usePathname());
  const linkId = locationLinkId(location);
  const child = linkId ? (view.linked.find((item) => item.id === linkId) ?? null) : null;
  // The section row belongs to a child: shown while the link is read and when it is active, never
  // for an ended or unknown link (that page is "not available") or a section that does not exist.
  // A child's own pages (what you can see, their plan) keep the row, with no section current.
  const childPath = (location.kind === "child" && location.section !== null) || location.kind === "child-page";
  const showSections = view.status !== "signed-out" && childPath && (view.status === "loading" || child !== null);
  // Once that child turns out unknown or ended, the row's space stays, empty, so the page doesn't jump (1D.7 PQA-013).
  const holdRow = view.status === "signed-in" && childPath && child === null;
  return (
    <>
      {showSections && linkId ? (
        <SectionNav linkId={linkId} name={child?.name ?? null} active={location.kind === "child" ? location.section : null} within={location.kind === "child" && Boolean(location.subject ?? location.result ?? location.period)} />
      ) : holdRow ? (
        <div className="gd-nav gd-nav--held" aria-hidden="true" />
      ) : null}
      <main id="main-content" className="gd-main" tabIndex={-1}>
        <div className="gd-page">{view.status === "signed-out" && !isOpenWhileSignedOut(location) ? <SignedOutEntry /> : children}</div>
      </main>
      <ChildAnnouncer linkId={linkId} />
      <div className="sr-only" role="status" aria-live="polite">
        {announcement}
      </div>
    </>
  );
}

/**
 * The Parent / Guardian Portal shell (Phase 1D.2): a top bar (logo, "Parent / Guardian", the child
 * switcher, the bell, theme and the account menu) and one section row per child; no sidebar, public
 * header or footer, board picker, cart or bottom bar (G3). It renders at once and stays mounted while
 * pages and their sections load. A sample guardian only: no sign-in, linking or authorization exists.
 */
export function ParentShell({ children }: { children: ReactNode }) {
  return (
    <ParentProvider>
      <div className="gd">
        <a className="skip-link" href="#main-content">
          Skip to main content
        </a>
        <TopBar />
        <Main>{children}</Main>
      </div>
    </ParentProvider>
  );
}
