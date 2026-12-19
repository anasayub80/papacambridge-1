import { AccountLayout } from "@/components/account/account-layout";
import { LearnerShell } from "@/components/learner/learner-shell";
import { NOT_FOUND_METADATA } from "@/lib/not-found-metadata";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import "../../../account.css";

/*
 * Parents and guardians (Phase 1B.12B): the same learner shell and settings column as `(shell)/settings`,
 * in a route group of its own so that the prototype check below runs outside `(shell)/loading.tsx`'s
 * Suspense boundary. Inside that boundary a page's notFound() streams the not-found screen with status
 * 200; here a default production build answers a real 404 for every /learn/settings/guardians address,
 * as /parent does (unless built with PC_PARENT_PROTOTYPE=1). Pages repeat the check at their imports.
 * Moving between this section and another settings section mounts the shell again (same look).
 */
const BUILT = process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1";

export function generateMetadata(): Metadata {
  // Without the prototype, the same title and robots as any other missing page (app/not-found.tsx).
  return BUILT ? {} : NOT_FOUND_METADATA;
}

export default function GuardiansLayout({ children }: { children: ReactNode }) {
  if (!BUILT) notFound();
  return (
    <LearnerShell>
      <AccountLayout>{children}</AccountLayout>
    </LearnerShell>
  );
}
