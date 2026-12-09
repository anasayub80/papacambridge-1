import { ContentSkeleton } from "@/components/learner/session-gate";

/** Route-level loading inside the shell: the sidebar and top bar stay; only the content waits. */
export default function LearnerLoading() {
  return <ContentSkeleton label="Loading page" />;
}
