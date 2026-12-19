import { ContentSkeleton } from "@/components/learner/session-gate";

/** Route-level loading, as in `(shell)/loading.tsx`, but inside the settings column: only the content waits. */
export default function GuardiansLoading() {
  return <ContentSkeleton label="Loading page" />;
}
