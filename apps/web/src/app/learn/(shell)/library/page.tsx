import { LibraryPage } from "@/components/learner/account-pages";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "My Library" };

export default function LearnerLibraryPage() {
  return <LibraryPage />;
}
