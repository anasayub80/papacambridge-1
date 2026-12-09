import { FocusShell } from "@/components/focus/focus-shell";
import type { ReactNode } from "react";
import "./focus.css";

/** Checkout and account screens (Phase 1A.7): the focused shell instead of the site header and footer. */
export default function FocusLayout({ children }: { children: ReactNode }) {
  return <FocusShell>{children}</FocusShell>;
}
