"use client";

import { learnerSubjectHref } from "@/data/learner";
import { routes } from "@/lib/routes";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { ProgressPage } from "./progress-page";
import { subjectName } from "./parts";

/** A subject's progress page: the same views as My Progress, for this subject only. */
export function SubjectProgressPage({ subjectKey }: { subjectKey: string }) {
  return (
    <ProgressPage
      lockedSubject={subjectKey}
      head={() => (
        <p className="prg-back">
          <Link href={learnerSubjectHref(subjectKey)}>
            <ArrowLeft width={16} height={16} strokeWidth={2} aria-hidden="true" />
            {subjectName(subjectKey)} workspace
          </Link>
          <Link href={routes.learnProgress()}>All subjects&rsquo; progress</Link>
        </p>
      )}
    />
  );
}
