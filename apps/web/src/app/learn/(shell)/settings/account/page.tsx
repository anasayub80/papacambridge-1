import { PersonalDetails } from "@/components/account/personal-details";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Personal details" };

export default function PersonalDetailsPage() {
  return <PersonalDetails />;
}
