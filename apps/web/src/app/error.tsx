"use client";

import { routes } from "@/lib/routes";
import { ErrorState } from "@papacambridge/ui";
import Link from "next/link";

/**
 * A failure anywhere outside the board pages (Phase 1A.7D). The header, footer, theme and board
 * choice stay; nothing here suggests the student was signed out or that the site is down.
 */
export default function AppError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="wrap pg pg--state">
      <ErrorState
        title="This page couldn't load"
        description="Something went wrong while showing this page. Your exam board, cart and theme are unchanged. Try again, or go back to the homepage."
        onRetry={retry}
      />
      <p className="pg__state-more">
        <Link className="link-arrow" href="/">
          PapaCambridge home
        </Link>
        <Link className="link-arrow" href={routes.help()}>
          Help centre
        </Link>
      </p>
    </div>
  );
}
