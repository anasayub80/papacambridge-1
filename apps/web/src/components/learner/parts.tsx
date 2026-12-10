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
import { daysLeftText, describeAccess, plural } from "@/data/pro-sessions";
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

export function PageHead({ title, lede, eyebrow, actions, children }: { title: ReactNode; lede?: ReactNode; eyebrow?: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  return (
    <header className="lhead">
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
            <b>Your {info.pkg.name} pass ended on {formatDay(info.lastDay)}.</b> You&rsquo;re on Free again and nothing was
            charged. Your subjects, study history, free resources and purchases are all still here.
          </>
        ) : (
          <>
            <b>
              Your {info.pkg.name} pass ends on {formatDay(info.lastDay)}
            </b>{" "}
            ({info.daysLeft === 1 ? "today is the last day" : `${plural(info.daysLeft, "day")} left, that day included`}). It
            won&rsquo;t renew automatically.
          </>
        )}
      </span>
      <Link className="lnotice__go" href={routes.learnPro()}>
        {expired ? "Choose your exam session" : "See other sessions"}
      </Link>
    </p>
  );
}

/** The dashboard's Pro panel: quiet for free students, the pass, its last day and what's left for a pass. */
export function ProPanel() {
  const { access, accessState } = useLearner();
  const info = describeAccess(access);
  if (!access || accessState === "free" || !info.pkg || !info.lastDay) {
    return (
      <Section id="home-pro" title="PapaCambridge Pro">
        <div className="lpro">
          <p className="lpro__state">Free account</p>
          <p className="lpro__text">
            Past papers, the reader and topical past papers are free, and the MCQ solver will be too. Pro is a one-time
            pass for your exam session: solving videos, notes and crash courses, AI study tools and topical questions,
            until the session&rsquo;s last day. It never renews automatically.
          </p>
          <Link className="lpro__link" href={routes.learnPro()}>
            See what Pro includes
            <ArrowRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
          </Link>
        </div>
      </Section>
    );
  }
  const expired = info.state === "expired";
  return (
    <Section id="home-pro" title="PapaCambridge Pro" sample>
      <div className="lpro" data-state={info.state}>
        <p className="lpro__state">{expired ? "Pro ended · back on Free" : info.state === "expiring" ? "Pro · ending soon" : "Pro · active"}</p>
        <p className="lpro__big">{expired ? `Ended ${formatDay(info.lastDay)}` : `Until ${formatDay(info.lastDay)}`}</p>
        {expired ? null : <Meter value={info.elapsed} label={`${daysLeftText(info.daysLeft)} of ${plural(info.total, "day")}`} />}
        <dl className="lpro__facts">
          <div>
            <dt>Pass</dt>
            <dd>{info.pkg.name}</dd>
          </div>
          <div>
            <dt>{expired ? "Since it ended" : "Access left"}</dt>
            <dd>{expired ? plural(info.daysSinceEnd, "day") : info.daysLeft === 1 ? "Last day" : plural(info.daysLeft, "day")}</dd>
          </div>
          <div>
            <dt>Renewal</dt>
            <dd>Never automatic</dd>
          </div>
        </dl>
        <Link className={`btn btn--sm ${expired ? "btn--primary" : "btn--neutral"}`} href={routes.learnPro()}>
          {expired ? "Choose your exam session" : "Manage Pro access"}
        </Link>
      </div>
    </Section>
  );
}

export function SampleFootnote({ children }: { children?: ReactNode }) {
  return (
    <p className="lfoot">
      <FlaskConical width={16} height={16} strokeWidth={1.9} aria-hidden="true" />
      <span>
        {children ??
          "Prototype: a demo account with sample data. Activity, progress, purchases and Pro sessions are samples from a fixed date (8 Dec 2026); nothing you do here is recorded."}
      </span>
    </p>
  );
}
