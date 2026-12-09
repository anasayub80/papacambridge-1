import { LearnerShell } from "@/components/learner/learner-shell";
import type { ReactNode } from "react";

/**
 * Learner application shell: stays mounted while pages under it change and load. The collapsed
 * sidebar preference is restored before paint by the root layout's boot script.
 */
export default function LearnerShellLayout({ children }: { children: ReactNode }) {
  return <LearnerShell>{children}</LearnerShell>;
}
