import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

/*
 * The admin prototype (Phase 1C.1): development builds and tests only. A production build drops
 * every admin import (the literal check below is folded at build time) and /admin returns 404,
 * unless it is built with PC_ADMIN_PROTOTYPE=1 for local QA (next.config `env`). Pages repeat the
 * same check at their own imports. Synthetic data and a sample staff member only: there is no
 * staff sign-in, and nothing here is authorization. See src/lib/admin-paths.ts.
 */
const AdminShell =
  process.env.NODE_ENV !== "production" || process.env.PC_ADMIN_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/admin/admin-shell").then((module) => module.AdminShell))
    : null;

/** Before the first paint: the saved icon-rail preference (same names as components/admin/admin-context.tsx). */
const RAIL_BOOT_SCRIPT = `try{if(localStorage.getItem("pc_admin_sidebar")==="rail")document.documentElement.setAttribute("data-admin-rail","")}catch(e){}`;

export function generateMetadata(): Metadata {
  // Without the prototype, the same title and robots as any other missing page (app/not-found.tsx).
  if (!AdminShell) return { title: "Page not found", robots: { index: false, follow: false } };
  return {
    title: { default: "Admin", template: "%s · Admin · PapaCambridge" },
    description: "Prototype administration area with sample data. No staff accounts, permissions or real records exist.",
    robots: { index: false, follow: false },
  };
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  if (!AdminShell) notFound();
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: RAIL_BOOT_SCRIPT }} />
      <AdminShell>{children}</AdminShell>
    </>
  );
}
