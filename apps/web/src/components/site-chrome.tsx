"use client";

import { isFocusedPath } from "@/lib/focused-paths";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** The paper reader (`…/past-papers/<item>`) and the lesson-player prototype are full-window
 *  workspaces with their own headers. */
export function isWorkspacePath(pathname: string | null): boolean {
  const path = pathname ?? "";
  return (
    /^\/boards\/[^/]+\/[^/]+\/[^/]+\/past-papers\/[^/]+\/?$/.test(path) ||
    /^\/prototype\/course-player\/[^/]+\/?$/.test(path)
  );
}

/** Renders the public header or footer everywhere except inside a workspace, and on the focused
 *  checkout and account screens (Phase 1A.7), which have their own minimal shell. */
export function SiteChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return isWorkspacePath(pathname) || isFocusedPath(pathname) ? null : children;
}
