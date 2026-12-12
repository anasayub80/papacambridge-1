"use client";

import { isAdminPath } from "@/lib/admin-paths";
import { isAuthPath, isFocusedPath } from "@/lib/focused-paths";
import { isLearnerPath, isLearnerShellPath } from "@/lib/learner-paths";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** The paper reader (`…/past-papers/<item>`), answering a paper online (`…/<item>/answer`), the lesson-player
 *  prototype and the MCQ workspace are full-window workspaces with their own headers. */
export function isWorkspacePath(pathname: string | null): boolean {
  const path = pathname ?? "";
  return (
    /^\/boards\/[^/]+\/[^/]+\/[^/]+\/past-papers\/[^/]+(\/answer)?\/?$/.test(path) ||
    /^\/prototype\/course-player\/[^/]+\/?$/.test(path) ||
    /^\/mcq\/[^/]+\/[^/]+\/[^/]+\/solve\/?$/.test(path)
  );
}

/** Renders the public header or footer everywhere except inside a workspace, on the focused
 *  checkout and account screens (Phase 1A.7), which have their own minimal shell, and in the
 *  learner portal (Phase 1B.1) and the admin prototype (Phase 1C.1), which have their own
 *  application shells. */
export function SiteChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return isWorkspacePath(pathname) || isFocusedPath(pathname) || isLearnerPath(pathname) || isAdminPath(pathname) ? null : children;
}

/** The page's main landmark. The learner and admin shells render their own `<main>` beside their navigation, and the
 *  account shell its own between the theme toggle and its footer, so there it is left out here (one
 *  main landmark per page). */
export function SiteMain({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return isLearnerShellPath(pathname) || isAdminPath(pathname) || isAuthPath(pathname) ? children : <main id="main-content">{children}</main>;
}
