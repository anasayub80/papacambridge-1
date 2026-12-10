import { HomeDashboard } from "@/components/learner/home-dashboard";
import "../progress.css";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Home" };

/** Learner Home (Phase 1B.1): demo session, sample data. */
export default function LearnerHomePage() {
  return <HomeDashboard />;
}
