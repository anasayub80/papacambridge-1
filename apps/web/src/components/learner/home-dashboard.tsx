"use client";

import { contextLabel, learnerSubjectHref, resolveSubject, subjectKey, type LearnerSubject } from "@/data/learner";
import { getSubjects } from "@/data/curriculum";
import { updateProfile } from "@/lib/learner-state";
import { routes } from "@/lib/routes";
import { Plus } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { ContinueSection } from "./home-resume";
import { useLearner, useLearnerUi } from "./learner-context";
import { EmptyNote, ProNotice, SampleFootnote, Section } from "./parts";

// Today's plan (1B.9) loads after the rest of Home, with its own skeleton.
const HomeProgress = dynamic(() => import("@/components/progress/home-progress").then((module) => module.HomeProgress), {
  ssr: false,
  loading: () => (
    <Section id="home-plan-loading" title="Today’s plan" state="loading" rows={2}>
      {null}
    </Section>
  ),
});

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || "there";
}

/** The student's subjects, split into the current board and qualification and the rest. */
export function useMySubjects(): { current: LearnerSubject[]; others: LearnerSubject[] } {
  const { profile } = useLearner();
  const all = (profile?.subjects ?? []).map(resolveSubject).filter((s): s is LearnerSubject => s !== null);
  const inContext = (s: LearnerSubject) => s.board === profile?.board && s.qualification.slug === profile?.qualification;
  return { current: all.filter(inContext), others: all.filter((s) => !inContext(s)) };
}

/** A subject tile: its name and code; the board and qualification only when they differ from the current ones. */
function SubjectTile({ subject, other }: { subject: LearnerSubject; other: boolean }) {
  return (
    <li>
      <Link className="lsubj" href={learnerSubjectHref(subject.key)}>
        <span className="lsubj__name">{subject.subject.name}</span>
        {subject.subject.code ? <span className="lsubj__code">{subject.subject.code}</span> : null}
        {other ? <span className="lsubj__ctx">{contextLabel(subject.board, subject.qualification.slug)}</span> : null}
      </Link>
    </li>
  );
}

function MySubjects() {
  const { profile } = useLearner();
  const { current, others } = useMySubjects();
  const context = profile?.board && profile.qualification ? contextLabel(profile.board, profile.qualification) : null;
  return (
    <Section
      id="home-subjects"
      title="My subjects"
      action={
        <Link className="lsec__link" href={routes.learnSubjects()}>
          Add or manage
        </Link>
      }
    >
      {current.length ? null : (
        <EmptyNote title={context ? `No subjects for ${context} yet` : "No subjects for this board yet"}>Your subjects from other boards are below.</EmptyNote>
      )}
      <ul className="lsubjs">
        {current.map((subject) => (
          <SubjectTile key={subject.key} subject={subject} other={false} />
        ))}
        {others.map((subject) => (
          <SubjectTile key={subject.key} subject={subject} other />
        ))}
      </ul>
    </Section>
  );
}

/** How many of the qualification's subjects a new student sees before "All subjects". */
const FIRST_CHOICES = 6;

/** A student without subjects: pick the first one right here (it opens with one click afterwards). */
function FirstSubject() {
  const { profile } = useLearner();
  const { setContextOpen } = useLearnerUi();
  const [announce, setAnnounce] = useState("");
  if (!profile?.board || !profile.qualification) {
    return (
      <Section id="home-first" title="Choose your exam board">
        <EmptyNote
          title="Start with your exam board and qualification"
          action={
            <button type="button" className="btn btn--primary btn--sm" aria-haspopup="dialog" onClick={() => setContextOpen(true)}>
              Choose an exam board
            </button>
          }
        >
          Then add the subjects you study. You can change both later.
        </EmptyNote>
      </Section>
    );
  }
  const board = profile.board;
  const qualification = profile.qualification;
  const all = getSubjects(board, qualification);
  return (
    <Section
      id="home-first"
      title="Choose your first subject"
      action={
        <Link className="lsec__link" href={routes.learnSubjects()}>
          All {all.length} subjects
        </Link>
      }
    >
      <p className="sr-only" role="status" aria-live="polite">
        {announce}
      </p>
      <ul className="lsubjs">
        {all.slice(0, FIRST_CHOICES).map((subject) => {
          const key = subjectKey(board, qualification, subject.slug);
          return (
            <li key={subject.slug}>
              <button
                type="button"
                className="lsubj lsubj--add"
                onClick={() => {
                  updateProfile(profile, { subjects: [...profile.subjects.filter((k) => k !== key), key] });
                  setAnnounce(`Added ${subject.name} to My subjects.`);
                }}
              >
                <span className="lsubj__name">{subject.name}</span>
                {subject.code ? <span className="lsubj__code">{subject.code}</span> : null}
                <span className="lsubj__add">
                  <Plus width={16} height={16} strokeWidth={2} aria-hidden="true" />
                  Add <span className="sr-only">{subject.name} to My subjects</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

/**
 * Learner Home (Phase 1B.1, rebuilt in 1B.11C): a starting point, not a directory. Three sections at
 * most: Continue studying (every kind of unfinished study in one list), My subjects and Today's plan.
 * Sections with nothing to show aren't rendered; a student without subjects chooses one here.
 * Progress, mistakes, history, purchases and Pro details live on their own pages.
 */
export function HomeDashboard() {
  const { activity, account } = useLearner();
  const { current, others } = useMySubjects();
  const hasSubjects = current.length + others.length > 0;
  return (
    <div className="lpage lhome">
      <header className="lhead lhome__head">
        <div className="lhead__main">
          <h1 className="lhead__title" tabIndex={-1}>
            {activity === "sample" ? `Welcome back, ${firstName(account.name)}` : `Welcome, ${firstName(account.name)}`}
          </h1>
        </div>
      </header>
      <ProNotice />
      <div className="lhome__grid" data-subjects={hasSubjects ? "" : undefined}>
        <div className="lhome__cont">
          <ContinueSection />
        </div>
        <div className="lhome__subj">{hasSubjects ? <MySubjects /> : <FirstSubject />}</div>
        {hasSubjects ? (
          <div className="lhome__plan">
            <HomeProgress />
          </div>
        ) : null}
      </div>
      <SampleFootnote />
    </div>
  );
}
