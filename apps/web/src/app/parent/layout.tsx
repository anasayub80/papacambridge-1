import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

/*
 * The Parent / Guardian Portal prototype (Phase 1D.2): development builds and tests only. A
 * production build drops every parent import (the literal check below is folded at build time) and
 * every /parent URL, nested child URLs included, returns 404, unless it is built with
 * PC_PARENT_PROTOTYPE=1 for local QA (next.config `env`). Pages repeat the same check at their own
 * imports. A synthetic guardian and children only, under PC_FIXTURES: there is no guardian sign-in
 * or linking, and nothing here is authorization. See src/lib/parent-paths.ts.
 */
const ParentShell =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/parent/parent-shell").then((module) => module.ParentShell))
    : null;

export function generateMetadata(): Metadata {
  // Without the prototype, the same title and robots as any other missing page (app/not-found.tsx).
  if (!ParentShell) return { title: "Page not found", robots: { index: false, follow: false } };
  return {
    title: { default: "Parent / Guardian", template: "%s · Parent / Guardian · PapaCambridge" },
    description: "Prototype Parent / Guardian Portal with sample data. No guardian accounts, links or real student records exist.",
    robots: { index: false, follow: false },
  };
}

export default function ParentLayout({ children }: { children: ReactNode }) {
  if (!ParentShell) notFound();
  return <ParentShell>{children}</ParentShell>;
}
