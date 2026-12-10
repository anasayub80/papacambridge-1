import type { Metadata } from "next";
import type { ReactNode } from "react";
import "../content.css";
import "./learn.css";
import "./learning.css";
import "../video.css";
import "../assistant.css";

export const metadata: Metadata = {
  title: { default: "My learning", template: "%s · My learning · PapaCambridge" },
  description: "Prototype learner area with a demo account and sample data. No real accounts exist yet.",
  robots: { index: false, follow: false },
};

/**
 * The learner portal (Phase 1B.1). The public header and footer are not rendered here (`SiteChrome`);
 * `(shell)` pages use the learner application shell and `welcome` the focused onboarding screen.
 * Prototype only: a demo session in this tab, no server session or authorization.
 */
export default function LearnLayout({ children }: { children: ReactNode }) {
  return children;
}
