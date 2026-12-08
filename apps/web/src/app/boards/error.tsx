"use client";

import { routes } from "@/lib/routes";
import { ErrorState } from "@papacambridge/ui";
import Link from "next/link";

/** A failure inside the board pages keeps the header, board choice and footer in place. */
export default function BoardsError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="wrap pg pg--state">
      <ErrorState
        title="This page couldn't load"
        description="Something went wrong on our side. Your exam board is still selected. Try again, or go back to the list of boards."
        onRetry={retry}
      />
      <p className="pg__state-more">
        <Link className="link-arrow" href={routes.boards()}>
          All exam boards
        </Link>
      </p>
    </div>
  );
}
