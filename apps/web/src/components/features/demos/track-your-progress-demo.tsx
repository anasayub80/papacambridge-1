"use client";

import "@/app/learn/learn.css";
import "@/app/learn/progress.css";
import "@/app/features/demos/track-your-progress.css";
import { MistakesCenter } from "@/components/progress/mistakes-center";
import { ProgressOverview } from "@/components/progress/overview";
import { ProgressSelect, subjectName } from "@/components/progress/parts";
import { scopeFor } from "@/components/progress/scope";
import { StrengthsWeaknesses } from "@/components/progress/topics";
import type { ProgressDemoSetup } from "@/data/features/track-your-progress-demo";
import type { AccessStateId } from "@/data/pro-sessions";
import { filterAnswers } from "@/lib/progress/aggregate";
import type { ActivityRecord, AnswerRecord, Evidence, Sitting } from "@/lib/progress/evidence";
import { parseProgressParams, progressQuery, RANGES, SOURCES, TYPES, type ProgressParams, type ProgressView } from "@/lib/progress/filters";
import { deriveAllMistakes, isActive } from "@/lib/progress/mistakes";
import { RotateCcw } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from "react";

/*
 * The Track Your Progress page's demonstration (owner brief, 19 Dec 2026, Phase 5: "demonstrate the
 * existing progress dashboard"). It is My progress itself, not a copy: its Overview, Strengths and
 * weaknesses and Mistakes views, its filter selects and its own aggregation (`scopeFor`, the topic
 * categories, the Mistakes Center's rules and the weekly chart), on an invented sample student's
 * results (`data/features/track-your-progress-demo.ts`). Differences, all on purpose:
 * - The records are built in memory from the setup when the demo opens: no learner store, catalog
 *   request or browser storage is read or written, and "Start again" rebuilds them.
 * - The view and filters live in this component, not the address: the views' own links point at
 *   `#demo?…` and are followed here (a subject's "progress" link chooses that subject).
 * - The page header (its h1), the prototype notes and "How progress is worked out" are left out,
 *   and so is "Practise these in a custom test" (it opens the learner's own test builder). The
 *   sample catalog lists no notes, papers or questions, so no study links appear either.
 */

const DAY = 86_400_000;
/** The views' own links point here, and the demo follows them. */
const DEMO_HREF = "#demo";
/** A subject's progress page, as the Overview links to it. */
const SUBJECT_PROGRESS = /^\/learn\/subjects\/([^/?#]+\/[^/?#]+\/[^/?#]+)\/progress$/;
/** Decides only which study links a topic offers; the sample catalog lists none. */
const ACCESS: AccessStateId = "free";

const VIEW_LABELS: Readonly<Record<ProgressView, string>> = { overview: "Overview", topics: "Strengths and weaknesses", mistakes: "Mistakes" };

const START = parseProgressParams(new URLSearchParams());
const paramsOf = (query: string): ProgressParams => parseProgressParams(new URLSearchParams(query.replace(/^\?/, "")));

/** The sample student's records, dated from `now` (oldest first, as the progress functions expect). */
function demoEvidence(setup: ProgressDemoSetup, now: number): Evidence {
  const { catalog } = setup;
  const topicsOf = (subjectKey: string) => catalog.syllabuses[catalog.subjects[subjectKey]?.s ?? ""]?.topics ?? [];
  const answers: AnswerRecord[] = [];
  const sittings: Sitting[] = [];
  for (const sitting of setup.sittings) {
    const syllabusVersion = catalog.subjects[sitting.subjectKey]?.s ?? "unknown";
    const topics = topicsOf(sitting.subjectKey);
    // Its answers a millisecond apart, in the order given, so "latest answer" is well defined.
    const at = now - sitting.daysAgo * DAY;
    sitting.answers.forEach(([t, u, questionId, mark, max], index) => {
      const topic = topics[t];
      if (!topic) return;
      const state = mark === "pending" ? "pending" : mark === "unanswered" ? "unanswered" : "marked";
      answers.push({
        owner: "demo",
        subjectKey: sitting.subjectKey,
        syllabusVersion,
        topicId: topic.id,
        subtopicId: topic.subtopics[u]?.id ?? null,
        questionId,
        contentVersion: "sample",
        kind: sitting.source === "self" ? "structured" : "mcq",
        attemptId: sitting.id,
        origin: sitting.origin,
        at: at + index,
        state,
        source: state === "marked" ? sitting.source : null,
        marks: state !== "marked" ? null : mark === "revealed" ? 0 : (mark as number),
        max,
        revealed: mark === "revealed",
        href: null,
      });
    });
    sittings.push({ id: sitting.id, subjectKey: sitting.subjectKey, origin: sitting.origin, title: sitting.title, at, paper: sitting.paper, ref: null, href: null });
  }
  const activity: ActivityRecord[] = setup.activity.map((item, index) => {
    const topic = topicsOf(item.subjectKey)[item.topic];
    const at = now - item.daysAgo * DAY;
    const cards = (item.know ?? 0) + (item.learning ?? 0);
    return {
      kind: item.kind,
      subjectKey: item.subjectKey,
      topicId: topic?.id ?? null,
      ref: `demo-${item.kind}-${index + 1}`,
      title: topic?.name ?? "Sample",
      at,
      complete: true,
      done: cards,
      total: cards,
      ...(item.kind === "flashcards" ? { know: item.know, learning: item.learning, roundAt: at } : {}),
      href: null,
    };
  });
  answers.sort((a, b) => a.at - b.at);
  sittings.sort((a, b) => b.at - a.at);
  return { answers, activity, sittings };
}

export default function TrackYourProgressDemo({ setup }: { setup: ProgressDemoSetup }) {
  const [now, setNow] = useState(() => Date.now());
  const [params, setParams] = useState<ProgressParams>(START);
  // A new round remounts the views, so opened lists and "Show more" close again.
  const [round, setRound] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const paneRef = useRef<HTMLDivElement>(null);
  const refocus = useRef(false);

  const evidence = useMemo(() => demoEvidence(setup, now), [setup, now]);
  const scope = useMemo(() => scopeFor(evidence, setup.catalog, setup.subjects, params, now), [evidence, setup, params, now]);
  const mistakes = useMemo(() => deriveAllMistakes(filterAnswers(evidence.answers, { subjects: scope.subjects })), [evidence, scope]);

  // The views' links and selects, as My progress builds them, kept in this component.
  const query = useCallback((change: Record<string, string | null>) => `${DEMO_HREF}${progressQuery(params, change)}`, [params]);
  const go = useCallback((change: Record<string, string | null>) => setParams((current) => paramsOf(progressQuery(current, change))), []);

  // A new view starts at its top. A link that took focus with it hands focus to the view.
  useEffect(() => {
    // The view scrolls in the pane, or on phones with the views and filters in the body.
    for (const node of [paneRef.current, paneRef.current?.parentElement]) if (node) node.scrollTop = 0;
  }, [params.view, round]);
  useEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    const active = document.activeElement;
    if (!active || active === document.body || !rootRef.current?.contains(active)) paneRef.current?.focus({ preventScroll: true });
  }, [params, round]);

  /** Follows the views' links in the demo; nothing in it leaves the page. */
  const onClickCapture = (event: MouseEvent<HTMLDivElement>) => {
    const anchor = (event.target as Element).closest?.("a[href]");
    if (!anchor || !event.currentTarget.contains(anchor)) return;
    event.preventDefault();
    const href = anchor.getAttribute("href") ?? "";
    refocus.current = rootRef.current?.contains(document.activeElement) ?? false;
    if (href.startsWith(DEMO_HREF)) {
      setParams(paramsOf(href.slice(DEMO_HREF.length)));
      return;
    }
    const subject = SUBJECT_PROGRESS.exec(href)?.[1];
    if (subject && setup.subjects.includes(subject)) setParams({ ...START, subject });
  };

  const reset = () => {
    setNow(Date.now());
    setParams(START);
    setRound((n) => n + 1);
  };

  const subjectOptions = scope.allSubjects.map((key) => ({ value: key, label: subjectName(key) }));
  const filtered = Boolean(params.subject) || params.range !== "all" || params.type || params.source;
  const activeTopics = new Set(mistakes.mistakes.filter(isActive).map((m) => `${m.subjectKey}|${m.topicId}`));
  const toWork = mistakes.mistakes.filter(isActive).length;
  const where = params.subject ? subjectName(params.subject) : "All subjects";

  return (
    <div className="fl-prg" ref={rootRef}>
      <div className="fl-prg__bar">
        <p className="fl-prg__title">
          <span>{setup.title}</span>
          <small>{setup.detail}</small>
        </p>
        <span className="tag tag--amber">Synthetic sample</span>
        <button type="button" className="btn btn--sm btn--neutral fl-prg__reset" onClick={reset}>
          <RotateCcw width={16} height={16} strokeWidth={2} aria-hidden="true" />
          Start again
        </button>
      </div>
      <div className="fl-prg__body" key={round} onClickCapture={onClickCapture}>
        <div className="fl-prg__controls">
          <nav className="prg-views" aria-label="Progress views">
            {(Object.keys(VIEW_LABELS) as ProgressView[]).map((view) => (
              <Link
                key={view}
                className="pill-link"
                href={query({ view: view === "overview" ? null : view, category: null, state: null, kind: null, topic: null })}
                aria-current={params.view === view ? "page" : undefined}
                prefetch={false}
              >
                {VIEW_LABELS[view]}
                {view === "mistakes" ? <span className="count">{toWork}</span> : null}
              </Link>
            ))}
          </nav>
          <div className="prg-filters" role="group" aria-label="Filters">
            {subjectOptions.length > 1 ? (
              <ProgressSelect label="Subject" allLabel="All" value={params.subject ?? undefined} options={subjectOptions} onChange={(value) => go({ subject: value ?? null })} />
            ) : null}
            <ProgressSelect label="Time" allLabel="All time" value={params.range === "all" ? undefined : params.range} options={RANGES.filter((r) => r.value !== "all")} onChange={(value) => go({ range: value ?? null })} />
            <ProgressSelect label="Type" allLabel="All" value={params.type ?? undefined} options={TYPES} onChange={(value) => go({ type: value ?? null })} />
            <ProgressSelect label="Marked by" allLabel="Any" value={params.source ?? undefined} options={SOURCES} onChange={(value) => go({ source: value ?? null })} />
            {filtered ? (
              <Link className="prg-clear" href={query({ subject: null, range: null, type: null, source: null })} prefetch={false}>
                Clear filters
              </Link>
            ) : null}
          </div>
        </div>
        <div className="fl-prg__pane" ref={paneRef} tabIndex={0} role="region" aria-label={`${VIEW_LABELS[params.view]} · ${where}`}>
          {params.view === "topics" ? (
            <StrengthsWeaknesses scope={scope} catalog={setup.catalog} access={ACCESS} params={params} query={query} go={go} activeMistakeTopics={activeTopics} />
          ) : params.view === "mistakes" ? (
            <MistakesCenter summary={mistakes} catalog={setup.catalog} access={ACCESS} params={params} query={query} go={go} from={scope.from} />
          ) : (
            <ProgressOverview scope={scope} catalog={setup.catalog} access={ACCESS} now={now} query={query} />
          )}
        </div>
      </div>
    </div>
  );
}
