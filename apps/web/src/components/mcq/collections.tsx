"use client";

import { FilterSelect } from "@/components/papers/filter-select";
import type { BoardSlug } from "@/data/boards";
import type { McqDirectory } from "@/data/mcq/model";
import { answeredCount, modeLabel, sourceLabel, type McqAttempt } from "@/lib/mcq/attempt";
import { useMcqOwner, useOwnerAttempts } from "@/lib/mcq/attempt-store";
import { deriveMistakes, filterMistakes, MISTAKE_CLEAR_STREAK, scoreText, type MistakeRecord } from "@/lib/mcq/progress";
import { removeSavedQuestion, useSavedQuestions } from "@/lib/mcq/saved";
import { routes } from "@/lib/routes";
import { useHydrated } from "@/lib/tab-store";
import { EmptyState, ModalDialog, Skeleton } from "@papacambridge/ui";
import Link from "next/link";
import { useMemo, useState } from "react";
import { discardAttempt } from "./start-panel";

type Subject = McqDirectory["subjects"][number];

const dateText = (time: number) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(time);
const subjectOf = (dir: McqDirectory, key: string): Subject | undefined => dir.subjects.find((s) => s.key === key);
const board = (s: Subject) => s.board as BoardSlug;

function Loading() {
  return <Skeleton className="mqr-skel" />;
}

function TabNote() {
  return <p className="mqr-note">Kept in this browser tab only: closing the tab clears it. Nothing is sent to a server.</p>;
}

/* ---------- History ---------- */

export function AttemptHistory({ dir }: { dir: McqDirectory }) {
  const hydrated = useHydrated();
  const { owner } = useMcqOwner();
  const attempts = useOwnerAttempts(owner);
  const [subject, setSubject] = useState<string | undefined>(undefined);
  const [discard, setDiscard] = useState<McqAttempt | null>(null);
  const shown = subject ? attempts.filter((a) => a.subjectKey === subject) : attempts;
  const open = shown.filter((a) => a.status === "in-progress");
  const done = shown.filter((a) => a.status === "submitted");
  const subjectOptions = dir.subjects.filter((s) => attempts.some((a) => a.subjectKey === s.key)).map((s) => ({ value: s.key, label: s.label }));

  if (!hydrated) return <Loading />;
  if (!attempts.length) {
    return (
      <div className="mqc">
        <EmptyState
          title="No attempts yet"
          description="Papers and practice sets you start appear here, with your scores."
          action={
            <Link href={routes.mcq()} className="btn btn--md btn--primary">
              Choose a paper
            </Link>
          }
        />
        <TabNote />
      </div>
    );
  }
  const row = (attempt: McqAttempt) => {
    const s = subjectOf(dir, attempt.subjectKey);
    if (!s) return null;
    const solve = routes.mcqSolve(board(s), s.qualification, s.subject, attempt.id, { from: routes.mcqHistory() });
    const submitted = attempt.status === "submitted" && attempt.result;
    return (
      <li key={attempt.id} className="mq-att">
        <div className="mq-att__main">
          <p className="mq-att__title">
            {attempt.title} · {sourceLabel(attempt.source)}
          </p>
          <p className="mq-att__meta">
            {s.label} · {modeLabel(attempt.mode)} ·{" "}
            {submitted
              ? `${scoreText(attempt.result!)} · submitted ${dateText(attempt.submittedAt ?? attempt.updatedAt)}`
              : `${answeredCount(attempt)} of ${attempt.questionIds.length} answered · ${dateText(attempt.updatedAt)}`}
          </p>
        </div>
        <div className="mq-row__acts">
          {submitted ? (
            <>
              <Link href={routes.mcqResults(board(s), s.qualification, s.subject, attempt.id)} className="btn btn--sm btn--outline">
                Results
              </Link>
              <Link href={solve} className="btn btn--sm btn--neutral">
                Review
              </Link>
            </>
          ) : (
            <>
              <Link href={solve} className="btn btn--sm btn--primary">
                Resume
              </Link>
              <button type="button" className="btn btn--sm btn--neutral" onClick={() => setDiscard(attempt)}>
                Discard
              </button>
            </>
          )}
        </div>
      </li>
    );
  };

  return (
    <div className="mqc">
      {subjectOptions.length > 1 ? (
        <div className="mq-pick__filters mqc-filters">
          <FilterSelect label="Subject" allLabel="All subjects" value={subject} options={subjectOptions} onChange={setSubject} />
        </div>
      ) : null}
      {open.length ? (
        <section className="pg__block mqr-block" aria-labelledby="mqc-open-heading">
          <h2 id="mqc-open-heading" className="pg-h2">
            Unfinished
          </h2>
          <ul className="mq-atts">{open.map(row)}</ul>
        </section>
      ) : null}
      <section className="pg__block mqr-block" aria-labelledby="mqc-done-heading">
        <h2 id="mqc-done-heading" className="pg-h2">
          Finished
        </h2>
        {done.length ? <ul className="mq-atts">{done.map(row)}</ul> : <p className="mqr-note">No finished attempts{subject ? " for this subject" : ""} yet.</p>}
      </section>
      <TabNote />
      <ModalDialog
        open={discard !== null}
        onOpenChange={(next) => !next && setDiscard(null)}
        title="Discard this attempt?"
        description="Its answers, notes and drawings are removed from this tab. This can't be undone."
      >
        <div className="mq-dlg">
          <div className="mq-dlg__acts">
            <button type="button" className="btn btn--md btn--neutral" onClick={() => setDiscard(null)}>
              Keep it
            </button>
            <button
              type="button"
              className="btn btn--md btn--danger"
              onClick={() => {
                if (discard) discardAttempt(discard.id);
                setDiscard(null);
              }}
            >
              Discard
            </button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}

/* ---------- Mistakes ---------- */

export interface MistakeQuery {
  readonly subject: string | null;
  readonly paper: string | null;
  readonly topic: string | null;
  readonly attempt: string | null;
}

function questionLabel(dir: McqDirectory, m: Pick<MistakeRecord, "questionId" | "paperId">): string {
  const number = m.questionId.split("#")[1] ?? "";
  return `Question ${number} · ${dir.papers[m.paperId] ?? "sample paper"}`;
}

export function MistakeList({ dir, query }: { dir: McqDirectory; query: MistakeQuery }) {
  const hydrated = useHydrated();
  const { owner } = useMcqOwner();
  const attempts = useOwnerAttempts(owner);
  const summary = useMemo(() => deriveMistakes(attempts), [attempts]);
  const [subject, setSubject] = useState<string | undefined>(query.subject ?? undefined);
  const [topic, setTopic] = useState<string | undefined>(query.topic ?? undefined);
  const filter = { subjectKey: subject ?? null, topicId: topic ?? null, paperId: query.paper, attemptId: query.attempt };
  const active = filterMistakes(summary.active, filter);
  const improved = filterMistakes(summary.improved, filter);
  const subjectOptions = dir.subjects.filter((s) => summary.active.some((m) => m.subjectKey === s.key)).map((s) => ({ value: s.key, label: s.label }));
  const topicOptions = [...new Set(filterMistakes(summary.active, { subjectKey: subject ?? null }).map((m) => m.topicId))]
    .map((id) => ({ value: id, label: dir.topicNames[id] ?? id }))
    .sort((a, b) => a.label.localeCompare(b.label));
  const attemptById = useMemo(() => new Map(attempts.map((a) => [a.id, a])), [attempts]);

  if (!hydrated) return <Loading />;
  const rule = (
    <p className="mqr-note">
      A question joins your mistakes when a submitted attempt marks it wrong or you used Flash Reveal. It leaves once you get it right {MISTAKE_CLEAR_STREAK} times in a row in later attempts. Unanswered
      questions don&rsquo;t count either way.
    </p>
  );
  if (!summary.active.length && !summary.improved.length) {
    return (
      <div className="mqc">
        <EmptyState
          title="No mistakes yet"
          description="Questions you get wrong in a submitted attempt appear here, so you can practise them again."
          action={
            <Link href={routes.mcq()} className="btn btn--md btn--primary">
              Choose a paper
            </Link>
          }
        />
        {rule}
        <TabNote />
      </div>
    );
  }

  const groups = dir.subjects.map((s) => ({ s, items: active.filter((m) => m.subjectKey === s.key) })).filter((g) => g.items.length);
  const reviewHref = (m: MistakeRecord) => {
    const s = subjectOf(dir, m.subjectKey);
    const last = attemptById.get(m.attemptIds[0]!);
    if (!s || !last) return null;
    return routes.mcqSolve(board(s), s.qualification, s.subject, last.id, { q: last.questionIds.indexOf(m.questionId) + 1, from: routes.mcqMistakes() });
  };

  return (
    <div className="mqc">
      <div className="mq-pick__filters mqc-filters">
        {subjectOptions.length > 1 ? (
          <FilterSelect
            label="Subject"
            allLabel="All subjects"
            value={subject}
            options={subjectOptions}
            onChange={(value) => {
              setSubject(value);
              setTopic(undefined);
            }}
          />
        ) : null}
        {topicOptions.length > 1 ? <FilterSelect label="Topic" allLabel="All topics" value={topic} options={topicOptions} onChange={setTopic} /> : null}
        {query.paper || query.attempt ? (
          <Link href={routes.mcqMistakes()} className="mq-pick__clear">
            Showing one {query.attempt ? "attempt" : "paper"}: show all
          </Link>
        ) : null}
      </div>
      {rule}
      {groups.length ? (
        groups.map(({ s, items }) => (
          <section key={s.key} className="pg__block mqr-block" aria-labelledby={`mqc-${s.subject}`}>
            <div className="mqc-head">
              <h2 id={`mqc-${s.subject}`} className="pg-h2">
                {s.label} · {items.length} to practise
              </h2>
              <Link
                href={routes.mcqPractice(board(s), s.qualification, s.subject, { set: "mistakes", topic: topic ?? null, paper: query.paper, attempt: query.attempt })}
                className="btn btn--md btn--primary"
              >
                Practise {items.length > 40 ? "40 of them" : items.length === 1 ? "it" : `these ${items.length}`}
              </Link>
            </div>
            <ul className="mq-atts">
              {items.map((m) => {
                const href = reviewHref(m);
                return (
                  <li key={m.questionId} className="mq-att">
                    <div className="mq-att__main">
                      <p className="mq-att__title">{questionLabel(dir, m)}</p>
                      <p className="mq-att__meta">
                        {dir.topicNames[m.topicId] ?? "Other"} · {m.lastOutcome === "revealed" ? "answer revealed" : `you chose ${m.lastSelected ?? "—"}`} · wrong {m.wrongCount}{" "}
                        {m.wrongCount === 1 ? "time" : "times"}
                        {m.streak ? ` · ${m.streak} of ${MISTAKE_CLEAR_STREAK} right since` : ""}
                      </p>
                    </div>
                    {href ? (
                      <div className="mq-row__acts">
                        <Link href={href} className="btn btn--sm btn--neutral">
                          See it
                        </Link>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      ) : (
        <p className="mqr-note">No mistakes match these filters.</p>
      )}
      {improved.length ? (
        <details className="mqc-improved">
          <summary>
            Improved: {improved.length} {improved.length === 1 ? "question" : "questions"} you now get right
          </summary>
          <ul className="mq-atts">
            {improved.map((m) => (
              <li key={m.questionId} className="mq-att">
                <div className="mq-att__main">
                  <p className="mq-att__title">{questionLabel(dir, m)}</p>
                  <p className="mq-att__meta">
                    {dir.topicNames[m.topicId] ?? "Other"} · right {m.streak} times in a row since your last mistake
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      <TabNote />
    </div>
  );
}

/* ---------- Saved questions ---------- */

export function SavedQuestionList({ dir }: { dir: McqDirectory }) {
  const hydrated = useHydrated();
  const { owner } = useMcqOwner();
  const saved = useSavedQuestions(owner);

  if (!hydrated) return <Loading />;
  if (!saved.length) {
    return (
      <div className="mqc">
        <EmptyState
          title="No saved questions"
          description="Use the bookmark on any question while you solve to keep it here and in My Library."
          action={
            <Link href={routes.mcq()} className="btn btn--md btn--primary">
              Choose a paper
            </Link>
          }
        />
        <TabNote />
      </div>
    );
  }
  const groups = dir.subjects.map((s) => ({ s, items: saved.filter((item) => item.subjectKey === s.key) })).filter((g) => g.items.length);
  return (
    <div className="mqc">
      {groups.map(({ s, items }) => (
        <section key={s.key} className="pg__block mqr-block" aria-labelledby={`mqs-${s.subject}`}>
          <div className="mqc-head">
            <h2 id={`mqs-${s.subject}`} className="pg-h2">
              {s.label} · {items.length} saved
            </h2>
            <Link href={routes.mcqPractice(board(s), s.qualification, s.subject, { set: "saved" })} className="btn btn--md btn--primary">
              Practise {items.length === 1 ? "it" : items.length > 40 ? "40 of them" : `these ${items.length}`}
            </Link>
          </div>
          <ul className="mq-atts">
            {items.map((item) => (
              <li key={item.id} className="mq-att">
                <div className="mq-att__main">
                  <p className="mq-att__title">{item.title}</p>
                  <p className="mq-att__meta">{(item.topicId && dir.topicNames[item.topicId]) || s.label}</p>
                </div>
                <div className="mq-row__acts">
                  <button type="button" className="btn btn--sm btn--neutral" onClick={() => removeSavedQuestion(owner, item.questionId!)} aria-label={`Remove ${item.title}`}>
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="mqr-note">
        Saved questions also appear in <Link href={routes.learnLibrary("saved", { type: "mcq" })}>My Library</Link>.
      </p>
      <TabNote />
    </div>
  );
}
