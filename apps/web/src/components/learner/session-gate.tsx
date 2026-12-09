"use client";

import { routes } from "@/lib/routes";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useLearnerUi } from "./learner-context";

/** Placeholder rows in the content area while the tab's demo session is read (no fake progress). */
export function ContentSkeleton({ label = "Loading your learner area" }: { label?: string }) {
  return (
    <div className="lpage" aria-busy="true">
      <p className="sr-only" role="status">
        {label}
      </p>
      <div className="lskel lskel--title" />
      <div className="lskel lskel--line" />
      <div className="lskel-grid">
        <div className="lskel lskel--block" />
        <div className="lskel lskel--block" />
        <div className="lskel lskel--block" />
      </div>
    </div>
  );
}

function currentPath(pathname: string | null): string {
  const search = typeof window === "undefined" ? "" : window.location.search;
  return `${pathname ?? routes.learn()}${search}`;
}

/**
 * Prototype stand-in for a server session check. Not a security boundary: anything in this tab can
 * change it, and real pages will be protected on the server (BLUEPRINT). Without a signed-in demo
 * account it sends the student to sign in, returning here afterwards; without study preferences it
 * sends them to onboarding once. The shell around it stays on screen throughout.
 */
export function SessionGate({ children }: { children: ReactNode }) {
  const { state, signingOut } = useLearnerUi();
  const pathname = usePathname();
  const router = useRouter();
  const needsProfile = state.status === "ready" && state.session.profile === null;

  useEffect(() => {
    if (signingOut.current) return;
    if (state.status === "signed-out") {
      router.replace(routes.signIn(currentPath(pathname)));
    } else if (needsProfile) {
      const here = currentPath(pathname);
      router.replace(routes.learnWelcome(here === routes.learn() ? null : here));
    }
  }, [state.status, needsProfile, pathname, router, signingOut]);

  if (state.status === "loading") return <ContentSkeleton />;
  if (state.status === "signed-out") {
    return (
      <div className="lpage">
        <div className="lgate" role="status">
          <h1 className="lgate__title">Sign in to open your learner area</h1>
          <p>Taking you to sign in. Free past papers and the reader stay open without an account.</p>
          <div className="ph__ctas">
            <Link className="btn btn--primary btn--md" href={routes.signIn(currentPath(pathname))}>
              Sign in
            </Link>
            <Link className="btn btn--neutral btn--md" href="/">
              PapaCambridge home
            </Link>
          </div>
        </div>
      </div>
    );
  }
  if (needsProfile) return <ContentSkeleton label="Opening the welcome steps" />;
  return children;
}
