"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** The paper reader (`…/past-papers/<item>`) is a full-screen workspace with its own header. */
export function isWorkspacePath(pathname: string | null): boolean {
  return /^\/boards\/[^/]+\/[^/]+\/[^/]+\/past-papers\/[^/]+\/?$/.test(pathname ?? "");
}

/** Renders the public header or footer everywhere except inside the reader workspace. */
export function SiteChrome({ children }: { children: ReactNode }) {
  return isWorkspacePath(usePathname()) ? null : children;
}
