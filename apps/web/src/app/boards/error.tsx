"use client";

import { routes } from "@/lib/routes";
import { ErrorState, buttonClasses } from "@papacambridge/ui";
import Link from "next/link";

/** A failure inside the board pages keeps the header, board choice and footer in place. */
export default function BoardsError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="mx-auto max-w-[1200px] px-4 sm:px-6 py-16">
      <ErrorState
        title="This page couldn't load"
        description="Something went wrong on our side. Your exam board is still selected. Try again, or go back to the list of boards."
        onRetry={retry}
      />
      <div className="flex justify-center">
        <Link href={routes.boards()} className={buttonClasses({ variant: "ghost", size: "sm" })}>
          All exam boards
        </Link>
      </div>
    </div>
  );
}
