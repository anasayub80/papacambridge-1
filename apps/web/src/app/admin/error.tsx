"use client";

import { ErrorState } from "@papacambridge/ui";

/** A page that failed inside the admin: the shell and navigation keep working. */
export default function AdminError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorState title="This page didn’t load" description="The rest of the admin still works. Try again, or choose another page." onRetry={reset} />;
}
