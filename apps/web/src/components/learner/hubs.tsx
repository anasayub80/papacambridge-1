"use client";

import { contextLabel, subjectLabel, type LearnerSubject } from "@/data/learner";
import { flashcardSubjectKeys } from "@/data/learning/flashcard-subjects";
import { answeredCount, modeLabel, sourceLabel } from "@/lib/mcq/attempt";
import { useMcqOwner, useOwnerAttempts } from "@/lib/mcq/attempt-store";
import type { BoardSlug } from "@/data/boards";
import { routes, type BrowseResource } from "@/lib/routes";
import { solveHref } from "@/components/mcq/hub-sections";
import {
  ArrowRight,
  BookMarked,
  Bookmark,
  CalendarClock,
  Clapperboard,
  FileText,
  History,
  Layers,
  ListChecks,
  NotebookText,
  Package,
  RotateCcw,
  ScrollText,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { useLearner, useLearnerUi } from "./learner-context";
import { ActivityRow, EmptyNote, PageHead, Section } from "./parts";
import { splitSubjects } from "./subject-groups";

/*
 * Learner hubs (Phase 1B.11B): the sidebar's Past papers, MCQ practice and Courses and resources.
 * Each starts from the student's own subjects (the current board and qualification first, others
 * apart) so a subject's papers or practice are one click away. Subject listings still open the
 * public pages until the learner-area versions arrive (1B.11E).
 */

interface HubRow {
  readonly key: string;
  readonly label: string;
  readonly sub?: string;
  readonly href: string | null;
  readonly icon: LucideIcon;
}

function Rows({ rows }: { rows: readonly HubRow[] }) {
  return (
    <ul className="ltools">
      {rows.map(({ key, label, sub, href, icon: Icon }) => (
        <li key={key}>
          {href ? (
            <Link className="ltool" href={href}>
              <Icon className="ltool__icon" width={20} height={20} strokeWidth={1.8} aria-hidden="true" />
              <span className="ltool__text">
                <span className="ltool__label">{label}</span>
                {sub ? <span className="ltool__sub">{sub}</span> : null}
              </span>
              <ArrowRight className="ltool__go" width={16} height={16} strokeWidth={2} aria-hidden="true" />
            </Link>
          ) : (
            <span className="ltool ltool--off">
              <Icon className="ltool__icon" width={20} height={20} strokeWidth={1.8} aria-hidden="true" />
              <span className="ltool__text">
                <span className="ltool__label">{label}</span>
                {sub ? <span className="ltool__sub">{sub}</span> : null}
              </span>
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

/** The student's subjects as rows, the current study context first and other boards apart. */
function SubjectSections({ id, row, empty }: { id: string; row: (subject: LearnerSubject) => HubRow; empty: ReactNode }) {
  const session = useLearner();
  const { current, others } = splitSubjects(session);
  const { profile } = session;
  const context = profile?.board && profile.qualification ? contextLabel(profile.board, profile.qualification) : null;
  if (!current.length && !others.length) return <>{empty}</>;
  return (
    <>
      <Section id={`${id}-current`} title={context ?? "Your subjects"}>
        {current.length ? (
          <Rows rows={current.map(row)} />
        ) : (
          <EmptyNote title={`No subjects for ${context ?? "this board"} yet`}>Your other subjects are listed below.</EmptyNote>
        )}
      </Section>
      {others.length ? (
        <Section id={`${id}-others`} title="Other boards">
          <Rows rows={others.map((subject) => ({ ...row(subject), sub: contextLabel(subject.board, subject.qualification.slug) }))} />
        </Section>
      ) : null}
    </>
  );
}

function NoSubjects({ browse, browseLabel }: { browse: string; browseLabel: string }) {
  const { profile } = useLearner();
  const { setContextOpen } = useLearnerUi();
  return (
    <EmptyNote
      title="No subjects yet"
      action={
        <>
          {profile?.board ? (
            <Link className="btn btn--primary btn--sm" href={routes.learnSubjects()}>
              Choose subjects
            </Link>
          ) : (
            <button type="button" className="btn btn--primary btn--sm" aria-haspopup="dialog" onClick={() => setContextOpen(true)}>
              Choose an exam board
            </button>
          )}
          <Link className="btn btn--neutral btn--sm" href={browse}>
            {browseLabel}
          </Link>
        </>
      }
    >
      Add the subjects you&rsquo;re studying and they&rsquo;ll be listed here.
    </EmptyNote>
  );
}

/** Past papers for the student's board and qualification: each subject there opens its papers. */
function pastPapersHref(profile: ReturnType<typeof useLearner>["profile"]): string {
  if (profile?.board && profile.qualification) return routes.qualificationPastPapers(profile.board, profile.qualification);
  if (profile?.board) return routes.boardPastPapers(profile.board);
  return routes.boards();
}

/** Past papers: each subject's papers and mark schemes. `paperQualifications` lists "board/qualification" keys with papers. */
export function PapersHub({ paperQualifications }: { paperQualifications: readonly string[] }) {
  const { profile } = useLearner();
  const has = (subject: LearnerSubject) =>
    paperQualifications.includes(`${subject.board}/${subject.qualification.slug}`) && subject.subject.resources.includes("yearly-papers");
  return (
    <div className="lpage lhub">
      <PageHead title="Past papers" lede="Question papers and mark schemes for your subjects, by year and series." />
      <SubjectSections
        id="papers"
        row={(subject) => ({
          key: subject.key,
          label: subjectLabel(subject.subject),
          // The canonical public listing (owner brief, 14 Dec 2026: one page for every visitor).
          href: has(subject) ? routes.pastPapers(subject.board, subject.qualification.slug, subject.subject.slug) : null,
          sub: has(subject) ? undefined : "No past papers here yet",
          icon: FileText,
        })}
        empty={<NoSubjects browse={pastPapersHref(profile)} browseLabel="Browse all past papers" />}
      />
      <p className="lhub__more">
        <Link href={pastPapersHref(profile)}>All past papers for your board</Link>
      </p>
    </div>
  );
}

/** This tab's unfinished multiple-choice papers, resumable here. */
function UnfinishedPapers() {
  const { owner } = useMcqOwner();
  const open = useOwnerAttempts(owner)
    .filter((attempt) => attempt.status === "in-progress")
    .slice(0, 3);
  if (!open.length) return null;
  return (
    <Section id="mcq-continue" title="Continue solving">
      <ul className="lacts">
        {open.map((attempt) => (
          <ActivityRow
            key={attempt.id}
            showWhen={false}
            item={{
              id: attempt.id,
              kind: "mcq",
              title: `${attempt.title} · ${sourceLabel(attempt.source)}`,
              subjectKey: attempt.subjectKey,
              detail: `${modeLabel(attempt.mode)} · ${answeredCount(attempt)} of ${attempt.questionIds.length} answered`,
              progress: null,
              href: solveHref(attempt, routes.learnMcq()),
              when: new Date(attempt.updatedAt).toISOString().slice(0, 10),
            }}
          />
        ))}
      </ul>
    </Section>
  );
}

/** MCQ practice: free online papers per subject, then mistakes, saved questions and history. */
export function McqHub({ mcqSubjects }: { mcqSubjects: readonly string[] }) {
  const { profile } = useLearner();
  return (
    <div className="lpage lhub">
      <PageHead title="MCQ practice" lede="Solve multiple-choice papers online and get marked straight away. Free, as often as you like." />
      <UnfinishedPapers />
      <SubjectSections
        id="mcq"
        row={(subject) => {
          const ready = mcqSubjects.includes(subject.key);
          return {
            key: subject.key,
            label: subjectLabel(subject.subject),
            href: ready ? routes.mcqSubject(subject.board, subject.qualification.slug, subject.subject.slug) : null,
            sub: ready ? undefined : "No papers to solve online yet",
            icon: ListChecks,
          };
        }}
        empty={<NoSubjects browse={routes.mcq()} browseLabel="All subjects with papers" />}
      />
      <Section id="mcq-improve" title="Review">
        <Rows
          rows={[
            { key: "mistakes", label: "Mistakes", sub: "Questions you got wrong, to try again", href: routes.learnProgress({ view: "mistakes" }), icon: RotateCcw },
            { key: "saved", label: "Saved questions", href: routes.learnLibrary("saved"), icon: Bookmark },
            { key: "history", label: "Study history", sub: "Every paper you started or finished", href: routes.learnLibrary("history"), icon: History },
          ]}
        />
      </Section>
      {profile?.board ? (
        <p className="lhub__more">
          <Link href={routes.mcq()}>All subjects with papers to solve</Link>
        </p>
      ) : null}
    </div>
  );
}

/** Courses and resources: courses and study packs to buy, and the free resources for the current board. */
export function ResourcesHub() {
  const { profile } = useLearner();
  const board = profile?.board ?? null;
  // The student's own level when they set one (as on Past papers), else the board's levels.
  const resourceHref = (slug: BoardSlug, resource: BrowseResource) =>
    profile?.qualification ? routes.qualificationResource(slug, profile.qualification, resource) : routes.boardResource(slug, resource);
  const code = board && profile?.qualification ? contextLabel(board, profile.qualification).split(" · ")[0] : null;
  return (
    <div className="lpage lhub">
      <PageHead title="Courses and resources" lede={code ? `Courses, products and free study resources for ${code}.` : "Courses, products and free study resources."} />
      <Section id="res-paid" title="Courses and products">
        <Rows
          rows={[
            { key: "courses", label: "Courses", sub: "Video courses for your subjects", href: routes.courses(board ? { board } : {}), icon: Clapperboard },
            { key: "packs", label: "Products and books", href: routes.products(board ? { board } : {}), icon: Package },
            { key: "owned", label: "What you bought", sub: "In My Library", href: routes.learnLibrary("products"), icon: BookMarked },
          ]}
        />
      </Section>
      <Section id="res-free" title="Free study resources">
        {board ? (
          <Rows
            rows={[
              { key: "topical", label: "Topical past papers", href: resourceHref(board, "topical-papers"), icon: BookMarked },
              { key: "syllabuses", label: "Syllabuses", href: resourceHref(board, "syllabuses"), icon: ScrollText },
              { key: "timetables", label: "Exam timetables", href: routes.timetables(board), icon: CalendarClock },
              // Owner brief, 17 Dec 2026: where the board has decks.
              ...(flashcardSubjectKeys().some((key) => key.startsWith(`${board}/`))
                ? [
                    {
                      key: "flashcards",
                      label: "Flashcards",
                      sub: "Revise key concepts and test your knowledge",
                      href: routes.learnFlashcardDecks({ board, qualification: profile?.qualification ?? null }),
                      icon: Layers,
                    },
                  ]
                : []),
            ]}
          />
        ) : (
          <Rows rows={[{ key: "boards", label: "Exam boards", sub: "Choose a board to see its free resources", href: routes.boards(), icon: NotebookText }]} />
        )}
      </Section>
    </div>
  );
}
