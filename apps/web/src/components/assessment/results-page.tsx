"use client";

import { EmptyNote, PageHead, SampleFootnote } from "@/components/learner/parts";
import { ContentSkeleton } from "@/components/learner/session-gate";
import { ASSESSMENT_TYPE_LABELS } from "@/data/assessment/model";
import type { QuestionKind } from "@/data/learning/model";
import { withAutoMarks, type ExamAttempt, type RetryWhich } from "@/lib/assessment/attempt";
import { assessmentHomeHref, assessmentListHref, attemptHref } from "@/lib/assessment/links";
import {
  autoMarksFrom,
  lostMarks,
  previousAttempt,
  provisionalText,
  rankedTopics,
  RECOMMENDATIONS_SHOWN,
  summarise,
  type AttemptSummary,
  type Recommendation,
  type ReviewFilter,
  type RowState,
} from "@/lib/assessment/results";
import { examStore, useExamAttempt, useOwnerExamAttempts } from "@/lib/assessment/store";
import { findTestDefinition, startRetry } from "@/lib/assessment/test-store";
import { formatClock, spokenDuration } from "@/lib/mcq/attempt";
import { MIN_TOPIC_SAMPLE } from "@/lib/mcq/marking";
import { useStudyOwner } from "@/lib/owner";
import { useHydrated } from "@/lib/tab-store";
import { Check, CircleDashed, ClipboardCheck, Minus, PenLine, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { ResultsContext } from "./context";

/*
 * Results of one submitted attempt (Phase 1B.8C). Marks are reported by where they came from (the
 * multiple-choice key, the student's own marking) and never merged into an unexplained number:
 * until every written answer is marked the result says it is provisional, and pending written
 * questions are never counted as wrong. No grade is shown: sample papers have no thresholds.
 */

const when = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
/** "Motion", "Motion and Forces", "Motion, Forces and Energy". */
const names = (items: readonly string[]) => (items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);

/** Why a topic is listed, from this attempt's results only. */
function whyText(rec: Recommendation): string {
  const parts = [rec.answeredLost ? `${plural(rec.answeredLost, "answer")} lost marks` : "", rec.blank ? `${rec.blank} left blank` : ""].filter(Boolean);
  return `${rec.lost} of ${plural(rec.available, "mark")} not earned across ${plural(rec.questions, "question")} in this attempt${parts.length ? `: ${parts.join(" and ")}` : ""}.`;
}

const KIND_TEXT: Readonly<Record<QuestionKind, string>> = {
  mcq: "Multiple choice",
  short: "Short answer",
  structured: "Structured",
  calculation: "Calculation",
  extended: "Extended answer",
};

const STATE_TEXT: Readonly<Record<RowState, string>> = {
  correct: "Correct",
  incorrect: "Incorrect",
  unanswered: "Not answered",
  awaiting: "Awaiting your marking",
  "self-marked": "Marked by you",
  "awaiting-key": "Checking the key",
};

function StateIcon({ state }: { state: RowState }) {
  const props = { width: 16, height: 16, strokeWidth: 2.4, "aria-hidden": true } as const;
  if (state === "correct") return <Check {...props} />;
  if (state === "incorrect") return <X {...props} />;
  if (state === "awaiting") return <ClipboardCheck {...props} strokeWidth={2} />;
  if (state === "self-marked") return <PenLine {...props} strokeWidth={2} />;
  if (state === "unanswered") return <Minus {...props} />;
  return <CircleDashed {...props} strokeWidth={2} />;
}

export function ResultsPage({ ctx }: { ctx: ResultsContext }) {
  const params = useSearchParams();
  const hydrated = useHydrated();
  const { owner } = useStudyOwner();
  const attempt = useExamAttempt(params.get("attempt"));

  if (!hydrated) return <ContentSkeleton label="Loading your results" />;
  if (!attempt || attempt.owner !== owner || attempt.subjectKey !== ctx.subjectKey) {
    return (
      <div className="lpage">
        <PageHead title="Results not found" eyebrow={ctx.subjectLabel} />
        <EmptyNote
          title="These results aren't in this tab"
          action={
            <Link className="btn btn--sm btn--primary" href={ctx.mocksHref}>
              Mock exams
            </Link>
          }
        >
          Attempts and results are kept in this browser tab only, for the account that sat them. Closing the tab clears them, and another account&rsquo;s results are never shown.
        </EmptyNote>
      </div>
    );
  }
  if (attempt.status !== "submitted") {
    return (
      <div className="lpage">
        <PageHead title={attempt.assessment.title} eyebrow={`Results · ${ctx.subjectLabel}`} />
        <EmptyNote
          title="Not submitted yet"
          action={
            <Link className="btn btn--sm btn--primary" href={attemptHref(attempt) ?? ctx.mocksHref}>
              Resume
            </Link>
          }
        >
          Results appear once you submit. Your answers are saved in this tab.
        </EmptyNote>
      </div>
    );
  }
  return <Results key={attempt.id} attempt={attempt} ctx={ctx} owner={owner} />;
}

function Results({ attempt, ctx, owner }: { attempt: ExamAttempt; ctx: ResultsContext; owner: string }) {
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const all = useOwnerExamAttempts(owner);
  const [keyError, setKeyError] = useState(false);
  const [keyRound, setKeyRound] = useState(0);
  const [starting, setStarting] = useState(false);
  const cutoff = attempt.submittedAt ?? attempt.updatedAt;

  // The multiple-choice key's marks, once, straight after submission (they never change after).
  const keyed = attempt.questions.filter((q) => q.marking === "auto");
  const needsKey = attempt.auto === null && keyed.length > 0;
  useEffect(() => {
    if (!needsKey) return;
    let live = true;
    import("@/data/learning/schemes")
      .then((module) => module.loadSchemes(keyed.map((q) => q.id), Object.fromEntries(keyed.map((q) => [q.id, q.marks]))))
      .then((schemes) => {
        if (!live) return;
        const stored = examStore.find(attempt.id);
        const auto = stored ? autoMarksFrom(stored, schemes) : null;
        if (auto) examStore.mark(attempt.id, (a) => withAutoMarks(a, auto, Date.now()));
        else setKeyError(true);
      })
      .catch(() => live && setKeyError(true));
    return () => {
      live = false;
    };
    // keyed follows the attempt's frozen questions
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsKey, attempt.id, keyRound]);

  const summary = useMemo(() => summarise(attempt, cutoff), [attempt, cutoff]);
  const comparison = useMemo(() => previousAttempt(all, attempt, cutoff), [all, attempt, cutoff]);
  const ranked = useMemo(() => rankedTopics(summary, ctx.topics), [summary, ctx.topics]);
  const [allTopics, setAllTopics] = useState(false);
  const suggestions = allTopics ? ranked : ranked.slice(0, RECOMMENDATIONS_SHOWN);
  const more = ranked.slice(RECOMMENDATIONS_SHOWN);

  // "Lost marks" means answered but not given full marks, everywhere (`lostMarks`); blanks are "Not answered".
  const lost = summary.rows.filter((row) => lostMarks(row));
  const unanswered = summary.rows.filter((row) => row.state === "unanswered");
  const review = (params: { q?: number; filter?: ReviewFilter } = {}) => attemptHref(attempt, params) ?? ctx.mocksHref;
  const stored = attempt.assessment.type === "mock" ? null : findTestDefinition(owner, attempt.assessment.id);
  const calculator = ctx.mocks.find((mock) => mock.id === attempt.assessment.id)?.calculator ?? stored?.calculator ?? false;
  const home = assessmentHomeHref(attempt) ?? ctx.mocksHref;
  const list = assessmentListHref(attempt) ?? ctx.mocksHref;

  const retry = (which: RetryWhich, ids: readonly string[]) => {
    if (starting) return;
    setStarting(true);
    const next = startRetry({ source: attempt, which, questionIds: ids, syllabusVersion: ctx.syllabusVersion, calculator, from: pathname });
    const href = next ? attemptHref(next) : null;
    if (href) router.push(href);
    else setStarting(false);
  };
  const repeat = () => {
    if (!stored || starting) return;
    setStarting(true);
    const next = examStore.start(stored, { owner, timed: stored.minutes !== null, from: pathname });
    const href = attemptHref(next);
    if (href) router.push(href);
    else setStarting(false);
  };

  const typeLabel = ASSESSMENT_TYPE_LABELS[attempt.assessment.type];
  const otherMocks = ctx.mocks.filter((mock) => mock.id !== attempt.assessment.id);

  return (
    <div className="lpage">
      <nav aria-label="Breadcrumb" className="lcrumbs">
        <ol>
          <li>
            <Link href="/learn/subjects">My subjects</Link>
          </li>
          <li>
            <Link href={ctx.subjectHref}>{ctx.subjectLabel}</Link>
          </li>
          <li>
            <Link href={list}>{attempt.assessment.type === "mock" ? "Mock exams" : "Custom tests"}</Link>
          </li>
          <li aria-current="page">Results</li>
        </ol>
      </nav>
      <PageHead title={attempt.assessment.title} eyebrow={`${typeLabel} results · ${ctx.subjectLabel}`} />

      <div className="lstack xres">
        <section className="mqr-score xres-score" aria-labelledby="xres-score">
          <h2 id="xres-score" className="sr-only">
            Your marks
          </h2>
          <p className="xres-state">
            <span className={`tag ${summary.complete ? "tag--green" : "tag--amber"}`}>{summary.complete ? "Fully marked" : "Provisional"}</span>
            {summary.awaitingKey ? <span className="xres-state__note">Checking multiple-choice answers against the key…</span> : null}
          </p>
          <p className="mqr-score__marks">
            <span className="mqr-score__big">{summary.awarded}</span>
            <span className="mqr-score__of">/ {summary.max} marks</span>
          </p>
          <p className="mqr-score__line">{summary.complete ? `Every question is marked: ${summary.awarded} of ${summary.max} marks.` : provisionalText(summary)}</p>
          <p className="mqr-score__meta">
            Submitted {when.format(cutoff)}
            {attempt.submitReason === "time" ? ", automatically when the time ran out" : ""}. Your answers don&rsquo;t change after submitting; your own marks are yours to set.
          </p>
          {keyError ? (
            <p className="xres-warn" role="alert">
              The multiple-choice key didn&rsquo;t load, so those marks are still to come.{" "}
              <button type="button" className="mq-textbtn" onClick={() => setKeyRound((n) => n + 1)}>
                Try again
              </button>
            </p>
          ) : null}
          <div className="ph__ctas">
            {summary.pending.questions ? (
              <>
                <Link href={review({ filter: "awaiting" })} className="btn btn--md btn--primary">
                  Mark your written answers
                </Link>
                <Link href={review({ q: 1 })} className="btn btn--md btn--neutral">
                  Review answers
                </Link>
              </>
            ) : (
              <Link href={review({ q: 1 })} className="btn btn--md btn--primary">
                Review answers
              </Link>
            )}
          </div>
        </section>

        <Sources summary={summary} />

        {comparison ? <Comparison summary={summary} comparison={comparison} /> : null}

        <section className="lsec" aria-labelledby="xres-questions">
          <div className="lsec__head">
            <h2 className="lsec__title" id="xres-questions">
              Question by question
            </h2>
          </div>
          <div className="xres-jumps">
            {lost.length ? <Link href={review({ filter: "lost" })}>Lost marks ({lost.length})</Link> : null}
            {summary.pending.questions ? <Link href={review({ filter: "awaiting" })}>Awaiting marking ({summary.pending.questions})</Link> : null}
            {unanswered.length ? <Link href={review({ filter: "unanswered" })}>Not answered ({unanswered.length})</Link> : null}
            {attempt.flags.length ? <Link href={review({ filter: "flagged" })}>Flagged ({attempt.flags.length})</Link> : null}
          </div>
          <div className="xres-table-wrap">
            <table className="xres-table">
              <caption className="sr-only">Marks for each question</caption>
              <thead>
                <tr>
                  <th scope="col">Question</th>
                  <th scope="col">Topic</th>
                  <th scope="col">Marks</th>
                  <th scope="col">Result</th>
                  <th scope="col">
                    <span className="sr-only">Review</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {summary.rows.map((row) => (
                  <tr key={row.id} data-state={row.state}>
                    <th scope="row">
                      <span className="xres-q">{row.index + 1}</span>
                      <span className="xres-kind">{KIND_TEXT[row.kind]}</span>
                    </th>
                    <td className="xres-topic">{ctx.topics[row.topicId]?.name ?? "Other"}</td>
                    <td className="xres-marks pc-tabular">{row.score === null ? `– / ${row.max}` : `${row.score} / ${row.max}`}</td>
                    <td className="xres-result">
                      <span className="xres-pill" data-state={row.state}>
                        <StateIcon state={row.state} />
                        {STATE_TEXT[row.state]}
                      </span>
                      {row.state === "incorrect" && row.chosen && row.correct ? (
                        <span className="xres-detail">
                          You chose {row.chosen}; the key is {row.correct}
                        </span>
                      ) : null}
                      {row.progress === "partial" ? <span className="xres-detail">Partly answered</span> : null}
                    </td>
                    <td className="xres-go">
                      <Link href={review({ q: row.index + 1 })} aria-label={`Review question ${row.index + 1}`}>
                        {row.state === "awaiting" ? "Mark" : "Review"}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="lsec" aria-labelledby="xres-topics">
          <div className="lsec__head">
            <h2 className="lsec__title" id="xres-topics">
              By topic
            </h2>
          </div>
          <p className="lsec__lede">
            What happened in this attempt only. A topic with fewer than {MIN_TOPIC_SAMPLE} questions here is too small to judge, and one paper never shows everything you know about a topic.
          </p>
          <ul className="mqr-topics">
            {summary.topics.map((topic) => {
              const share = topic.available ? Math.round((topic.earned / topic.available) * 100) : 0;
              const small = topic.questions < MIN_TOPIC_SAMPLE;
              const sources = topic.sources.map((source) => (source === "mcq-key" ? "the key" : source === "self" ? "your marking" : "an estimate")).join(" and ");
              return (
                <li key={topic.topicId} className="mqr-topic xres-topicrow" data-small={small ? "" : undefined}>
                  <div className="mqr-topic__main">
                    <span className="mqr-topic__name">{ctx.topics[topic.topicId]?.name ?? "Other"}</span>
                    <span className="mqr-topic__score">
                      {topic.available ? `${topic.earned} of ${plural(topic.available, "mark")}` : "No marks known yet"}
                      {topic.pending ? ` · ${topic.pending} awaiting your marking` : ""}
                    </span>
                    <span className="mqr-topic__score">
                      {plural(topic.questions, "question")}, {topic.attempted} answered{sources ? ` · marked by ${sources}` : ""}
                      {small ? " · too few to judge" : ""}
                    </span>
                  </div>
                  <span className="mqr-bar" aria-hidden="true">
                    <span className="mqr-bar__fill" style={{ width: `${share}%` }} />
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mqr-note">Strengths and weaknesses across all your work are planned for a later phase; nothing here is added to a progress score yet.</p>
        </section>

        <section className="lsec" aria-labelledby="xres-next">
          <div className="lsec__head">
            <h2 className="lsec__title" id="xres-next">
              Where to go next
            </h2>
          </div>
          {suggestions.length ? (
            <ul className="xres-recs" id="xres-recs">
              {suggestions.map((rec) => (
                <li key={rec.topicId} className="xres-rec">
                  <p className="xres-rec__title">{rec.name}</p>
                  <p className="xres-rec__why">{whyText(rec)}</p>
                  {rec.links.length ? (
                    <div className="xres-rec__links">
                      {rec.links.map((link) => (
                        <Link key={link.kind} href={link.href} className="btn btn--sm btn--neutral">
                          {link.label}
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <p className="xres-rec__why">No notes or practice for this topic yet.</p>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="lsec__lede">{summary.pending.questions ? "Suggestions follow the marks: mark your written answers to see where marks were lost." : "Every mark was earned in this attempt."}</p>
          )}
          {more.length ? (
            <p className="xres-recs__more">
              {allTopics ? `Showing all ${ranked.length} topics with marks not earned.` : `${plural(more.length, "more topic")} with marks not earned: ${names(more.map((rec) => rec.name))}.`}{" "}
              <button type="button" className="mq-textbtn" aria-expanded={allTopics} aria-controls="xres-recs" onClick={() => setAllTopics(!allTopics)}>
                {allTopics ? "Show fewer" : more.length === 1 ? "Show it" : "Show them"}
              </button>
            </p>
          ) : null}
          <div className="ph__ctas xres-actions">
            {lost.length ? (
              <button type="button" className="btn btn--md btn--primary" disabled={starting} onClick={() => retry("lost", lost.map((row) => row.id))}>
                Retry the {plural(lost.length, "question")} you lost marks on
              </button>
            ) : null}
            {unanswered.length ? (
              <button type="button" className={`btn btn--md ${lost.length ? "btn--neutral" : "btn--primary"}`} disabled={starting} onClick={() => retry("unanswered", unanswered.map((row) => row.id))}>
                Answer the {unanswered.length} you left
              </button>
            ) : null}
            {attempt.assessment.type === "mock" ? (
              <Link href={home} className="btn btn--md btn--neutral">
                Resit this mock
              </Link>
            ) : stored ? (
              <button type="button" className="btn btn--md btn--neutral" disabled={starting} onClick={repeat}>
                {attempt.assessment.type === "retry" ? "Retry these again" : "Take this test again"}
              </button>
            ) : null}
          </div>
          <p className="mqr-note">
            Retries are untimed practice and resits are new attempts: these answers and marks stay as they are. {summary.pending.questions ? "Written answers still awaiting your marking aren't in a retry until you mark them." : ""}
          </p>
          {otherMocks.length ? (
            <div className="xres-more">
              <p className="xres-rec__title">Another mock paper</p>
              <ul>
                {otherMocks.map((mock) => (
                  <li key={mock.id}>
                    <Link href={mock.href}>{mock.title}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      </div>

      <SampleFootnote>
        Prototype: synthetic sample questions and sample mark schemes. Results are kept in this tab only and aren&rsquo;t sent anywhere.
      </SampleFootnote>
    </div>
  );
}

function Sources({ summary }: { summary: AttemptSummary }) {
  const rows: { key: string; label: string; detail: string; value: string }[] = [];
  if (summary.auto.questions) {
    rows.push({
      key: "auto",
      label: "Multiple choice, marked by the key",
      detail: summary.awaitingKey ? "Checking against the key…" : `${summary.auto.correct} correct · ${summary.auto.incorrect} incorrect · ${summary.auto.unanswered} not answered`,
      value: summary.awaitingKey ? "–" : `${summary.auto.score} / ${summary.auto.max}`,
    });
  }
  const writtenAnswered = summary.rows.filter((row) => row.marking === "self" && row.progress !== "unanswered").length;
  if (writtenAnswered) {
    rows.push({
      key: "self",
      label: "Written answers, marked by you",
      detail: summary.self.marked ? `${summary.self.marked} of ${writtenAnswered} answered marked against the mark scheme` : "None marked yet",
      value: summary.self.marked ? `${summary.self.score} / ${summary.self.max}` : "–",
    });
  }
  if (summary.pending.questions) {
    rows.push({ key: "pending", label: "Awaiting your marking", detail: `${plural(summary.pending.questions, "question")}, not counted as wrong`, value: plural(summary.pending.marks, "mark") });
  }
  if (summary.unanswered.questions) {
    rows.push({ key: "blank", label: "Not answered", detail: `${plural(summary.unanswered.questions, "question")}, 0 marks`, value: `0 / ${summary.unanswered.marks}` });
  }
  const minutes = formatClock(summary.timeMs);
  return (
    <section className="lsec" aria-labelledby="xres-sources">
      <div className="lsec__head">
        <h2 className="lsec__title" id="xres-sources">
          How the marks were given
        </h2>
      </div>
      <dl className="xres-sources">
        {rows.map((row) => (
          <div key={row.key} data-source={row.key}>
            <dt>
              {row.label}
              <span>{row.detail}</span>
            </dt>
            <dd className="pc-tabular">{row.value}</dd>
          </div>
        ))}
      </dl>
      <dl className="facts mq-facts xres-facts">
        <div>
          <dt>Fully answered</dt>
          <dd>
            {summary.answered} of {summary.rows.length}
          </dd>
        </div>
        <div>
          <dt>Partly answered</dt>
          <dd>{summary.partial}</dd>
        </div>
        <div>
          <dt>Time used</dt>
          <dd>
            <span aria-label={spokenDuration(summary.timeMs)}>{minutes}</span>
          </dd>
        </div>
        <div>
          <dt>Grade</dt>
          <dd>Not available</dd>
        </div>
      </dl>
      <p className="mqr-note">
        No grade is given: these are sample papers without grade boundaries. Sample AI feedback, where you ask for it in the review, appears beside your own marks and is never added to them.
      </p>
    </section>
  );
}

function Comparison({ summary, comparison }: { summary: AttemptSummary; comparison: NonNullable<ReturnType<typeof previousAttempt>> }) {
  const before = comparison.previousSummary;
  const date = when.format(comparison.previous.submittedAt ?? comparison.previous.updatedAt);
  return (
    <section className="lsec" aria-labelledby="xres-compare">
      <div className="lsec__head">
        <h2 className="lsec__title" id="xres-compare">
          Compared with your last attempt
        </h2>
      </div>
      {comparison.comparable ? (
        <>
          <dl className="facts mq-facts xres-facts">
            <div>
              <dt>Last attempt ({date})</dt>
              <dd>
                {before.awarded} / {before.max}
                {before.complete ? "" : " so far"}
              </dd>
            </div>
            <div>
              <dt>This attempt</dt>
              <dd>
                {summary.awarded} / {summary.max}
                {summary.complete ? "" : " so far"}
              </dd>
            </div>
            {before.complete && summary.complete ? (
              <div>
                <dt>Change</dt>
                <dd>{summary.awarded === before.awarded ? "No change" : `${summary.awarded > before.awarded ? "+" : "−"}${Math.abs(summary.awarded - before.awarded)} marks`}</dd>
              </div>
            ) : null}
          </dl>
          {!before.complete || !summary.complete ? <p className="mqr-note">One of the two attempts still has written answers to mark, so the change isn&rsquo;t worked out yet.</p> : null}
        </>
      ) : (
        <p className="lsec__lede">Your last attempt ({date}) was on an earlier version of this paper, so its marks aren&rsquo;t compared with these.</p>
      )}
    </section>
  );
}
