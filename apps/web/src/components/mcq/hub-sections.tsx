"use client";

import { answeredCount, modeLabel, sourceLabel } from "@/lib/mcq/attempt";
import { useMcqOwner, useOwnerAttempts } from "@/lib/mcq/attempt-store";
import { deriveMistakes } from "@/lib/mcq/progress";
import { solveHref } from "@/lib/mcq/links";
import { useSavedQuestions } from "@/lib/mcq/saved";
import { useHydrated } from "@/lib/tab-store";
import { Bookmark, ChevronRight, History, RotateCcw } from "lucide-react";
import Link from "next/link";
import { isSignedIn, useDemoAccount } from "@/lib/demo-state";
import { mcqReviewHref } from "@/lib/mcq-review";
import { useMemo } from "react";

export { resultsHref, solveHref, subjectParts } from "@/lib/mcq/links";

/** Unfinished attempts in this tab, newest first. Renders nothing when there are none. */
export function ContinueAttempts({ limit = 3, from, headingId = "mq-continue-heading" }: { limit?: number; from?: string | null; headingId?: string }) {
  const hydrated = useHydrated();
  const { owner } = useMcqOwner();
  const attempts = useOwnerAttempts(owner);
  const open = attempts.filter((a) => a.status === "in-progress").slice(0, limit);
  if (!hydrated || !open.length) return null;
  return (
    <section className="pg__block" aria-labelledby={headingId}>
      <h2 id={headingId} className="pg-h2">
        Continue where you left off
      </h2>
      <ul className="rows">
        {open.map((attempt) => (
          <li key={attempt.id}>
            <Link href={solveHref(attempt, from)} className="row-link">
              <RotateCcw className="row-link__ic" width={20} height={20} strokeWidth={2} aria-hidden="true" />
              <span className="row-link__txt">
                <span className="row-link__title">{attempt.title}</span>
                <span className="row-link__sub">
                  {sourceLabel(attempt.source)} · {modeLabel(attempt.mode)} · {answeredCount(attempt)} of {attempt.questionIds.length} answered
                </span>
              </span>
              <span className="mq-go">Resume</span>
              <ChevronRight className="runs__go" width={20} height={20} strokeWidth={2} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Links to history, mistakes and saved questions, with this tab's counts. */
export function YourPractice() {
  const hydrated = useHydrated();
  const { owner } = useMcqOwner();
  const attempts = useOwnerAttempts(owner);
  const saved = useSavedQuestions(owner);
  const mistakes = useMemo(() => deriveMistakes(attempts).active.length, [attempts]);
  const done = attempts.filter((a) => a.status === "submitted").length;
  const count = (n: number, one: string, many: string) => (hydrated ? (n === 1 ? `1 ${one}` : `${n} ${many}`) : "");
  // Signed in, these open the learner area's history, mistakes and saved lists (Q6, 1B.11E).
  const signedIn = isSignedIn(useDemoAccount());
  const items = [
    { href: mcqReviewHref("history", signedIn), icon: History, title: "Attempt history", sub: count(done, "finished attempt", "finished attempts") || "Every attempt in this tab" },
    { href: mcqReviewHref("mistakes", signedIn), icon: RotateCcw, title: "Mistakes", sub: count(mistakes, "question to practise again", "questions to practise again") || "Questions you got wrong" },
    { href: mcqReviewHref("saved", signedIn), icon: Bookmark, title: "Saved questions", sub: count(saved.length, "saved question", "saved questions") || "Questions you saved" },
  ];
  return (
    <section className="pg__block" aria-labelledby="mq-yours-heading">
      <h2 id="mq-yours-heading" className="pg-h2">
        Your practice
      </h2>
      <ul className="rows">
        {items.map((item) => (
          <li key={item.href}>
            <Link href={item.href} className="row-link">
              <item.icon className="row-link__ic" width={20} height={20} strokeWidth={2} aria-hidden="true" />
              <span className="row-link__txt">
                <span className="row-link__title">{item.title}</span>
                <span className="row-link__sub">{item.sub}</span>
              </span>
              <ChevronRight className="runs__go" width={20} height={20} strokeWidth={2} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
