import type { ReactNode } from "react";
import "../../(focus)/focus.css";

/**
 * Onboarding under the site's own header and footer (owner brief, 14 Dec 2026: the same header on
 * every regular page, `/learn/welcome` included). The steps keep their focused, single-column page.
 */
export default function WelcomeLayout({ children }: { children: ReactNode }) {
  return children;
}
