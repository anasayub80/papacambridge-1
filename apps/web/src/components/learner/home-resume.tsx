"use client";

import { ACTIVITY_LABELS, contextLabel, resolveSubject, SAMPLE_CONTINUE, subjectLabel, type ActivityKind } from "@/data/learner";
import { VIDEO_KIND_LABELS } from "@/data/video/model";
import { isExpired, progressCounts } from "@/lib/assessment/attempt";
import { attemptHref as examHref, resultsHref as examResultsHref } from "@/lib/assessment/links";
import { summarise } from "@/lib/assessment/results";
import { useOwnerExamAttempts } from "@/lib/assessment/store";
import { useLearningActivity } from "@/lib/learning/activity";
import { clockTime } from "@/lib/media-time";
import { answeredCount, formatClock, modeLabel, remainingMs, sourceLabel } from "@/lib/mcq/attempt";
import { useMcqOwner, useOwnerAttempts } from "@/lib/mcq/attempt-store";
import { useStudyOwner } from "@/lib/owner";
import { routes } from "@/lib/routes";
import { isSitePath } from "@/lib/tab-store";
import { resumePoint, useVideoRecords, watchedShare } from "@/lib/video/progress";
import { solveHref } from "@/components/mcq/hub-sections";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useLearner } from "./learner-context";
import { ACTIVITY_ICONS, Meter, Section, useSectionState } from "./parts";

/*
 * Home's one "Continue studying" list (Phase 1B.11C). It merges every kind of unfinished study in
 * this tab (mock exams and tests, MCQ papers, notes, topical questions, flashcards, videos and
 * course lessons), most relevant first: a running exam timer, then anything waiting to be marked,
 * then the most recent. The first is the main card, a few more follow as rows, and Study history
 * has the full list. A returning sample account adds its labelled sample items after real ones.
 */

export interface ResumeItem {
  readonly id: string;
  readonly kind: ActivityKind;
  /** The kind as the student would say it ("Mock exam", "Revision notes"). */
  readonly label: string;
  readonly title: string;
  readonly subjectKey: string;
  readonly detail: string;
  readonly href: string;
  readonly updatedAt: number;
  /** 2: a running timer; 1: waiting for the student (time up, answers to mark); 0: the rest. */
  readonly urgency: 0 | 1 | 2;
  readonly progress: number | null;
  readonly sample?: boolean;
}

const EXAM_KIND = { mock: "Mock exam", custom: "Custom test", retry: "Practice retry" } as const;
/** Rows after the main card. */
const MORE_ROWS = 3;

/** Most relevant first; one entry per destination. Exported for tests. */
export function orderResume(items: readonly ResumeItem[]): ResumeItem[] {
  const seen = new Set<string>();
  return [...items]
    .sort((a, b) => Number(Boolean(a.sample)) - Number(Boolean(b.sample)) || b.urgency - a.urgency || b.updatedAt - a.updatedAt)
    .filter((item) => {
      const key = item.href.split("#")[0]!;
      if (seen.has(key) || seen.has(item.id)) return false;
      seen.add(key);
      seen.add(item.id);
      return true;
    });
}

function useResumeItems(): ResumeItem[] {
  const { activity } = useLearner();
  const { owner } = useMcqOwner();
  const { owner: studyOwner } = useStudyOwner();
  const exams = useOwnerExamAttempts(owner);
  const papers = useOwnerAttempts(owner);
  const learning = useLearningActivity(owner);
  const videos = useVideoRecords(studyOwner);
  const [now] = useState(() => Date.now());

  return useMemo(() => {
    const items: ResumeItem[] = [];
    for (const attempt of exams) {
      const kind = EXAM_KIND[attempt.assessment.type];
      const base = { id: attempt.id, kind: "exam" as const, label: kind, title: attempt.assessment.title, subjectKey: attempt.subjectKey, updatedAt: attempt.updatedAt, progress: null };
      if (attempt.status === "in-progress") {
        const href = examHref(attempt);
        if (!href) continue;
        const counts = progressCounts(attempt);
        if (isExpired(attempt, now)) {
          items.push({ ...base, detail: "Time is up: open it to submit", href, urgency: 1 });
        } else {
          const left = attempt.timer.limitMs !== null ? remainingMs(attempt.timer, now) : null;
          items.push({
            ...base,
            label: left !== null ? `${kind} · timer running` : kind,
            detail: `${counts.answered} of ${counts.total} answered${left !== null ? ` · ${formatClock(left)} left` : ""}`,
            href,
            urgency: left !== null ? 2 : 0,
          });
        }
      } else {
        const pending = summarise(attempt, now).pending.questions;
        const href = examResultsHref(attempt);
        if (pending && href) items.push({ ...base, detail: `Submitted · ${pending} question${pending === 1 ? "" : "s"} to mark`, href, urgency: 1 });
      }
    }
    for (const attempt of papers) {
      if (attempt.status !== "in-progress") continue;
      items.push({
        id: attempt.id,
        kind: "mcq",
        label: ACTIVITY_LABELS.mcq,
        title: `${attempt.title} · ${sourceLabel(attempt.source)}`,
        subjectKey: attempt.subjectKey,
        detail: `${modeLabel(attempt.mode)} · ${answeredCount(attempt)} of ${attempt.questionIds.length} answered`,
        href: solveHref(attempt, routes.learn()),
        updatedAt: attempt.updatedAt,
        urgency: 0,
        progress: null,
      });
    }
    for (const entry of learning) {
      if (entry.done || !entry.item.href) continue;
      items.push({ ...entry.item, label: ACTIVITY_LABELS[entry.item.kind], href: entry.item.href, updatedAt: entry.updatedAt, urgency: 0 });
    }
    for (const record of videos) {
      if (record.complete || !(record.position > 0 || record.watched.length > 0) || !isSitePath(record.href)) continue;
      const stopped = resumePoint(record);
      items.push({
        id: record.id,
        kind: "lesson",
        label: VIDEO_KIND_LABELS[record.kind],
        title: record.title,
        subjectKey: record.subjectKey,
        detail: stopped > 0 ? `Stopped at ${clockTime(stopped)}` : "Started",
        href: record.href,
        updatedAt: record.updatedAt,
        urgency: 0,
        progress: watchedShare(record),
      });
    }
    if (activity === "sample") {
      SAMPLE_CONTINUE.forEach((item, index) => {
        if (!item.href) return;
        items.push({ ...item, label: ACTIVITY_LABELS[item.kind], href: item.href, updatedAt: -index, urgency: 0, sample: true });
      });
    }
    return orderResume(items);
  }, [activity, exams, papers, learning, videos, now]);
}

function SampleTag({ item }: { item: ResumeItem }) {
  return item.sample ? <span className="tag tag--amber">Sample</span> : null;
}

/** The subject, with its board only when it is not the one the student is browsing (the sidebar shows that). */
function SubjectLine({ subjectKey }: { subjectKey: string }) {
  const { profile } = useLearner();
  const subject = resolveSubject(subjectKey);
  if (!subject) return null;
  const here = profile?.board && profile.qualification ? subjectKey.startsWith(`${profile.board}/${profile.qualification}/`) : false;
  return <>{here ? subjectLabel(subject.subject) : `${subjectLabel(subject.subject)} · ${contextLabel(subject.board, subject.qualification.slug)}`}</>;
}

function ResumeCard({ item }: { item: ResumeItem }) {
  const Icon = ACTIVITY_ICONS[item.kind];
  return (
    <div className="lresume lresume--home">
      <div className="lresume__body">
        <p className="lres-kind">
          <Icon className="lresume__icon" width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
          <span>
            {item.label} · <SubjectLine subjectKey={item.subjectKey} />
          </span>
          <SampleTag item={item} />
        </p>
        <h3 className="lresume__title">{item.title}</h3>
        <p className="lres-detail">{item.detail}</p>
        {item.progress !== null && item.progress > 0 ? <Meter value={item.progress} label={`${Math.round(item.progress * 100)}% done${item.sample ? " (sample)" : ""}`} /> : null}
      </div>
      <Link className="btn btn--primary btn--md lresume__go" href={item.href}>
        Resume <span className="sr-only">{item.title}</span>
        <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
      </Link>
    </div>
  );
}

function ResumeRow({ item }: { item: ResumeItem }) {
  const Icon = ACTIVITY_ICONS[item.kind];
  return (
    <li className="lact">
      <Icon className="lact__icon" width={20} height={20} strokeWidth={1.8} aria-hidden="true" />
      <div className="lact__body">
        <Link className="lact__title" href={item.href}>
          {item.title}
        </Link>
        <p className="lact__detail">
          <span>
            {item.label} · <SubjectLine subjectKey={item.subjectKey} /> · {item.detail}
          </span>
          <SampleTag item={item} />
        </p>
      </div>
      <ArrowRight className="lact__go" width={18} height={18} strokeWidth={2} aria-hidden="true" />
    </li>
  );
}

/** "Continue studying", or nothing at all when there is nothing to continue. */
export function ContinueSection() {
  const { sections } = useLearner();
  const [state, retry] = useSectionState(sections);
  const items = useResumeItems();
  const [first, ...rest] = items;
  if (!first) return null;
  return (
    <Section
      id="home-continue"
      title="Continue studying"
      state={state}
      onRetry={retry}
      rows={2}
      action={
        <Link className="lsec__link" href={routes.learnLibrary("history")}>
          Study history
        </Link>
      }
    >
      <ResumeCard item={first} />
      {rest.length ? (
        <ul className="lacts lresume__more">
          {rest.slice(0, MORE_ROWS).map((item) => (
            <ResumeRow key={item.id} item={item} />
          ))}
        </ul>
      ) : null}
    </Section>
  );
}
