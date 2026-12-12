"use client";

import { getBoardBySlug, isBoardSlug } from "@/data/boards";
import { resolveSubject } from "@/data/learner";
import { filterAnswers } from "@/lib/progress/aggregate";
import { parseProgressParams, progressQuery, RANGES, SOURCES, TYPES, type ProgressParams, type ProgressView } from "@/lib/progress/filters";
import { deriveAllMistakes, isActive } from "@/lib/progress/mistakes";
import { useProgress } from "@/lib/progress/use-progress";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useCallback, useMemo, type ReactNode } from "react";
import { useLearner } from "@/components/learner/learner-context";
import { ContentSkeleton } from "@/components/learner/session-gate";
import { PageHead, SampleFootnote } from "@/components/learner/parts";
import { MistakesCenter } from "./mistakes-center";
import { ProgressOverview } from "./overview";
import { LoadError, ProgressSelect, SampleBanner, subjectName } from "./parts";
import { scopeFor } from "./scope";
import { StrengthsWeaknesses } from "./topics";

const VIEW_LABELS: Readonly<Record<ProgressView, string>> = { overview: "Overview", topics: "Strengths and weaknesses", mistakes: "Mistakes" };

/**
 * My Progress (Phase 1B.9B/C): one page with Overview, Strengths and weaknesses and the Mistakes
 * Center, filters held in the URL. Everything is derived from the records in this tab; nothing is
 * stored. `lockedSubject` turns it into a subject's progress page (the subject filter is fixed).
 */
export function ProgressPage({ lockedSubject = null, head }: { lockedSubject?: string | null; head?: (counts: { mistakes: number }) => ReactNode }) {
  const { profile, accessState } = useLearner();
  const search = useSearchParams();
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const searchKey = search?.toString() ?? "";
  const params: ProgressParams = useMemo(() => {
    const raw = parseProgressParams(new URLSearchParams(searchKey));
    return lockedSubject ? { ...raw, subject: lockedSubject, board: null, qual: null } : raw;
  }, [searchKey, lockedSubject]);
  const mySubjects = useMemo(() => profile?.subjects ?? [], [profile]);
  const data = useProgress(mySubjects);

  const query = useCallback(
    (change: Record<string, string | null>) => {
      const next = progressQuery(params, change);
      // A locked subject lives in the path, not the query.
      const clean = lockedSubject ? next.replace(/([?&])subject=[^&]*&?/, "$1").replace(/[?&]$/, "") : next;
      return `${pathname}${clean}`;
    },
    [params, pathname, lockedSubject],
  );
  const go = useCallback((change: Record<string, string | null>) => router.push(query(change), { scroll: false }), [router, query]);

  const ready = data.status === "ready" ? data : null;
  const scope = useMemo(() => (ready ? scopeFor(ready.evidence, ready.catalog, mySubjects, params, ready.now) : null), [ready, mySubjects, params]);
  const mistakes = useMemo(
    () => (ready && scope ? deriveAllMistakes(filterAnswers(ready.evidence.answers, { subjects: scope.subjects })) : null),
    [ready, scope],
  );

  const title = lockedSubject ? `Progress · ${subjectName(lockedSubject)}` : "My progress";
  const header = (
    <PageHead
      eyebrow={lockedSubject ? "Subject progress" : undefined}
      title={title}
      lede="How your practice is going, from questions you have answered and marked. Practice categories, never grades or predictions."
    >
      {head ? head({ mistakes: mistakes?.mistakes.filter(isActive).length ?? 0 }) : null}
    </PageHead>
  );

  if (data.status === "loading" || !scope || !mistakes || !ready) {
    if (data.status === "error") {
      return (
        <div className="lpage prg">
          {header}
          <LoadError what="Progress" retry={data.retry} />
        </div>
      );
    }
    return <ContentSkeleton label="Loading your progress" />;
  }

  const boards = [...new Set(scope.allSubjects.map((key) => key.split("/")[0]!))];
  const quals = [...new Set(scope.allSubjects.filter((key) => !params.board || key.startsWith(`${params.board}/`)).map((key) => key.split("/").slice(0, 2).join("/")))];
  const subjectOptions = scope.allSubjects
    .filter((key) => (!params.board || key.startsWith(`${params.board}/`)) && (!params.qual || key.split("/")[1] === params.qual))
    .map((key) => ({ value: key, label: subjectName(key) }));
  const filtered = Boolean(params.subject && !lockedSubject) || params.board || params.qual || params.range !== "all" || params.type || params.source;
  const activeTopics = new Set(mistakes.mistakes.filter(isActive).map((m) => `${m.subjectKey}|${m.topicId}`));

  return (
    <div className="lpage prg">
      {header}
      <SampleBanner scenario={ready.sample} />
      <nav className="prg-views" aria-label="Progress views">
        {(Object.keys(VIEW_LABELS) as ProgressView[]).map((view) => (
          <Link key={view} className="pill-link" href={query({ view: view === "overview" ? null : view, category: null, state: null, kind: null, topic: null })} aria-current={params.view === view ? "page" : undefined}>
            {VIEW_LABELS[view]}
            {view === "mistakes" ? <span className="count">{mistakes.mistakes.filter(isActive).length}</span> : null}
          </Link>
        ))}
      </nav>
      <div className="prg-filters" role="group" aria-label="Filters">
        {!lockedSubject && boards.length > 1 ? (
          <ProgressSelect label="Board" allLabel="All" value={params.board ?? undefined} options={boards.map((b) => ({ value: b, label: isBoardSlug(b) ? getBoardBySlug(b).code : b }))} onChange={(value) => go({ board: value ?? null })} />
        ) : null}
        {!lockedSubject && quals.length > 1 ? (
          <ProgressSelect
            label="Qualification"
            allLabel="All"
            value={params.qual ?? undefined}
            options={[...new Map(quals.map((pair) => [pair.split("/")[1]!, pair] as const)).entries()].map(([qual, pair]) => {
              const subject = scope.allSubjects.map(resolveSubject).find((s) => s && `${s.board}/${s.qualification.slug}` === pair);
              return { value: qual, label: subject ? (boards.length > 1 && !params.board ? `${subject.boardCode} · ${subject.qualification.name}` : subject.qualification.name) : qual };
            })}
            onChange={(value) => go({ qual: value ?? null })}
          />
        ) : null}
        {!lockedSubject && subjectOptions.length > 1 ? (
          <ProgressSelect label="Subject" allLabel="All" value={params.subject ?? undefined} options={subjectOptions} onChange={(value) => go({ subject: value ?? null })} />
        ) : null}
        <ProgressSelect label="Time" allLabel="All time" value={params.range === "all" ? undefined : params.range} options={RANGES.filter((r) => r.value !== "all")} onChange={(value) => go({ range: value ?? null })} />
        <ProgressSelect label="Type" allLabel="All" value={params.type ?? undefined} options={TYPES} onChange={(value) => go({ type: value ?? null })} />
        <ProgressSelect label="Marked by" allLabel="Any" value={params.source ?? undefined} options={SOURCES} onChange={(value) => go({ source: value ?? null })} />
        {filtered ? (
          <Link className="prg-clear" href={query({ board: null, qual: null, subject: null, range: null, type: null, source: null })}>
            Clear filters
          </Link>
        ) : null}
      </div>
      {params.view === "topics" ? (
        <StrengthsWeaknesses scope={scope} catalog={ready.catalog} access={accessState} params={params} query={query} go={go} activeMistakeTopics={activeTopics} />
      ) : params.view === "mistakes" ? (
        <MistakesCenter summary={mistakes} catalog={ready.catalog} access={accessState} params={params} query={query} go={go} from={scope.from} />
      ) : (
        <ProgressOverview scope={scope} catalog={ready.catalog} access={accessState} now={ready.now} query={query} />
      )}
      <details className="prg-rules">
        <summary>How progress is worked out</summary>
        <ul>
          <li>Only submitted attempts count. Marks come from the answer key (multiple choice) or your own marking against the mark scheme. AI estimates never count.</li>
          <li>Answers waiting for your marking are not counted, and are never treated as wrong. Unanswered questions are not counted as mistakes.</li>
          <li>Flash Reveal answers keep their score of 0 and are shown separately; they are not counted as recall.</li>
          <li>A topic&rsquo;s category uses your latest marked answer to each question; earlier answers still count for &ldquo;Improving&rdquo;.</li>
          <li>Improving compares your newest attempts with the ones before, marked the same way, with at least 3 answers each: a rise of 15 points or more, and no fall of 15 or more elsewhere.</li>
          <li>Notes, flashcards, videos and lessons count as finished resources, apart from marks. Flashcard ratings are your own confidence.</li>
          <li>These rules are prototype defaults and may change.</li>
        </ul>
      </details>
      <SampleFootnote>Prototype: progress is worked out from the records in this browser tab, which are gone when the tab closes, and from past papers answered online, which stay in this browser on this device. Nothing is sent anywhere.</SampleFootnote>
    </div>
  );
}
