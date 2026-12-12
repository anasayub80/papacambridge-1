"use client";

import {
  ACTIVITY_LABELS,
  contextLabel,
  relativeDay,
  resolveSubject,
  subjectLabel,
  type ActivityItem,
  type ActivityKind,
} from "@/data/learner";
import { STUDENT_PLAN, STUDENT_PLANS, planHref } from "@/data/pricing";
import { describeAccess, plural } from "@/data/pro-sessions";
import { formatDay } from "@/lib/calendar-date";
import type { SectionFixture } from "@/lib/learner-state";
import { routes } from "@/lib/routes";
import { AlertCircle, ArrowRight, BookMarked, CalendarClock, CirclePlay, ClipboardList, FileText, FlaskConical, Layers, ListChecks, NotebookText, Package, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { useLearner } from "./learner-context";

export const ACTIVITY_ICONS: Readonly<Record<ActivityKind, LucideIcon>> = {
  paper: FileText,
  note: NotebookText,
  mcq: ListChecks,
  lesson: CirclePlay,
  topical: BookMarked,
  pack: Package,
  flashcards: Layers,
  exam: ClipboardList,
};

/* ---------- Page header ---------- */

/** `inline` keeps a single icon action beside the title on phones instead of wrapping it below. */
export function PageHead({
  title,
  lede,
  eyebrow,
  actions,
  inline = false,
  children,
}: {
  title: ReactNode;
  lede?: ReactNode;
  eyebrow?: ReactNode;
  actions?: ReactNode;
  inline?: boolean;
  children?: ReactNode;
}) {
  return (
    <header className={inline ? "lhead lhead--inline" : "lhead"}>
      <div className="lhead__main">
        {eyebrow ? <p className="lhead__eyebrow">{eyebrow}</p> : null}
        <h1 className="lhead__title" tabIndex={-1}>
          {title}
        </h1>
        {lede ? <p className="lhead__lede">{lede}</p> : null}
        {children}
      </div>
      {actions ? <div className="lhead__actions">{actions}</div> : null}
    </header>
  );
}

/* ---------- Sections with their own loading and error states ---------- */

/**
 * A section's state from the reviewer fixture: "loading" and "error" simulate a slow or failed
 * source for this section only (the rest of the page and the shell stay usable). Retry shows a
 * short loading state, then the content.
 */
export function useSectionState(fixture: SectionFixture): [SectionFixture, () => void] {
  const [retried, setRetried] = useState<"loading" | "done" | null>(null);
  useEffect(() => {
    if (retried !== "loading") return;
    const timer = window.setTimeout(() => setRetried("done"), 700);
    return () => window.clearTimeout(timer);
  }, [retried]);
  const state: SectionFixture = retried === "done" ? "ready" : retried === "loading" ? "loading" : fixture;
  return [state, () => setRetried("loading")];
}

export function Section({
  id,
  title,
  action,
  sample,
  state = "ready",
  onRetry,
  rows = 3,
  errorText,
  children,
}: {
  id: string;
  title: string;
  action?: ReactNode;
  /** Shows the "Sample" tag: the section's content is synthetic. */
  sample?: boolean;
  state?: SectionFixture;
  onRetry?: () => void;
  rows?: number;
  /** What a failure says (default: the simulated dashboard failure). */
  errorText?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="lsec" aria-labelledby={id} aria-busy={state === "loading" || undefined}>
      <div className="lsec__head">
        <h2 className="lsec__title" id={id}>
          {title}
        </h2>
        {sample ? <span className="tag tag--amber">Sample</span> : null}
        {action ? <div className="lsec__action">{action}</div> : null}
      </div>
      {state === "loading" ? (
        <div className="lsec__skel">
          <p className="sr-only" role="status">
            Loading {title.toLowerCase()}
          </p>
          {Array.from({ length: rows }, (_, i) => (
            <div key={i} className="lskel lskel--row" />
          ))}
        </div>
      ) : state === "error" ? (
        <div className="lsec__error" role="alert">
          <AlertCircle width={20} height={20} strokeWidth={1.9} aria-hidden="true" />
          <p>
            {errorText ?? (
              <>
                <b>{title} didn&rsquo;t load.</b> The rest of your dashboard still works. This failure is simulated.
              </>
            )}
          </p>
          <button type="button" className="btn btn--neutral btn--sm" onClick={onRetry}>
            Try again
          </button>
        </div>
      ) : (
        children
      )}
    </section>
  );
}

/* ---------- Small pieces ---------- */

/** A thin progress bar. The number it stands for is always in the text beside it. */
export function Meter({ value, label }: { value: number; label: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <span className="lmeter" role="img" aria-label={label}>
      <i style={{ width: `${pct}%` }} />
    </span>
  );
}

export function PlannedTag({ phase }: { phase: string }) {
  return <span className="tag ltag-planned">Planned · {phase}</span>;
}

export function EmptyNote({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="lempty">
      <p className="lempty__title">{title}</p>
      {children ? <p className="lempty__text">{children}</p> : null}
      {action ? <div className="lempty__action">{action}</div> : null}
    </div>
  );
}

/** "Mathematics 0580 · CAIE · IGCSE" for an activity or a purchase. */
export function SubjectContext({ subjectKey }: { subjectKey: string }) {
  const subject = resolveSubject(subjectKey);
  if (!subject) return null;
  return (
    <>
      {subjectLabel(subject.subject)} · {contextLabel(subject.board, subject.qualification.slug)}
    </>
  );
}

/** One activity row (recent list and the smaller "continue" rows). */
export function ActivityRow({ item, showWhen = true, showProgress = false }: { item: ActivityItem; showWhen?: boolean; showProgress?: boolean }) {
  const Icon = ACTIVITY_ICONS[item.kind];
  const href = item.href ?? item.planned?.fallbackHref ?? routes.learn();
  return (
    <li className="lact">
      <Icon className="lact__icon" width={20} height={20} strokeWidth={1.8} aria-hidden="true" />
      <div className="lact__body">
        <p className="lact__kind">
          {ACTIVITY_LABELS[item.kind]} · <SubjectContext subjectKey={item.subjectKey} />
        </p>
        <Link className="lact__title" href={href}>
          {item.title}
          {item.planned ? <span className="sr-only"> (opens the paper; MCQ practice is planned)</span> : null}
        </Link>
        <p className="lact__detail">
          {item.planned ? <PlannedTag phase={item.planned.phase} /> : null}
          <span>{item.detail}</span>
          {showProgress && item.progress !== null ? <Meter value={item.progress} label={`${Math.round(item.progress * 100)}% (sample)`} /> : null}
        </p>
      </div>
      {showWhen ? <span className="lact__when">{relativeDay(item.when)}</span> : <ArrowRight className="lact__go" width={18} height={18} strokeWidth={2} aria-hidden="true" />}
    </li>
  );
}

/* ---------- Pro ---------- */

/** Expiring and expired passes get one line at the top of Home; free and active get none. */
export function ProNotice() {
  const { access, accessState } = useLearner();
  if (!access || (accessState !== "expiring" && accessState !== "expired")) return null;
  const info = describeAccess(access);
  if (!info.pkg || !info.lastDay || info.state === "free" || info.state === "active") return null;
  const expired = info.state === "expired";
  return (
    <p className="lnotice" data-state={info.state}>
      <CalendarClock width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
      <span>
        {expired ? (
          <>
            <b>Your {STUDENT_PLAN} ({info.pkg.name}) ended on {formatDay(info.lastDay)}.</b> You&rsquo;re on Free again and nothing was
            charged. Your subjects, study history, free resources and purchases are all still here.
          </>
        ) : (
          <>
            <b>
              Your {STUDENT_PLAN} ({info.pkg.name}) ends on {formatDay(info.lastDay)}
            </b>{" "}
            ({info.daysLeft === 1 ? "today is the last day" : `${plural(info.daysLeft, "day")} left, that day included`}). It
            won&rsquo;t renew automatically.
          </>
        )}
      </span>
      <Link className="lnotice__go" href={planHref()}>
        See {STUDENT_PLANS}
      </Link>
    </p>
  );
}

export function SampleFootnote({ children }: { children?: ReactNode }) {
  return (
    <p className="lfoot">
      <FlaskConical width={16} height={16} strokeWidth={1.9} aria-hidden="true" />
      <span>
        {children ??
          (process.env.PC_FIXTURES === "1"
            ? "Prototype: a demo account with sample data. Activity, progress, purchases and plans are samples from a fixed date (8 Dec 2026); nothing you do here is recorded."
            : "Accounts aren’t connected yet, so your activity is kept in this browser only, and some of it only until the tab closes.")}
      </span>
    </p>
  );
}
