import { ResourcesHub } from "@/components/learner/hubs";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Courses and resources" };

export default function LearnerResourcesPage() {
  return <ResourcesHub />;
}
