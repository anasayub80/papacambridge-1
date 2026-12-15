"use client";

import { ErrorState } from "@papacambridge/ui";

/** S23: a page that failed inside the portal. The shell, switcher and section row keep working; never "signed out". */
export default function ParentError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorState title="This page didn’t load" description="The rest of the portal still works. Try again, or choose another page." onRetry={reset} />;
}
