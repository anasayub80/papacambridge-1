import { StudyShell } from "@/components/learning/study-shell";
import type { ReactNode } from "react";

/** Full-window study screens (Phase 1B.4): topical practice and flashcards, outside the learner shell. */
export default function StudyLayout({ children }: { children: ReactNode }) {
  return <StudyShell>{children}</StudyShell>;
}
