"use client";

import { isAdminPath } from "@/lib/admin-paths";
import { isAuthPath, isFocusedPath } from "@/lib/focused-paths";
import { isLearnerStudyPath } from "@/lib/learner-paths";
import { isParentPath } from "@/lib/parent-paths";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** The paper reader (`…/past-papers/<item>`), answering a paper online (`…/<item>/answer`),
 *  reading a yearly solved past paper (`…/yearly-solved-papers/<item>`), the lesson-player
 *  prototype and the MCQ workspace are full-window workspaces with their own headers. */
export function isWorkspacePath(pathname: string | null): boolean {
  const path = pathname ?? "";
  return (
    /^\/boards\/[^/]+\/[^/]+\/[^/]+\/past-papers\/[^/]+(\/answer)?\/?$/.test(path) ||
    /^\/boards\/[^/]+\/[^/]+\/[^/]+\/yearly-solved-papers\/[^/]+\/?$/.test(path) ||
    /^\/prototype\/course-player\/[^/]+\/?$/.test(path) ||
    /^\/mcq\/[^/]+\/[^/]+\/[^/]+\/solve\/?$/.test(path)
  );
}

/** Renders the public header or footer on every regular page, the learner area included (owner
 *  brief, 14 Dec 2026: one header, no separate dashboard header). Left out inside a workspace and
 *  the learner's full-window study screens, which keep their own bars, on the focused checkout and
 *  account screens (Phase 1A.7), and in the admin (Phase 1C.1) and Parent / Guardian (Phase 1D.2)
 *  prototypes, which have their own shells. */
export function SiteChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return isWorkspacePath(pathname) || isLearnerStudyPath(pathname) || isFocusedPath(pathname) || isAdminPath(pathname) || isParentPath(pathname) ? null : children;
}

/** The page's main landmark. The admin and guardian shells render their own `<main>` beside their navigation, and the
 *  account shell its own between the theme toggle and its footer, so there it is left out here (one
 *  main landmark per page). */
export function SiteMain({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return isAdminPath(pathname) || isParentPath(pathname) || isAuthPath(pathname) ? children : <main id="main-content">{children}</main>;
}
