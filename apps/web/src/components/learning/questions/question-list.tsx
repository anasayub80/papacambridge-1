"use client";

import { ProNotice } from "@/components/learner/parts";
import { FilterSelect } from "@/components/papers/filter-select";
import { planCta, planPhrase, planTag, studentBadges, toolBadges } from "@/data/learner-access";
import { DIFFICULTY_LABELS, QUESTION_KIND_LABELS, type QuestionKind } from "@/data/learning/model";
import { FEATURE_LABELS, type QuestionFeature, type QuestionSummary } from "@/data/learning/summary";
import { STUDENT_PLAN } from "@/data/pricing";
import type { AccessStateId } from "@/data/pro-sessions";
import type { SyllabusSubtopic } from "@/data/syllabus";
import { activeFilterCount, applyFilters, filterParams, NO_FILTERS, parseFilters, seriesOf, type QuestionFilters } from "@/lib/learning/filters";
import { sessionProgress } from "@/lib/learning/practice";
import { usePracticeContext } from "@/lib/learning/use-practice";
import { useMcqOwner } from "@/lib/mcq/attempt-store";
import { useHydrated } from "@/lib/tab-store";
import { ArrowRight, Bookmark, Flag, Lock, RotateCcw } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";

/*
 * The topic's interactive questions (Phase 1B.4), in the topic workspace's Questions view: filters,
 * the matching questions with what the student has done with each, and Start (with a plan) or the link to the plan it needs.
 * Everyone can see what a topic has (owner rule: Pro features are shown, never hidden); answering
 * and self-marking open in the full-window practice workspace while a sample pass runs.
 */

export const canPractise = (access: AccessStateId) => access === "active" || access === "expiring";

const STATUS_OPTIONS = [
  { value: "unattempted", label: "Not attempted" },
  { value: "attempted", label: "Attempted" },
  { value: "incorrect", label: "Previously incorrect" },
  { value: "saved", label: "Saved" },
  { value: "flagged", label: "Flagged" },
] as const;

export interface QuestionListProps {
  readonly questions: readonly QuestionSummary[];
  readonly topicId: string;
  readonly topicName: string;
  readonly subtopics: readonly SyllabusSubtopic[];
  readonly sub: SyllabusSubtopic | null;
  readonly access: AccessStateId;
  /** The practice route with these params (filters, `sub` slug, `q`, `from`, `session`). */
  readonly practiceHref: (params: Record<string, string | null>) => string;
}

export function QuestionList({ questions, topicId, topicName, subtopics, sub, access, practiceHref }: QuestionListProps) {
  const params = useSearchParams();
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const hydrated = useHydrated();
  const { owner } = useMcqOwner();
  const ctx = usePracticeContext(owner, topicId);
  const filters = parseFilters(params, sub?.id ?? null);
  const allowed = canPractise(access);
  const here = `${pathname}${params.toString() ? `?${params.toString()}` : ""}`;
  const statusCtx = hydrated ? ctx : { statuses: new Map(), saved: new Set<string>(), flagged: new Set<string>() };
  const list = applyFilters(questions, filters, statusCtx);
  const inScope = applyFilters(questions, { ...NO_FILTERS, subtopicId: filters.subtopicId }, statusCtx);
  const marks = list.reduce((sum, q) => sum + q.marks, 0);
  const subName = useMemo(() => new Map(subtopics.map((entry) => [entry.id, entry.name] as const)), [subtopics]);
  const unfinished = hydrated ? ctx.sessions.find((session) => session.status === "in-progress" && sessionProgress(session).attempted < session.questionIds.length) : undefined;

  const setFilters = (next: QuestionFilters) => {
    const search = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(filterParams(next))) {
      if (value) search.set(key, value);
      else search.delete(key);
    }
    const query = search.toString();
    router.replace(`${pathname}${query ? `?${query}` : ""}`, { scroll: false });
  };

  // Options only for what this topic has, so no filter can promise questions that don't exist.
  const kindOptions = [...new Set(inScope.map((q) => q.kind))].map((kind) => ({ value: kind as QuestionKind | QuestionFeature, label: QUESTION_KIND_LABELS[kind] }));
  const featureOptions = [...new Set(inScope.flatMap((q) => q.features))].map((feature) => ({ value: feature as QuestionKind | QuestionFeature, label: FEATURE_LABELS[feature] }));
  const typeOptions = [...kindOptions, ...featureOptions];
  const paperOptions = [...new Map(inScope.map((q) => [q.paper.paper, `Paper ${q.paper.paper} · ${q.paper.name}`] as const)).entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([value, label]) => ({ value, label }));
  const seriesOptions = [...new Map(inScope.map((q) => [seriesOf(q), `${q.session.label} ${q.year}`] as const)).entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([value, label]) => ({ value, label }));
  const difficultyOptions = [...new Set(inScope.map((q) => q.difficulty).filter((d): d is 1 | 2 | 3 => d !== null))]
    .sort()
    .map((value) => ({ value: String(value), label: `${DIFFICULTY_LABELS[value]} (sample rating)` }));

  const startParams = (extra: Record<string, string | null> = {}) => ({ ...filterParams(filters), sub: sub?.slug ?? null, from: here, ...extra });
  const badges = studentBadges(toolBadges("topic-questions", access));

  return (
    <div className="ltq">
      <div className="ltq__head">
        <div className="ltq__summary">
          <p className="ltq__count">
            {list.length} question{list.length === 1 ? "" : "s"} · {marks} mark{marks === 1 ? "" : "s"}
            {activeFilterCount(filters) ? <span className="ltq__of"> of {inScope.length}</span> : null}
          </p>
          <p className="lws__badges">
            {badges.map((badge) => (
              <span key={badge.label} className="tag" data-kind={badge.kind}>
                {badge.label}
              </span>
            ))}
          </p>
        </div>
        {allowed ? (
          list.length ? (
            <Link className="btn btn--primary btn--sm" href={practiceHref(startParams())}>
              Practise {list.length === inScope.length && !sub ? "all" : "these"} {list.length}
              <ArrowRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
            </Link>
          ) : null
        ) : (
          <Link className="btn btn--primary btn--sm" href={planCta("topic-questions").href}>
            {planCta("topic-questions").label}
            <ArrowRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
          </Link>
        )}
      </div>

      <ProNotice />

      {!allowed ? (
        <p className="ltq__gate">
          <Lock width={16} height={16} strokeWidth={2} aria-hidden="true" />
          <span>
            {access === "expired" ? (
              <>
                Your sample {STUDENT_PLAN} has ended, so answering and marking are paused. Everything you answered and marked is
                kept and shows below.
              </>
            ) : (
              <>
                Answering and marking these questions is part of {planPhrase("topic-questions")}. You can see what {topicName}{" "}
                has here; topical past papers and multiple-choice practice stay free.
              </>
            )}{" "}
            Whether Free students can try some questions first is not decided.
          </span>
        </p>
      ) : null}

      {allowed && unfinished ? (
        <div className="ltq__resume">
          <RotateCcw width={18} height={18} strokeWidth={2} aria-hidden="true" />
          <p>
            <b>Unfinished set:</b> {unfinished.label} · {sessionProgress(unfinished).attempted} of {unfinished.questionIds.length} answered
          </p>
          <Link className="btn btn--neutral btn--sm" href={practiceHref({ session: unfinished.id, from: here })}>
            Resume
          </Link>
        </div>
      ) : null}

      <div className="ltq__filters" role="group" aria-label="Filter questions">
        {typeOptions.length > 1 ? (
          <FilterSelect label="Type" allLabel="All types" value={filters.type ?? undefined} options={typeOptions} onChange={(value) => setFilters({ ...filters, type: value ?? null })} />
        ) : null}
        {paperOptions.length > 1 ? (
          <FilterSelect label="Paper" allLabel="All papers" value={filters.paper ?? undefined} options={paperOptions} onChange={(value) => setFilters({ ...filters, paper: value ?? null })} />
        ) : null}
        {seriesOptions.length > 1 ? (
          <FilterSelect label="Session" allLabel="All sessions" value={filters.series ?? undefined} options={seriesOptions} onChange={(value) => setFilters({ ...filters, series: value ?? null })} />
        ) : null}
        {difficultyOptions.length > 1 ? (
          <FilterSelect
            label="Difficulty"
            allLabel="Any difficulty"
            value={filters.difficulty ? String(filters.difficulty) : undefined}
            options={difficultyOptions}
            onChange={(value) => setFilters({ ...filters, difficulty: value ? (Number(value) as 1 | 2 | 3) : null })}
          />
        ) : null}
        <FilterSelect
          label="Show"
          allLabel="All questions"
          value={filters.status ?? undefined}
          options={STATUS_OPTIONS}
          onChange={(value) => setFilters({ ...filters, status: value ?? null })}
        />
        {activeFilterCount(filters) ? (
          <button type="button" className="ltq__clear" onClick={() => setFilters({ ...NO_FILTERS, subtopicId: filters.subtopicId })}>
            Clear filters
          </button>
        ) : null}
      </div>

      {list.length ? (
        <ol className="ltq__list">
          {list.map((q) => {
            const status = statusCtx.statuses.get(q.id);
            const saved = statusCtx.saved.has(q.id);
            const flagged = statusCtx.flagged.has(q.id);
            const number = questions.findIndex((entry) => entry.id === q.id) + 1;
            return (
              <li key={q.id} className="ltq__item">
                <div className="ltq__text">
                  <p className="ltq__title">
                    <span className="ltq__n pc-tabular">Q{number}</span>
                    {QUESTION_KIND_LABELS[q.kind]} · {q.marks} mark{q.marks === 1 ? "" : "s"}
                    {q.parts > 1 ? ` · ${q.parts} parts` : ""}
                  </p>
                  <p className="ltq__preview">{q.preview}</p>
                  <p className="ltq__meta">
                    Paper {q.paper.paper} · {q.session.label} {q.year} · {subName.get(q.subtopicId) ?? topicName}
                    {q.difficulty ? ` · ${DIFFICULTY_LABELS[q.difficulty]} (sample rating)` : ""}
                  </p>
                  {status || saved || flagged ? (
                    <p className="ltq__status">
                      {status?.lastScore ? (
                        <span className="tag" data-tone={status.incorrect ? "amber" : "green"}>
                          Last marked {status.lastScore.score} of {status.lastScore.max}
                        </span>
                      ) : status?.incorrect ? (
                        <span className="tag" data-tone="amber">
                          Previously incorrect
                        </span>
                      ) : status?.attempted ? (
                        <span className="tag">Attempted</span>
                      ) : null}
                      {saved ? (
                        <span className="tag">
                          <Bookmark width={12} height={12} strokeWidth={2.4} aria-hidden="true" />
                          Saved
                        </span>
                      ) : null}
                      {flagged ? (
                        <span className="tag">
                          <Flag width={12} height={12} strokeWidth={2.4} aria-hidden="true" />
                          Flagged
                        </span>
                      ) : null}
                    </p>
                  ) : null}
                </div>
                {allowed ? (
                  <Link className="btn btn--neutral btn--sm ltq__go" href={practiceHref(startParams({ q: q.id }))}>
                    Answer<span className="sr-only"> question {number}</span>
                  </Link>
                ) : (
                  <span className="ltq__lock">
                    <Lock width={14} height={14} strokeWidth={2.2} aria-hidden="true" />
                    {planTag("topic-questions")}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="ltq__empty">
          No questions match these filters.{" "}
          <button type="button" className="ltq__clear" onClick={() => setFilters({ ...NO_FILTERS, subtopicId: filters.subtopicId })}>
            Clear filters
          </button>
        </p>
      )}

      <p className="ltq__note">
        Sample content: written questions are original synthetic questions filed under the sample papers, with synthetic
        difficulty ratings and mark schemes; multiple-choice questions come from the free sample MCQ bank.
      </p>
    </div>
  );
}
