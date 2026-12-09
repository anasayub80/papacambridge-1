import { ContentSkeleton } from "@/components/learner/session-gate";
import { MyLibrary } from "@/components/my-library/my-library";
import { buildLibraryCatalog } from "@/data/library-catalog";
import type { Metadata } from "next";
import { Suspense } from "react";
import "../../library.css";

export const metadata: Metadata = { title: "My Library" };

/**
 * My Library (Phase 1B.5). The catalog facts the page needs (which products, courses, notes and
 * questions exist; course lessons; topic names) are built here on the server and passed as plain
 * data, so the browser never loads a catalog, question bank, PDF engine or video player for it.
 */
export default function LearnerLibraryPage() {
  return (
    <Suspense fallback={<ContentSkeleton label="Loading My Library" />}>
      <MyLibrary catalog={buildLibraryCatalog()} />
    </Suspense>
  );
}
