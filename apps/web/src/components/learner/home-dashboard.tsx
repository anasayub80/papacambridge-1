"use client";

import type { BoardSlug } from "@/data/boards";
import { getSubjects } from "@/data/curriculum";
import { contextLabel, learnerSubjectHref, resolveSubject, subjectKey, subjectLabel, type LearnerSubject } from "@/data/learner";
import { flashcardSubjectKeys } from "@/data/learning/flashcard-subjects";
import { OPEN_OWNED } from "@/data/library-fixtures";
import { updateProfile } from "@/lib/learner-state";
import { routes, type BrowseResource } from "@/lib/routes";
import { ArrowRight, FileText, Layers, Plus, ScrollText, type LucideIcon } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useId, useState } from "react";
import type { HomeLibrary } from "./home-products";
import { ContinueSection, useResumeItems } from "./home-resume";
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

// A subject card's practice line: the same counts as My subjects and the progress pages (1B.9).
const SubjectProgressLine = dynamic(() => import("@/components/progress/home-progress").then((module) => module.SubjectProgressLine), {
  ssr: false,
  loading: () => <span className="lhsub__progress lhsub__progress--none">&nbsp;</span>,
});

// Parents and guardians (Phase 1B.12B, SG3): one line while a request waits, only in builds with the
// Parent / Guardian prototype (a default production build drops it with the literal check).
const GuardianRequestNotice =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/account/guardians/entry-points").then((module) => module.GuardianRequestNotice), { ssr: false })
    : null;

// My products uses My Library's cards and covers; only the sample student has any, so it loads apart.
const HomeProducts = dynamic(() => import("./home-products").then((module) => module.HomeProducts), {
  ssr: false,
  loading: () => (
    <Section id="home-products-loading" title="My products" state="loading" rows={2}>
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

/** "0580 · Core & Extended": the code and the tiers, whichever the subject has. */
function subjectMeta(subject: LearnerSubject): string {
  return [subject.subject.code, subject.subject.tiers].filter(Boolean).join(" · ");
}

/**
 * A subject card, in My Library's card language (learner Home redesign, 14 Dec 2026): the level (the
 * board too when it is another board's), the name, code and tiers, the practice line, what the sample
 * student bought for it, and Open subject, which covers the card.
 */
function SubjectCard({ subject, other, bought }: { subject: LearnerSubject; other: boolean; bought: number }) {
  const titleId = useId();
  return (
    <li className="lhcard lhsub">
      <p className="lhcard__cat">{other ? contextLabel(subject.board, subject.qualification.slug) : subject.qualification.name}</p>
      <h3 className="mlib-card__title" id={titleId}>
        {subject.subject.name}
      </h3>
      {subjectMeta(subject) ? <p className="mlib-card__meta">{subjectMeta(subject)}</p> : null}
      <SubjectProgressLine subjectKey={subject.key} className="lhsub__progress" />
      {bought ? (
        <p className="mlib-card__status">
          <span className="tag tag--green">{bought} bought · sample</span>
        </p>
      ) : null}
      <div className="lhcard__actions">
        <Link className="btn btn--neutral btn--sm mlib-stretch" href={learnerSubjectHref(subject.key)}>
          Open subject<span className="sr-only">: {subjectLabel(subject.subject)}</span>
        </Link>
      </div>
    </li>
  );
}

function MySubjects() {
  const { activity } = useLearner();
  const { current, others } = useMySubjects();
  // Sample purchases that open today (PC_FIXTURES), counted per subject: the same list as My Library.
  const bought = (key: string) => (activity === "sample" ? OPEN_OWNED.filter((item) => item.subjectKey === key).length : 0);
  return (
    <Section
      id="home-subjects"
      title="My subjects"
      action={
        <Link className="lsec__link" href={routes.learnSubjects()}>
          Manage
        </Link>
      }
    >
      <ul className="lhome-grid lhsub-grid">
        {current.map((subject) => (
          <SubjectCard key={subject.key} subject={subject} other={false} bought={bought(subject.key)} />
        ))}
        {others.map((subject) => (
          <SubjectCard key={subject.key} subject={subject} other bought={bought(subject.key)} />
        ))}
        <li className="lhcard lhsub lhsub--add">
          <Link className="lhsub__add" href={routes.learnSubjects()}>
            <Plus width={20} height={20} strokeWidth={2} aria-hidden="true" />
            Add a subject
          </Link>
        </li>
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
  const level = contextLabel(board, qualification).split(" · ").slice(1).join(" · ");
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
      <ul className="lhome-grid lhsub-grid lhsub-grid--pick">
        {all.slice(0, FIRST_CHOICES).map((subject) => {
          const key = subjectKey(board, qualification, subject.slug);
          return (
            <li key={subject.slug} className="lhcard lhsub">
              <p className="lhcard__cat">{level}</p>
              <p className="mlib-card__title">{subject.name}</p>
              {subject.code || subject.tiers ? <p className="mlib-card__meta">{[subject.code, subject.tiers].filter(Boolean).join(" · ")}</p> : null}
              <div className="lhcard__actions">
                <button
                  type="button"
                  className="btn btn--neutral btn--sm mlib-stretch"
                  onClick={() => {
                    updateProfile(profile, { subjects: [...profile.subjects.filter((k) => k !== key), key] });
                    setAnnounce(`Added ${subject.name} to My subjects.`);
                  }}
                >
                  <Plus width={16} height={16} strokeWidth={2} aria-hidden="true" />
                  Add <span className="sr-only">{subject.name} to My subjects</span>
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

/** The free resources a student can open for their level (`BROWSE_RESOURCES`, the public pages). */
const START: readonly { readonly id: BrowseResource; readonly label: string; readonly text: string; readonly icon: LucideIcon }[] = [
  { id: "past-papers", label: "Past papers", text: "Question papers and mark schemes", icon: FileText },
  { id: "syllabuses", label: "Syllabuses", text: "What each exam covers", icon: ScrollText },
];

/**
 * "Start studying" (learner Home redesign, 14 Dec 2026): in Continue studying's place while there is
 * nothing to continue, the free resources for the student's level, as the subject page's study
 * tiles (`.ldest`). They open the same public pages as the header's menus.
 */
function StartSection({ board, qualification }: { board: BoardSlug; qualification: string }) {
  // Flashcards (owner brief, 17 Dec 2026), where the level has decks: the learner Flashcards page.
  const cards = flashcardSubjectKeys().some((key) => key.startsWith(`${board}/${qualification}/`));
  const tiles = [
    ...START.map(({ id, label, text, icon }) => ({ id: id as string, label, text, icon, href: routes.qualificationResource(board, qualification, id) })),
    ...(cards
      ? [{ id: "flashcards", label: "Flashcards", text: "Revise key concepts and test your knowledge", icon: Layers, href: routes.learnFlashcardDecks({ board, qualification }) }]
      : []),
  ];
  return (
    <Section id="home-start" title="Start studying">
      <ul className="ldests lhome-start">
        {tiles.map(({ id, label, text, icon: Icon, href }) => (
          <li key={id}>
            <Link className="ldest" href={href}>
              <Icon className="ldest__icon" width={20} height={20} strokeWidth={1.8} aria-hidden="true" />
              <span className="ldest__text">
                <span className="ldest__title">{label}</span>
                <span className="ldest__sub">{text}</span>
              </span>
              <ArrowRight className="ldest__go" width={16} height={16} strokeWidth={2} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/**
 * Learner Home (Phase 1B.1; 1B.11C; redesigned on the owner's brief of 14 Dec 2026 in My Library's
 * card-grid style). Under the greeting and the study context, in this order: Continue studying (or
 * Start studying when there is nothing to continue), My subjects with Today's plan beside it, and
 * My products. Sections with nothing to show aren't rendered; a student without subjects chooses
 * one here. Each slow section has its own loading and error state; the page never waits for one.
 */
export function HomeDashboard({ library }: { library: HomeLibrary }) {
  const { activity, account, profile } = useLearner();
  const { current, others } = useMySubjects();
  const items = useResumeItems();
  const hasSubjects = current.length + others.length > 0;
  const board = profile?.board ?? null;
  const qualification = profile?.qualification ?? null;
  return (
    <div className="lpage lhome">
      <header className="lhead lhome__head">
        <div className="lhead__main">
          <h1 className="lhead__title" tabIndex={-1}>
            {activity === "sample" ? `Welcome back, ${firstName(account.name)}` : `Welcome, ${firstName(account.name)}`}
          </h1>
          {board && qualification ? <p className="lhead__lede">{contextLabel(board, qualification)}</p> : null}
        </div>
      </header>
      <ProNotice />
      {(process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1") && GuardianRequestNotice ? <GuardianRequestNotice /> : null}
      <div className="lhome__body">
        <ContinueSection items={items} />
        {!items.length && hasSubjects && board && qualification ? <StartSection board={board} qualification={qualification} /> : null}
        <div className="lhome__row" data-plan={hasSubjects || undefined}>
          <div className="lhome__subj">{hasSubjects ? <MySubjects /> : <FirstSubject />}</div>
          {hasSubjects ? (
            <div className="lhome__plan">
              <HomeProgress />
            </div>
          ) : null}
        </div>
        {activity === "sample" && board ? <HomeProducts library={library} /> : null}
      </div>
      <SampleFootnote />
    </div>
  );
}
