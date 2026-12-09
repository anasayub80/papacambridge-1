import { FocusShell } from "@/components/focus/focus-shell";
import type { ReactNode } from "react";
import "../../(focus)/focus.css";

/** Onboarding uses the focused shell (logo, one way back, theme): no navigation to get lost in. */
export default function WelcomeLayout({ children }: { children: ReactNode }) {
  return <FocusShell>{children}</FocusShell>;
}
