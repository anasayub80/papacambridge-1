"use client";

import {
  ACTIVITY_LABELS,
  contextLabel,
  learnerSubjectHref,
  relativeDay,
  resolveSubject,
  SAMPLE_CONTINUE,
  SAMPLE_RECENT,
  subjectLabel,
  type LearnerSubject,
} from "@/data/learner";
import type { BoardSlug } from "@/data/boards";
import { OPEN_OWNED } from "@/data/library-fixtures";
import { boardFirst } from "@/lib/library/order";
import { getBoardTerms } from "@/data/curriculum";
import { plural } from "@/data/pro-sessions";
import { answeredCount, modeLabel, sourceLabel } from "@/lib/mcq/attempt";
import { useMcqOwner, useOwnerAttempts } from "@/lib/mcq/attempt-store";
import { routes } from "@/lib/routes";
import { solveHref } from "@/components/mcq/hub-sections";
import { useWishlist } from "@/lib/wishlist";
import { useLearningActivity } from "@/lib/learning/activity";
import { useSavedLearning } from "@/lib/learning/saved";
import { useSavedQuestions } from "@/lib/mcq/saved";
import {
  ArrowRight,
  BookMarked,
  CalendarDays,
  ChartLine,
  CircleCheck,
  Clapperboard,
  ClipboardList,
  FileText,
  Layers,
  ListChecks,
  NotebookText,
  Plus,
} from "lucide-react";
import { ContinueWatching } from "@/components/video-learning/continue-watching";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useLearner, useLearnerUi } from "./learner-context";
import {
  ACTIVITY_ICONS,
  ActivityRow,
  EmptyNote,
  Meter,
  PlannedTag,
  ProNotice,
  ProPanel,
  SampleFootnote,
  Section,
  SubjectContext,
  useSectionState,
} from "./parts";

// Today's plan, topics to focus on, mistakes and recent results (1B.9F) load after the rest of Home.
const HomeProgress = dynamic(() => import("@/components/progress/home-progress").then((module) => module.HomeProgress), {
  ssr: false,
  loading: () => (
    <Section id="home-plan-loading" title="Your plan and progress" state="loading" rows={2}>
      {null}
    </Section>
  ),
});
const SubjectProgressLine = dynamic(() => import("@/components/progress/home-progress").then((module) => module.SubjectProgressLine), {
  ssr: false,
  loading: () => <span className="lsubj__progress lsubj__progress--none">&nbsp;</span>,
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

/** Where "Past papers" goes from Home: the qualification's subject list, else the board, else all boards. */
function papersHref(board: BoardSlug | null, qualification: string | null): string {
  if (board && qualification) return routes.qualification(board, qualification);
  if (board) return routes.board(board);
  return routes.boards();
}

function Greeting() {
  const { account, profile, activity } = useLearner();
  const { setContextOpen } = useLearnerUi();
  const { current } = useMySubjects();
  const terms = profile?.board ? getBoardTerms(profile.board) : null;
  return (
    <header className="lhead lhome__head">
      <div className="lhead__main">
        <h1 className="lhead__title" tabIndex={-1}>
          {activity === "sample" ? `Welcome back, ${firstName(account.name)}` : `Welcome, ${firstName(account.name)}`}
        </h1>
        <p className="lhome__context">
          {profile?.board && profile.qualification ? (
            <>
              <span className="lhome__ctx">{terms?.displayName}</span>
              <span aria-hidden="true">·</span>
              <span className="lhome__ctx">{contextLabel(profile.board, profile.qualification).split(" · ")[1]}</span>
              <span aria-hidden="true">·</span>
              <span>{current.length ? plural(current.length, "subject") : "No subjects yet"}</span>
            </>
          ) : (
            <span>No exam board chosen yet</span>
          )}
          <button type="button" className="lhome__change" aria-haspopup="dialog" onClick={() => setContextOpen(true)}>
            Change<span className="sr-only"> exam board and qualification</span>
          </button>
        </p>
      </div>
    </header>
  );
}

function ContinueStudying() {
  const { sections } = useLearner();
  const [state, retry] = useSectionState(sections);
  const [first, ...rest] = SAMPLE_CONTINUE;
  if (!first) return null;
  const Icon = ACTIVITY_ICONS[first.kind];
  return (
    <Section id="home-continue" title="Continue studying" sample state={state} onRetry={retry} rows={2}>
      <div className="lresume">
        <div className="lresume__top">
          <Icon className="lresume__icon" width={22} height={22} strokeWidth={1.8} aria-hidden="true" />
          <p className="lresume__kind">
            {ACTIVITY_LABELS[first.kind]} · <SubjectContext subjectKey={first.subjectKey} />
          </p>
          <span className="lresume__when">{relativeDay(first.when)}</span>
        </div>
        <h3 className="lresume__title">{first.title}</h3>
        <div className="lresume__progress">
          <span>{first.detail}</span>
          {first.progress !== null ? <Meter value={first.progress} label={`${Math.round(first.progress * 100)}% (sample)`} /> : null}
        </div>
        <Link className="btn btn--primary btn--md lresume__go" href={first.href ?? routes.learn()}>
          Resume
          <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
        </Link>
      </div>
      <ul className="lacts">
        {rest.map((item) =>
          item.planned ? (
            <li className="lact lact--planned" key={item.id}>
              <ACTIVITY_ICONS.mcq className="lact__icon" width={20} height={20} strokeWidth={1.8} aria-hidden="true" />
              <div className="lact__body">
                <p className="lact__kind">
                  {ACTIVITY_LABELS[item.kind]} · <SubjectContext subjectKey={item.subjectKey} />
                </p>
                <p className="lact__title lact__title--static">{item.title}</p>
                <p className="lact__detail">
                  <PlannedTag phase={item.planned.phase} />
                  <span>The MCQ solver isn&rsquo;t built yet, so this session can&rsquo;t resume.</span>
                </p>
                <Link className="lact__alt" href={item.planned.fallbackHref}>
                  {item.planned.fallbackLabel}
                </Link>
              </div>
            </li>
          ) : (
            <ActivityRow key={item.id} item={item} showWhen={false} showProgress />
          ),
        )}
      </ul>
    </Section>
  );
}

/** Real unfinished multiple-choice attempts in this tab (not sample data), resumable from Home. */
function UnfinishedMcq() {
  const { owner } = useMcqOwner();
  const attempts = useOwnerAttempts(owner);
  const open = attempts.filter((attempt) => attempt.status === "in-progress").slice(0, 3);
  if (!open.length) return null;
  return (
    <Section id="home-mcq" title="Unfinished multiple-choice" action={<Link href={routes.mcqHistory()}>All attempts</Link>}>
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
              href: solveHref(attempt, routes.learn()),
              when: new Date(attempt.updatedAt).toISOString().slice(0, 10),
            }}
          />
        ))}
      </ul>
    </Section>
  );
}

/**
 * Mock exams and tests waiting for the student (Phase 1B.8). Loaded on its own, after the page: it
 * reads this tab's records only, and pages that share this module's hooks don't carry it.
 */
const UnfinishedExams = dynamic(() => import("./home-exams").then((module) => module.UnfinishedExams), { ssr: false });

/** Real unfinished topic learning in this tab (Phase 1B.4): notes, question sets and flashcard rounds. */
function UnfinishedLearning() {
  const { owner } = useMcqOwner();
  const open = useLearningActivity(owner)
    .filter((entry) => !entry.done)
    .slice(0, 4);
  if (!open.length) return null;
  return (
    <Section id="home-learning" title="Pick up where you left off" action={<Link className="lsec__link" href={routes.learnLibrary("history")}>Study history</Link>}>
      <ul className="lacts">
        {open.map((entry) => (
          <ActivityRow key={entry.item.id} item={entry.item} showWhen={false} />
        ))}
      </ul>
    </Section>
  );
}

function FirstSession() {
  const { profile } = useLearner();
  const { current } = useMySubjects();
  const subject = current[0];
  return (
    <Section id="home-continue" title="Continue studying">
      <EmptyNote
        title="Nothing to continue yet"
        action={
          <Link
            className="btn btn--primary btn--sm"
            href={subject ? routes.pastPapers(subject.board, subject.qualification.slug, subject.subject.slug) : papersHref(profile?.board ?? null, profile?.qualification ?? null)}
          >
            {subject ? `Open ${subjectLabel(subject.subject)} past papers` : "Browse past papers"}
          </Link>
        }
      >
        Papers, notes and lessons you open will appear here so you can pick up where you stopped.
      </EmptyNote>
    </Section>
  );
}

function SubjectTile({ subject }: { subject: LearnerSubject }) {
  const code = subject.subject.code;
  return (
    <li>
      <Link className="lsubj" href={learnerSubjectHref(subject.key)}>
        <span className="lsubj__top">
          <span className="lsubj__name">{subject.subject.name}</span>
          {code ? <span className="lsubj__code">{code}</span> : null}
        </span>
        <span className="lsubj__ctx">{contextLabel(subject.board, subject.qualification.slug)}</span>
        {/* The same counts as the subject's progress page (1B.9). */}
        <SubjectProgressLine subjectKey={subject.key} className="lsubj__progress" />
        <span className="lsubj__go">
          Open workspace
          <ArrowRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
        </span>
      </Link>
    </li>
  );
}

function MySubjects() {
  const { profile } = useLearner();
  const { setContextOpen } = useLearnerUi();
  const { current, others } = useMySubjects();
  const context = profile?.board && profile.qualification ? contextLabel(profile.board, profile.qualification) : null;
  return (
    <Section
      id="home-subjects"
      title="My subjects"
      action={
        <Link className="lsec__link" href={routes.learnSubjects()}>
          <Plus width={16} height={16} strokeWidth={2} aria-hidden="true" />
          Add or manage
        </Link>
      }
    >
      {current.length ? (
        <ul className="lsubjs">
          {current.map((subject) => (
            <SubjectTile key={subject.key} subject={subject} />
          ))}
        </ul>
      ) : (
        <EmptyNote
          title={context ? `No subjects for ${context} yet` : "No subjects yet"}
          action={
            context ? (
              <Link className="btn btn--primary btn--sm" href={routes.learnSubjects()}>
                Choose subjects
              </Link>
            ) : (
              <button type="button" className="btn btn--primary btn--sm" aria-haspopup="dialog" onClick={() => setContextOpen(true)}>
                Choose an exam board
              </button>
            )
          }
        >
          Add the subjects you&rsquo;re studying to get a workspace for each one.
        </EmptyNote>
      )}
      {others.length ? (
        <p className="lsubjs__others">
          Also in your list:{" "}
          {others.map((subject, index) => (
            <span key={subject.key}>
              {index ? ", " : ""}
              <Link href={learnerSubjectHref(subject.key)}>{subjectLabel(subject.subject)}</Link> (
              {contextLabel(subject.board, subject.qualification.slug)})
            </span>
          ))}
        </p>
      ) : null}
    </Section>
  );
}

/** Home doesn't repeat what "Continue studying" already shows; My Library has the full list. */
const RECENT_NOT_CONTINUING = SAMPLE_RECENT.filter((item) => !SAMPLE_CONTINUE.some((resume) => resume.id === item.id));

function RecentActivity() {
  const { sections } = useLearner();
  const [state, retry] = useSectionState(sections);
  return (
    <Section
      id="home-recent"
      title="Recently opened"
      sample
      state={state}
      onRetry={retry}
      rows={2}
      action={
        <Link className="lsec__link" href={routes.learnLibrary("history")}>
          See all
          <span className="sr-only"> recent activity</span>
        </Link>
      }
    >
      <ul className="lacts">
        {RECENT_NOT_CONTINUING.map((item) => (
          <ActivityRow key={item.id} item={item} />
        ))}
      </ul>
    </Section>
  );
}

function QuickAccess() {
  const { profile } = useLearner();
  const board = profile?.board ?? null;
  const tools = [
    { label: "Past papers", sub: "Question papers and mark schemes", href: papersHref(board, profile?.qualification ?? null), Icon: FileText },
    { label: "Revision notes", sub: "Topic notes by subject", href: board ? routes.boardNotes(board) : routes.boards(), Icon: NotebookText },
    { label: "Topical questions", sub: "Past-paper questions by topic", href: board ? routes.boardTopical(board) : routes.boards(), Icon: BookMarked },
    { label: "Multiple-choice practice", sub: "Solve papers online and get marked", href: routes.mcq(), Icon: ListChecks },
    { label: "Notes, flashcards and questions", sub: "Study a topic in your subjects", href: routes.learnSubjects(), Icon: Layers },
    { label: "Mock exams and tests", sub: "Sample papers and custom tests in your subjects", href: routes.learnSubjects(), Icon: ClipboardList },
    { label: "Courses", sub: "Solving and crash courses", href: routes.courses(board ? { board } : {}), Icon: Clapperboard },
    { label: "My progress", sub: "Strengths, weaknesses and mistakes", href: routes.learnProgress(), Icon: ChartLine },
    { label: "Study planner", sub: "A weekly plan from your exam dates", href: routes.learnPlanner(), Icon: CalendarDays },
  ];
  return (
    <Section id="home-tools" title="Study tools">
      <ul className="ltools">
        {tools.map(({ label, sub, href, Icon }) => (
          <li key={label}>
            <Link className="ltool" href={href}>
              <Icon className="ltool__icon" width={20} height={20} strokeWidth={1.8} aria-hidden="true" />
              <span className="ltool__text">
                <span className="ltool__label">{label}</span>
                <span className="ltool__sub">{sub}</span>
              </span>
              <ArrowRight className="ltool__go" width={16} height={16} strokeWidth={2} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** How many sample purchases Home lists before "N more in My Library". */
const HOME_OWNED_MAX = 3;

function LibraryShortcuts() {
  const { activity, profile } = useLearner();
  const { owner } = useMcqOwner();
  // Everything My Library lists as saved: packs and courses, MCQs, notes, topical questions and cards.
  const savedCount = useWishlist().length + useSavedQuestions(owner).length + useSavedLearning(owner).length;
  // The student's board and qualification first; purchases elsewhere are counted, never hidden.
  const owned = activity === "sample" ? boardFirst(OPEN_OWNED, profile?.board ?? null, profile?.qualification ?? null) : [];
  const more = owned.length - HOME_OWNED_MAX;
  return (
    <Section
      id="home-library"
      title="From your library"
      sample={owned.length > 0}
      action={
        <Link className="lsec__link" href={routes.learnLibrary()}>
          My Library
        </Link>
      }
    >
      {owned.length ? (
        <ul className="lowned">
          {owned.slice(0, HOME_OWNED_MAX).map((item) => (
            <li key={item.id} className="lowned__item">
              <p className="lowned__kind">
                {item.category} · <SubjectContext subjectKey={item.subjectKey} />
              </p>
              <Link className="lowned__title" href={item.openHref}>
                {item.title}
                <span className="sr-only">. {item.openLabel}</span>
              </Link>
              <p className="lowned__meta">
                <CircleCheck width={14} height={14} strokeWidth={2} aria-hidden="true" /> Bought separately (sample)
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyNote title="Nothing bought yet">
          Study packs and courses you buy appear here. Pro doesn&rsquo;t add them automatically.
        </EmptyNote>
      )}
      <p className="lowned__saved">
        {more > 0 ? (
          <>
            <Link href={routes.learnLibrary("products")}>{plural(more, "more purchase")}</Link>
            {" · "}
          </>
        ) : null}
        {savedCount ? (
          <Link href={routes.learnLibrary("saved")}>{plural(savedCount, "saved item")}</Link>
        ) : (
          "No saved items yet."
        )}
      </p>
    </Section>
  );
}

function NewStudentStart() {
  const { profile } = useLearner();
  const { setContextOpen } = useLearnerUi();
  const hasContext = Boolean(profile?.board && profile.qualification);
  return (
    <section className="lstart" aria-labelledby="home-start">
      <h2 className="lstart__title" id="home-start">
        Set up your study space
      </h2>
      <p className="lstart__lede">Four steps, and you can change any of them later. Nothing here is filled in for you.</p>
      <ol className="lstart__steps">
        <li data-done={hasContext ? "" : undefined}>
          <span className="lstart__n" aria-hidden="true">
            {hasContext ? <CircleCheck width={20} height={20} strokeWidth={2} /> : "1"}
          </span>
          <span className="lstart__body">
            <b>Exam board and qualification</b>
            <span>{hasContext && profile?.board && profile.qualification ? contextLabel(profile.board, profile.qualification) : "Not chosen yet"}</span>
          </span>
          <button type="button" className="btn btn--neutral btn--sm" aria-haspopup="dialog" onClick={() => setContextOpen(true)}>
            {hasContext ? "Change" : "Choose"}
          </button>
        </li>
        <li>
          <span className="lstart__n" aria-hidden="true">
            2
          </span>
          <span className="lstart__body">
            <b>Your subjects</b>
            <span>Each subject gets a workspace with its papers, notes and practice.</span>
          </span>
          {hasContext ? (
            <Link className="btn btn--primary btn--sm" href={routes.learnSubjects()}>
              Choose subjects
            </Link>
          ) : (
            <span className="lstart__wait">After step 1</span>
          )}
        </li>
        <li>
          <span className="lstart__n" aria-hidden="true">
            3
          </span>
          <span className="lstart__body">
            <b>Your first study session</b>
            <span>Open a past paper in the reader, with its mark scheme beside it.</span>
          </span>
          <Link className="btn btn--neutral btn--sm" href={papersHref(profile?.board ?? null, profile?.qualification ?? null)}>
            Browse past papers
          </Link>
        </li>
        <li>
          <span className="lstart__n" aria-hidden="true">
            4
          </span>
          <span className="lstart__body">
            <b>Your first study goal</b>
            <span>Add an exam date and the time you have each week; the study planner suggests what to do each day.</span>
          </span>
          <span className="lstart__wait">After step 2</span>
        </li>
      </ol>
      <p className="lstart__foot">No activity, purchases or saved items yet: they&rsquo;ll show up here as you study.</p>
    </section>
  );
}

/**
 * Learner Home (Phase 1B.1): greeting and study context, then what to do next. A new student sees
 * set-up steps instead of empty widgets; a returning student sees sample activity, labelled.
 */
export function HomeDashboard() {
  const { activity, profile, accessState } = useLearner();
  const { current, others } = useMySubjects();
  const sample = activity === "sample";
  const brandNew = !sample && current.length === 0 && others.length === 0;

  return (
    <div className="lpage lhome">
      <Greeting />
      <ProNotice />
      {brandNew ? (
        <div className="lhome__grid">
          <div className="lhome__main">
            <NewStudentStart />
          </div>
          <div className="lhome__side">
            {profile?.board ? <QuickAccess /> : null}
            <ProPanel />
          </div>
        </div>
      ) : (
        <div className="lhome__grid">
          <div className="lhome__main">
            <HomeProgress part="plan" />
            <UnfinishedMcq />
            <UnfinishedExams />
            <UnfinishedLearning />
            <ContinueWatching accessState={accessState} />
            {sample ? <ContinueStudying /> : <FirstSession />}
            <HomeProgress part="insights" />
            <MySubjects />
            {sample ? <RecentActivity /> : null}
          </div>
          <div className="lhome__side">
            <QuickAccess />
            <LibraryShortcuts />
            <ProPanel />
          </div>
        </div>
      )}
      <SampleFootnote />
    </div>
  );
}
