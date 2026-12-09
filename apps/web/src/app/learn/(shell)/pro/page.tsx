import { LearnerProPage } from "@/components/learner/account-pages";
import type { Metadata } from "next";
import "../../../pro/pro.css";

export const metadata: Metadata = { title: "PapaCambridge Pro" };

export default function LearnerProRoute() {
  return <LearnerProPage />;
}
