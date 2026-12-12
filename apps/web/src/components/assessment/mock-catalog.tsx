"use client";

import { useOtherBoardLabel } from "@/components/learner/learner-context";
import type { BoardSlug } from "@/data/boards";
import { EmptyNote, PageHead, SampleFootnote } from "@/components/learner/parts";
import { FilterSelect } from "@/components/papers/filter-select";
import type { AssessmentFormat } from "@/data/assessment/model";
import { FORMAT_LABELS } from "@/data/assessment/model";
import { formatClock } from "@/lib/mcq/attempt";
import { isExpired, progressCounts, remainingMs } from "@/lib/assessment/attempt";
import { attemptHref, resultsHref } from "@/lib/assessment/links";
import { assessmentState, provisionalText, STATUS_LABELS, type AssessmentState, type AssessmentStatus } from "@/lib/assessment/results";
import { useOwnerExamAttempts } from "@/lib/assessment/store";
import { useStudyOwner } from "@/lib/owner";
import { useHydrated } from "@/lib/tab-store";
import { CircleCheck, CircleDashed, CirclePlay, ClipboardCheck } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";

/*
 * A subject's sample mock exams (Phase 1B.8A): a filtered list of synthetic mock papers with this
 * tab's status for each. Rows only link; nothing starts from here (the cover page starts a paper).
 */

export interface MockEntry {
  readonly id: string;
  readonly title: string;
  readonly setId: string;
  readonly setLabel: string;
  /** "Paper 2", or the format name for a PapaCambridge format. */
  readonly component: string;
  readonly componentName: string;
  readonly tier: string | null;
  readonly format: AssessmentFormat;
  readonly questions: number;
  readonly marks: number;
  readonly minutes: number;
  readonly calculator: boolean;
  readonly materials: number;
  readonly note: string | null;
  readonly href: string;
}

export interface MockCatalogProps {
  readonly subjectName: string;
  readonly subjectLabel: string;
  /** The subject's board and qualification: named above the title only when not the student's own. */
  readonly board: BoardSlug;
  readonly qualification: string;
  readonly subjectHref: string;
  /** "Syllabus code 0625". */
  readonly codeText: string | null;
  readonly mocks: readonly MockEntry[];
  /** Where to practise instead when there are no mocks. */
  readonly alternatives: readonly { readonly label: string; readonly href: string }[];
  readonly testsHref: string;
}

const STATUS_ICONS = { "not-attempted": CircleDashed, "in-progress": CirclePlay, "awaiting-marking": ClipboardCheck, marked: CircleCheck } as const;

function unique<T>(values: readonly T[]): T[] {
  return [...new Set(values)];
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function MockCatalog({ subjectName, board, qualification, codeText, mocks, alternatives, testsHref }: MockCatalogProps) {
  const eyebrow = useOtherBoardLabel(board, qualification);
  const hydrated = useHydrated();
  const { owner } = useStudyOwner();
  const attempts = useOwnerExamAttempts(owner);
  const [now] = useState(() => Date.now());
  const states = useMemo(() => new Map(mocks.map((mock) => [mock.id, assessmentState(attempts, mock.id, now)])), [mocks, attempts, now]);

  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const sets = unique(mocks.map((mock) => mock.setId));
  const components = unique(mocks.map((mock) => mock.component));
  const formats = unique(mocks.map((mock) => mock.format));
  const pick = <T extends string>(key: string, allowed: readonly T[]): T | undefined => {
    const value = params.get(key);
    return allowed.find((entry) => entry === value);
  };
  const set = pick("set", sets);
  const component = pick("paper", components);
  const format = pick("type", formats);
  const status = pick("status", Object.keys(STATUS_LABELS) as AssessmentStatus[]);
  const filtered = Boolean(set || component || format || status);

  const setParam = (key: string, value: string | undefined) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };
  const clear = () => router.replace(pathname, { scroll: false });

  const shown = mocks.filter(
    (mock) =>
      (!set || mock.setId === set) &&
      (!component || mock.component === component) &&
      (!format || mock.format === format) &&
      (!status || !hydrated || states.get(mock.id)?.status === status),
  );
  const groups = unique(shown.map((mock) => mock.setId)).map((id) => ({ id, label: shown.find((mock) => mock.setId === id)!.setLabel, mocks: shown.filter((mock) => mock.setId === id) }));

  return (
    <div className="lpage">
      <PageHead
        title={`${subjectName} mock exams`}
        eyebrow={eyebrow}
        lede="Sit a sample paper under timed conditions, then mark it and review every question. Each mock is a PapaCambridge synthetic sample, not a paper from the exam board."
        actions={
          // Custom tests share this destination (1B.11D): reachable from the top, as tests link back to mocks (1B.11H).
          <Link className="btn btn--neutral btn--sm" href={testsHref}>
            Build a custom test
          </Link>
        }
      />

      <div className="lstack">
        <section className="lsec" aria-labelledby="mock-list">
          <div className="lsec__head">
            <h2 className="lsec__title" id="mock-list">
              Sample mock papers
            </h2>
            {codeText ? <span className="mock-code">{codeText}</span> : null}
          </div>
          {mocks.length ? (
            <>
              <div className="mock-filters" role="group" aria-label="Filter mock papers">
                {sets.length > 1 ? (
                  <FilterSelect label="Set" allLabel="All sets" value={set} options={sets.map((value) => ({ value, label: mocks.find((m) => m.setId === value)!.setLabel }))} onChange={(v) => setParam("set", v)} />
                ) : null}
                {components.length > 1 ? (
                  <FilterSelect label="Paper" allLabel="All papers" value={component} options={components.map((value) => ({ value, label: value }))} onChange={(v) => setParam("paper", v)} />
                ) : null}
                {formats.length > 1 ? (
                  <FilterSelect label="Type" allLabel="All types" value={format} options={formats.map((value) => ({ value, label: FORMAT_LABELS[value] }))} onChange={(v) => setParam("type", v)} />
                ) : null}
                <FilterSelect
                  label="Status"
                  allLabel="Any status"
                  value={status}
                  options={(Object.keys(STATUS_LABELS) as AssessmentStatus[]).map((value) => ({ value, label: STATUS_LABELS[value] }))}
                  onChange={(v) => setParam("status", v)}
                />
              </div>
              <p className="sr-only" role="status">
                {filtered ? `${shown.length} of ${plural(mocks.length, "mock paper")} shown` : ""}
              </p>
              {groups.length ? (
                groups.map((group) => (
                  <div className="mock-group" key={group.id}>
                    <h3 className="mock-group__title">{group.label}</h3>
                    <ul className="lrows">
                      {group.mocks.map((mock) => (
                        <MockRow key={mock.id} mock={mock} state={hydrated ? (states.get(mock.id) ?? null) : null} now={now} />
                      ))}
                    </ul>
                  </div>
                ))
              ) : (
                <EmptyNote
                  title="No mock papers match these filters"
                  action={
                    <button type="button" className="btn btn--neutral btn--sm" onClick={clear}>
                      Clear filters
                    </button>
                  }
                />
              )}
            </>
          ) : (
            <EmptyNote
              title="No mock exams for this subject yet"
              action={
                <>
                  {alternatives.map((link) => (
                    <Link key={link.href} className="btn btn--neutral btn--sm" href={link.href}>
                      {link.label}
                    </Link>
                  ))}
                </>
              }
            >
              Sample mock papers exist only for IGCSE Physics 0625 and Biology 0610 in this prototype. Nothing here is a real exam board paper.
            </EmptyNote>
          )}
        </section>

        <section className="lsec" aria-labelledby="mock-custom">
          <div className="lsec__head">
            <h2 className="lsec__title" id="mock-custom">
              Want a test on your own topics?
            </h2>
          </div>
          <p className="lsec__lede">
            Build a custom test from this subject&apos;s sample questions: pick topics, question types and length, timed or untimed.{" "}
            <Link href={testsHref}>Build a custom test</Link>
          </p>
        </section>
      </div>

      <SampleFootnote>
        Prototype: synthetic mock papers written for PapaCambridge, with sample lengths and times. Not produced or endorsed by an exam board, and no grades are given. Attempts are kept in this tab only.
      </SampleFootnote>
    </div>
  );
}

function MockRow({ mock, state, now }: { mock: MockEntry; state: AssessmentState | null; now: number }) {
  const Icon = state ? STATUS_ICONS[state.status] : null;
  const expired = state?.open ? isExpired(state.open, now) : false;
  const counts = state?.open ? progressCounts(state.open) : null;
  let detail: string | null = null;
  if (state?.open && counts) {
    detail = expired
      ? "Time is up: open it to submit and see your results"
      : `${counts.answered} of ${counts.total} answered${counts.partial ? `, ${counts.partial} partly` : ""}${state.open.timer.limitMs !== null ? ` · ${formatClock(remainingMs(state.open.timer, now) ?? 0)} left` : ""}`;
  } else if (state?.latest && state.latestSummary) {
    detail = state.latestSummary.complete ? `Latest ${state.latestSummary.awarded}/${state.latestSummary.max}` : provisionalText(state.latestSummary);
    if (state.submitted.length > 1) detail += ` · ${plural(state.submitted.length, "attempt")}`;
  }
  const resume = state?.open ? attemptHref(state.open) : null;
  const results = state?.latest ? resultsHref(state.latest) : null;

  return (
    <li className="lrow mock-row">
      <div className="lrow__body">
        <p className="lrow__kind">
          {mock.component}
          {mock.tier && !mock.componentName.includes(mock.tier) ? ` · ${mock.tier}` : ""}
        </p>
        <h4 className="mock-row__title">
          <Link className="lrow__title" href={mock.href}>
            {mock.componentName}
          </Link>
        </h4>
        <p className="mock-row__facts">
          {[plural(mock.questions, "question"), plural(mock.marks, "mark"), `${mock.minutes} min`, FORMAT_LABELS[mock.format], mock.calculator ? "Calculator allowed" : "No calculator"].join(" · ")}
        </p>
        <p className="mock-row__status" data-state={state?.status ?? "pending"}>
          {Icon ? <Icon width={16} height={16} strokeWidth={2} aria-hidden="true" /> : null}
          {state ? (
            <span>
              <b>{expired ? "Time ended" : STATUS_LABELS[state.status]}</b>
              {detail ? ` · ${detail}` : ""}
            </span>
          ) : (
            <span className="mock-row__pending" aria-hidden="true" />
          )}
        </p>
      </div>
      <div className="mock-row__acts">
        {resume ? (
          <Link className="btn btn--sm btn--primary" href={resume} aria-label={`Resume ${mock.title}`}>
            Resume
          </Link>
        ) : null}
        {results ? (
          <Link className="btn btn--sm btn--neutral" href={results} aria-label={`${state?.status === "awaiting-marking" ? "Mark and see results" : "Results"}: ${mock.title}`}>
            {state?.status === "awaiting-marking" ? "Mark answers" : "Results"}
          </Link>
        ) : null}
        {!resume ? (
          <Link className={`btn btn--sm ${results ? "btn--neutral" : "btn--primary"}`} href={mock.href} aria-label={`${results ? "Resit" : "Start"}: ${mock.title}`}>
            {results ? "Resit" : "Start"}
          </Link>
        ) : null}
      </div>
    </li>
  );
}
