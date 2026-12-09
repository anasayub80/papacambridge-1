"use client";

import { routes } from "@/lib/routes";
import { ErrorState } from "@papacambridge/ui";
import Link from "next/link";

/**
 * A failure inside a learner page. The shell, navigation and session stay as they were; nothing
 * here says the student was signed out.
 */
export default function LearnerError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="lpage">
      <ErrorState
        title="This page couldn't load"
        description="Something went wrong while showing this page. You're still signed in to the demo, and your subjects are unchanged. Try again, or go to Home."
        onRetry={retry}
      />
      <p className="lnote-line">
        <Link href={routes.learn()}>Go to Home</Link> · <Link href={routes.help()}>Help centre</Link>
      </p>
    </div>
  );
}
