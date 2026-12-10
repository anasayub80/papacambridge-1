"use client";

import { isExpired, progressCounts } from "@/lib/assessment/attempt";
import { attemptHref as examHref, resultsHref as examResultsHref } from "@/lib/assessment/links";
import { summarise } from "@/lib/assessment/results";
import { useOwnerExamAttempts } from "@/lib/assessment/store";
import { formatClock, remainingMs } from "@/lib/mcq/attempt";
import { useMcqOwner } from "@/lib/mcq/attempt-store";
import { routes } from "@/lib/routes";
import Link from "next/link";
import { useState } from "react";
import { ActivityRow, Section } from "./parts";

const EXAM_KIND = { mock: "Mock exam", custom: "Custom test", retry: "Practice retry" } as const;

/**
 * Real mock exams and tests in this tab (Phase 1B.8) that still need the student: unfinished ones,
 * and submitted ones whose written answers are waiting to be self-marked.
 */
export function UnfinishedExams() {
  const { owner } = useMcqOwner();
  const attempts = useOwnerExamAttempts(owner);
  const [now] = useState(() => Date.now());
  const waiting = attempts
    .filter((attempt) => attempt.status === "in-progress" || !summarise(attempt, now).complete)
    .slice(0, 3);
  if (!waiting.length) return null;
  return (
    <Section id="home-exams" title="Mock exams and tests" action={<Link className="lsec__link" href={routes.learnLibrary("history", { type: "exam" })}>All attempts</Link>}>
      <ul className="lacts">
        {waiting.map((attempt) => {
          const kind = EXAM_KIND[attempt.assessment.type];
          let detail: string;
          let href: string | null;
          if (attempt.status === "in-progress") {
            const counts = progressCounts(attempt);
            const left = attempt.timer.limitMs !== null ? remainingMs(attempt.timer, now) : null;
            detail = isExpired(attempt, now)
              ? `${kind} · time is up: open it to submit`
              : `${kind} · ${counts.answered} of ${counts.total} answered${left !== null ? ` · ${formatClock(left)} left` : ""}`;
            href = examHref(attempt);
          } else {
            const pending = summarise(attempt, now).pending.questions;
            detail = `${kind} · submitted · ${pending} question${pending === 1 ? "" : "s"} to mark`;
            href = examResultsHref(attempt);
          }
          return (
            <ActivityRow
              key={attempt.id}
              showWhen={false}
              item={{ id: attempt.id, kind: "exam", title: attempt.assessment.title, subjectKey: attempt.subjectKey, detail, progress: null, href, when: new Date(attempt.updatedAt).toISOString().slice(0, 10) }}
            />
          );
        })}
      </ul>
    </Section>
  );
}
