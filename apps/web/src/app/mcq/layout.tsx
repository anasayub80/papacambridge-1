import type { ReactNode } from "react";
import "../video.css";
import "../assistant.css";
import "./mcq.css";

/** Multiple-choice practice (Phase 1B.3): its pages share one route stylesheet. */
export default function McqLayout({ children }: { children: ReactNode }) {
  return children;
}
