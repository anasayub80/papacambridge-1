"use client";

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

/** Renders the public header or footer everywhere except inside a workspace. */
export function SiteChrome({ children }: { children: ReactNode }) {
  return isWorkspacePath(usePathname()) ? null : children;
}
