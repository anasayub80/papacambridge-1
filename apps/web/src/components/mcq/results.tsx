"use client";

import type { BoardSlug } from "@/data/boards";
import { modeLabel, sourceLabel, spokenDuration, formatClock, type McqAttempt, type Outcome } from "@/lib/mcq/attempt";
import { useArrivalFocus } from "@/lib/arrival-focus";
import { mcqAttemptStore, startAttempt, useAttempt, useMcqOwner } from "@/lib/mcq/attempt-store";
import { accuracy, averagePerAnswer, MIN_TOPIC_SAMPLE } from "@/lib/mcq/marking";
import { claimGuestSaved } from "@/lib/mcq/saved";
import { routes } from "@/lib/routes";
import { useHydrated } from "@/lib/tab-store";
import { Skeleton } from "@papacambridge/ui";
import { CircleCheck, CircleDashed, CircleX, Eye } from "lucide-react";
import Link from "next/link";
import { McqReviewLink } from "./review-link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { WatchButton } from "@/components/video-learning/watch-button";
import { questionVideos, type VideoResource } from "@/data/video/model";
import { videoHref } from "@/lib/video/links";
import { Facts } from "./start-panel";

export interface ResultsContext {
  readonly board: BoardSlug;
  readonly qualification: string;
  readonly subject: string;
  readonly subjectKey: string;
  readonly subjectLabel: string;
  readonly topicNames: Readonly<Record<string, string>>;
  /** Paper id → its page slug, for "try the whole paper again". */
  readonly paperSlugs: Readonly<Record<string, string>>;
  /** The subject's videos that explain multiple-choice questions (1B.6). */
  readonly videos?: readonly VideoResource[];
}

const OUTCOME_TEXT: Record<Outcome, string> = {
  correct: "Correct",
  incorrect: "Incorrect",
  unanswered: "Not answered",
  revealed: "Revealed (no mark)",
};

function OutcomeIcon({ outcome }: { outcome: Outcome }) {
  const props = { width: 14, height: 14, strokeWidth: 2.25, "aria-hidden": true } as const;
  if (outcome === "correct") return <CircleCheck {...props} />;
  if (outcome === "incorrect") return <CircleX {...props} />;
  if (outcome === "revealed") return <Eye {...props} />;
  return <CircleDashed {...props} />;
}

const submittedText = (time: number) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(time);

/** Results for one submitted attempt (Phase 1B.3). Read-only: results never change after marking. */
export function McqResults({ ctx, attemptId, titleId }: { ctx: ResultsContext; attemptId: string | null; titleId?: string }) {
  const hydrated = useHydrated();
  // A submitted exam opens this page with focus on <body>: start from the page's heading (QA-21).
  useArrivalFocus(titleId ?? "", Boolean(titleId));
  const attempt = useAttempt(attemptId);
  const { owner, signedIn } = useMcqOwner();
  const subjectHref = routes.mcqSubject(ctx.board, ctx.qualification, ctx.subject);

  if (!hydrated) return <Skeleton className="mqr-skel" />;
  if (!attempt || attempt.subjectKey !== ctx.subjectKey) {
    return (
      <div className="state mq-state">
        <p className="state__title">These results aren&rsquo;t in this tab</p>
        <p>Attempts are kept in the browser tab where they were made, and closing the tab clears them.</p>
        <div className="ph__ctas">
          <McqReviewLink kind="history" className="btn btn--md btn--outline">
            Your attempts
          </McqReviewLink>
          <Link href={subjectHref} className="btn btn--md btn--neutral">
            {ctx.subjectLabel} papers
          </Link>
        </div>
      </div>
    );
  }
  if (attempt.owner !== owner) {
    const guestAttempt = attempt.owner === "guest";
    return (
      <div className="state mq-state">
        <p className="state__title">{guestAttempt ? "You made this attempt before signing in" : "These results belong to another account"}</p>
        <p>
          {guestAttempt
            ? "Guest attempts stay separate from your account unless you choose to add them. Adding moves every guest attempt and saved question in this tab to your account."
            : "Sign in with the account that made the attempt to see them."}
        </p>
        <div className="ph__ctas">
          {guestAttempt && signedIn ? (
            <button
              type="button"
              className="btn btn--md btn--primary"
              onClick={() => {
                mcqAttemptStore.claimGuestAttempts(owner);
                claimGuestSaved(owner);
                mcqAttemptStore.flush();
              }}
            >
              Add guest attempts to this account
            </button>
          ) : (
            <Link href={routes.signIn(routes.mcqResults(ctx.board, ctx.qualification, ctx.subject, attempt.id))} className="btn btn--md btn--primary">
              Sign in
            </Link>
          )}
        </div>
      </div>
    );
  }
  if (attempt.status !== "submitted" || !attempt.result) {
    return (
      <div className="state mq-state">
        <p className="state__title">This attempt hasn&rsquo;t been submitted</p>
        <p>Results appear once you submit your answers.</p>
        <div className="ph__ctas">
          <Link href={routes.mcqSolve(ctx.board, ctx.qualification, ctx.subject, attempt.id)} className="btn btn--md btn--primary">
            Resume
          </Link>
        </div>
      </div>
    );
  }
  return <ResultsBody ctx={ctx} attempt={attempt} owner={owner} signedIn={signedIn} />;
}

function ResultsBody({ ctx, attempt, owner, signedIn }: { ctx: ResultsContext; attempt: McqAttempt; owner: string; signedIn: boolean }) {
  const router = useRouter();
  const result = attempt.result!;
  const percent = accuracy(result);
  const average = averagePerAnswer(result);
  const reviewHref = (q?: number) => routes.mcqSolve(ctx.board, ctx.qualification, ctx.subject, attempt.id, { q: q ?? null });
  const numbered = attempt.questionIds.map((id, index) => ({ id, number: index + 1, outcome: result.perQuestion[id]! }));
  const wrong = numbered.filter((q) => q.outcome.outcome === "incorrect" || q.outcome.outcome === "revealed");
  const unanswered = numbered.filter((q) => q.outcome.outcome === "unanswered");
  const retried = numbered.filter((q) => q.outcome.retried).length;
  const paperSlug = attempt.paperId ? ctx.paperSlugs[attempt.paperId] : undefined;
  const resultsHref = routes.mcqResults(ctx.board, ctx.qualification, ctx.subject, attempt.id);
  // Solution videos for this attempt's questions (1B.6), the ones to learn from first.
  const videoMap = questionVideos(ctx.videos ?? []);
  const RANK: Record<Outcome, number> = { incorrect: 0, revealed: 0, unanswered: 1, correct: 2 };
  const watchable = numbered
    .flatMap((q) => {
      const mapped = videoMap.get(q.id);
      const href = mapped ? videoHref(mapped.video, mapped.chapterId) : null;
      return mapped && href ? [{ ...q, mapped, href }] : [];
    })
    .sort((a, b) => RANK[a.outcome.outcome] - RANK[b.outcome.outcome] || a.number - b.number);

  const topics = useMemo(
    () =>
      [...result.topics]
        .map((t) => ({ ...t, name: ctx.topicNames[t.topicId] ?? "Other questions", enough: t.total >= MIN_TOPIC_SAMPLE }))
        .sort((a, b) => Number(b.enough) - Number(a.enough) || a.correct / a.total - b.correct / b.total || a.name.localeCompare(b.name)),
    [result.topics, ctx.topicNames],
  );

  const retry = (which: "incorrect" | "unanswered") => {
    const ids = (which === "incorrect" ? wrong : unanswered).map((q) => q.id);
    if (!ids.length) return;
    const next = startAttempt({
      owner,
      subjectKey: attempt.subjectKey,
      title: attempt.title,
      source: { kind: "retry", of: attempt.id, which },
      paperId: attempt.paperId,
      contentVersion: attempt.contentVersion,
      questionIds: ids,
      mode: "practice",
    });
    router.push(routes.mcqSolve(ctx.board, ctx.qualification, ctx.subject, next.id, { from: resultsHref }));
  };

  return (
    <div className="mqr">
      <section className="mqr-score" aria-labelledby="mqr-score-heading">
        <h2 id="mqr-score-heading" className="sr-only">
          Your score
        </h2>
        <p className="mqr-score__marks">
          <span className="mqr-score__big">{result.marks}</span>
          <span className="mqr-score__of">/ {result.maxMarks} marks</span>
        </p>
        <p className="mqr-score__line">
          {percent === null ? "No questions answered" : `${percent}% of your answers were correct`} · {modeLabel(attempt.mode)}
          {attempt.source.kind !== "paper" ? ` · ${sourceLabel(attempt.source)}` : ""}
        </p>
        <p className="mqr-score__meta">
          Submitted {attempt.submittedAt ? submittedText(attempt.submittedAt) : ""}
          {attempt.submitReason === "time" ? " automatically when the time ran out" : ""}. Results don&rsquo;t change after marking.
        </p>
        <div className="ph__ctas">
          <Link href={reviewHref()} className="btn btn--md btn--primary">
            Review answers
          </Link>
          {wrong.length ? (
            <Link href={reviewHref(wrong[0]!.number)} className="btn btn--md btn--outline">
              First incorrect: question {wrong[0]!.number}
            </Link>
          ) : null}
        </div>
      </section>

      <Facts
        items={[
          ["Correct", result.correct],
          ["Incorrect", result.incorrect],
          ["Not answered", result.unanswered],
          ...(result.revealed ? ([["Revealed", result.revealed]] as [string, number][]) : []),
          ["Time used", <span key="t" aria-label={spokenDuration(result.timeMs)}>{formatClock(result.timeMs)}</span>],
          ["Average per answer", average === null ? "Not enough answers" : <span key="a" aria-label={spokenDuration(average)}>{formatClock(average)}</span>],
          ["Grade estimate", "Not available"],
        ]}
      />
      <p className="mqr-note">
        No grade is estimated: sample papers have no published grade thresholds. One mark per question; no marks are taken away for wrong answers.
        {attempt.mode === "practice" ? " In practice, the first check decides the mark and Flash Reveal scores no mark." : ""}
        {retried ? ` You got ${retried} right on a later try.` : ""}
      </p>

      <section className="pg__block mqr-block" aria-labelledby="mqr-topics-heading">
        <h2 id="mqr-topics-heading" className="pg-h2">
          By topic
        </h2>
        <p className="pg-sub">Weakest first. Topics with fewer than {MIN_TOPIC_SAMPLE} questions in this attempt are too small to judge.</p>
        <ul className="mqr-topics">
          {topics.map((topic) => {
            const share = Math.round((topic.correct / topic.total) * 100);
            return (
              <li key={topic.topicId} className="mqr-topic" data-small={topic.enough ? undefined : ""}>
                <div className="mqr-topic__main">
                  <span className="mqr-topic__name">{topic.name}</span>
                  <span className="mqr-topic__score">
                    {topic.correct} of {topic.total} correct{topic.enough ? ` · ${share}%` : " · too few to judge"}
                  </span>
                </div>
                <span className="mqr-bar" aria-hidden="true">
                  <span className="mqr-bar__fill" style={{ width: `${share}%` }} />
                </span>
                <Link href={routes.mcqPractice(ctx.board, ctx.qualification, ctx.subject, { set: "topic", topic: topic.topicId })} className="mqr-topic__go">
                  Practise<span className="sr-only"> {topic.name}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="pg__block mqr-block" aria-labelledby="mqr-questions-heading">
        <h2 id="mqr-questions-heading" className="pg-h2">
          Question by question
        </h2>
        <ol className="mqr-grid">
          {numbered.map((q) => (
            <li key={q.id}>
              <Link href={reviewHref(q.number)} className="mqr-q" data-outcome={q.outcome.outcome} aria-label={`Question ${q.number}: ${OUTCOME_TEXT[q.outcome.outcome]}`}>
                <span>{q.number}</span>
                <OutcomeIcon outcome={q.outcome.outcome} />
              </Link>
            </li>
          ))}
        </ol>
        <ul className="mqr-legend" aria-label="Key">
          {(Object.keys(OUTCOME_TEXT) as Outcome[]).map((outcome) => (
            <li key={outcome} data-outcome={outcome}>
              <OutcomeIcon outcome={outcome} />
              {OUTCOME_TEXT[outcome]}
            </li>
          ))}
        </ul>
      </section>

      {watchable.length ? (
        <section className="pg__block mqr-block" aria-labelledby="mqr-videos-heading">
          <h2 id="mqr-videos-heading" className="pg-h2">
            Solution videos
          </h2>
          <p className="pg-sub">Questions you missed come first. Written explanations stay free in review.</p>
          <ul className="mqr-videos">
            {watchable.map((q) => (
              <li key={q.id} className="mqr-video" data-outcome={q.outcome.outcome}>
                <span className="mqr-video__q">
                  <OutcomeIcon outcome={q.outcome.outcome} />
                  Question {q.number}
                  <span className="mqr-video__outcome">{OUTCOME_TEXT[q.outcome.outcome]}</span>
                </span>
                <WatchButton
                  video={q.mapped.video}
                  chapterId={q.mapped.chapterId}
                  surface="question"
                  href={q.href}
                  from={resultsHref}
                  label="Watch solution"
                  returnLabel="Back to your results"
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="pg__block mqr-block" aria-labelledby="mqr-next-heading">
        <h2 id="mqr-next-heading" className="pg-h2">
          Keep going
        </h2>
        <div className="ph__ctas mqr-next">
          {wrong.length ? (
            <button type="button" className="btn btn--md btn--primary" onClick={() => retry("incorrect")}>
              Practise the {wrong.length} you got wrong
            </button>
          ) : null}
          {unanswered.length ? (
            <button type="button" className="btn btn--md btn--outline" onClick={() => retry("unanswered")}>
              Answer the {unanswered.length} you left
            </button>
          ) : null}
          {paperSlug ? (
            <Link href={routes.mcqPaper(ctx.board, ctx.qualification, ctx.subject, paperSlug)} className="btn btn--md btn--neutral">
              Try the whole paper again
            </Link>
          ) : null}
          <McqReviewLink kind="mistakes" subjectKey={ctx.subjectKey} className="btn btn--md btn--neutral">
            Your mistakes
          </McqReviewLink>
        </div>
        <p className="mqr-note">Retries are practice: you can check each answer. Each retry is a new attempt; these results stay as they are.</p>
        {!signedIn ? (
          <p className="mqr-note">
            Your attempts are kept in this browser tab only. If you <Link href={routes.signIn(routes.mcqResults(ctx.board, ctx.qualification, ctx.subject, attempt.id))}>sign in</Link>, you can choose to add them to your account.
          </p>
        ) : null}
      </section>
    </div>
  );
}
