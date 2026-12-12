import { LearnerProPage } from "@/components/learner/account-pages";
import { STUDENT_PLAN } from "@/data/pricing";
import type { Metadata } from "next";
import "../../../pro/pro.css";
import "../../account.css";

export const metadata: Metadata = { title: STUDENT_PLAN };

/** Pro inside the account area (1B.2, extended in 1B.10E): the settings column joins it on wide screens. */
export default function LearnerProRoute() {
  return <LearnerProPage />;
}
