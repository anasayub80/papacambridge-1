"use client";

import type { BoardSlug } from "@/data/boards";
import type { McqPaperMeta } from "@/data/mcq/model";
import { answeredCount, modeLabel, sourceLabel, type AttemptSource, type McqAttempt, type McqMode } from "@/lib/mcq/attempt";
import { mcqAttemptStore, startAttempt, useMcqOwner, useOwnerAttempts } from "@/lib/mcq/attempt-store";
import { scoreText } from "@/lib/mcq/progress";
import { routes } from "@/lib/routes";
import { useHydrated } from "@/lib/tab-store";
import { ModalDialog, Skeleton, useRadioGroup } from "@papacambridge/ui";
import { BookOpen, Clock, FileText, Timer } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState, type ReactNode } from "react";
import { resultsHref, solveHref } from "./hub-sections";
import { usePaperProgress } from "./paper-row";

const MODES: readonly McqMode[] = ["practice", "exam"];

/** Practice or exam: a named radiogroup of two cards, with what each mode does in words. */
export function ModeChoice({ value, onChange, minutes }: { value: McqMode; onChange: (mode: McqMode) => void; minutes: number }) {
  const radio = useRadioGroup({ values: MODES, value, onChange });
  const id = useId();
  const copy: Record<McqMode, { icon: typeof BookOpen; title: string; body: string }> = {
    practice: {
      icon: BookOpen,
      title: "Practice",
      body: "Check each answer as you go and read why it's right. The timer counts up and can be paused.",
    },
    exam: {
      icon: Timer,
      title: "Exam",
      body: `A ${minutes}-minute countdown. Marks, answers and explanations appear only after you submit.`,
    },
  };
  return (
    <div className="mq-modes" role="radiogroup" aria-label="Mode">
      {MODES.map((mode) => {
        const Icon = copy[mode].icon;
        return (
          <button
            key={mode}
            type="button"
            className="mq-mode"
            {...radio(mode)}
            aria-labelledby={`${id}-${mode}`}
            aria-describedby={`${id}-${mode}-d`}
            onClick={() => onChange(mode)}
          >
            <span className="mq-mode__head">
              <Icon width={20} height={20} strokeWidth={2} aria-hidden="true" />
              <span className="mq-mode__title" id={`${id}-${mode}`}>
                {copy[mode].title}
              </span>
              <span className="mq-mode__dot" aria-hidden="true" />
            </span>
            <span className="mq-mode__body" id={`${id}-${mode}-d`}>
              {copy[mode].body}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function when(timestamp: number): string {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(timestamp);
}

/** One attempt in a list: what it was, when, how far, and where to go. */
export function AttemptLine({ attempt, from }: { attempt: McqAttempt; from?: string | null }) {
  const done = attempt.status === "submitted" && attempt.result;
  return (
    <li className="mq-att">
      <div className="mq-att__main">
        <p className="mq-att__title">
          {modeLabel(attempt.mode)} · {sourceLabel(attempt.source)}
        </p>
        <p className="mq-att__meta">
          {done ? `Submitted ${when(attempt.submittedAt ?? attempt.updatedAt)}` : `Started ${when(attempt.createdAt)}`} ·{" "}
          {done ? `${scoreText(attempt.result!)} marks` : `${answeredCount(attempt)} of ${attempt.questionIds.length} answered`}
          {attempt.submitReason === "time" ? " · time ran out" : ""}
        </p>
      </div>
      <Link href={done ? resultsHref(attempt) : solveHref(attempt, from)} className="btn btn--sm btn--neutral">
        {done ? "Results" : "Resume"}
      </Link>
    </li>
  );
}

export function Facts({ items }: { items: readonly [label: string, value: ReactNode][] }) {
  return (
    <dl className="facts mq-facts">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Start page body for one prepared paper. */
export function PaperStart({ meta, from }: { meta: McqPaperMeta; from: string | null }) {
  const router = useRouter();
  const hydrated = useHydrated();
  const { owner } = useMcqOwner();
  const attempts = useOwnerAttempts(owner);
  const progress = usePaperProgress(meta.id);
  const [mode, setMode] = useState<McqMode>("practice");
  const [confirm, setConfirm] = useState(false);
  const history = useMemo(() => attempts.filter((a) => a.paperId === meta.id), [attempts, meta.id]);
  const board = meta.board as BoardSlug;

  const start = () => {
    const attempt = startAttempt({
      owner,
      subjectKey: meta.subjectKey,
      title: meta.identifier,
      source: { kind: "paper", paperId: meta.id },
      paperId: meta.id,
      contentVersion: meta.contentVersion,
      questionIds: Array.from({ length: meta.questionCount }, (_, i) => `${meta.id}#${i + 1}`),
      mode,
      minutes: meta.minutes,
    });
    router.push(routes.mcqSolve(board, meta.qualification, meta.subject, attempt.id, { from }));
  };

  return (
    <div className="mq-start">
      <Facts
        items={[
          ["Questions", meta.questionCount],
          ["Marks", meta.totalMarks],
          ["Exam time", `${meta.minutes} minutes`],
          ["Calculator", meta.calculator ? "Allowed" : "Not allowed"],
        ]}
      />
      <ul className="mq-conds" aria-label="Conditions">
        {meta.conditions.map((condition) => (
          <li key={condition}>{condition}</li>
        ))}
      </ul>

      {!hydrated ? (
        <Skeleton className="mq-start__skel" />
      ) : progress?.resume ? (
        <div className="mq-resume">
          <p className="mq-resume__title">You have an unfinished attempt</p>
          <p className="mq-resume__meta">
            {modeLabel(progress.resume.mode)} · {answeredCount(progress.resume)} of {progress.resume.questionIds.length} answered · started{" "}
            {when(progress.resume.createdAt)}
          </p>
          <div className="ph__ctas">
            <Link href={solveHref(progress.resume, from)} className="btn btn--md btn--primary">
              Resume
            </Link>
            <button type="button" className="btn btn--md btn--neutral" onClick={() => setConfirm(true)}>
              Start a new attempt
            </button>
          </div>
        </div>
      ) : null}

      <section className="mq-start__mode" aria-labelledby="mq-mode-heading">
        <h2 id="mq-mode-heading" className="pg-h2">
          {progress?.resume ? "Or start again" : "How do you want to solve it?"}
        </h2>
        <ModeChoice value={mode} onChange={setMode} minutes={meta.minutes} />
        <div className="ph__ctas">
          <button
            type="button"
            className={`btn btn--md ${progress?.resume ? "btn--outline" : "btn--primary"}`}
            onClick={() => (progress?.resume ? setConfirm(true) : start())}
            disabled={!hydrated}
          >
            Start {mode === "exam" ? "exam" : "practice"}
          </button>
          {meta.docs.qp?.available ? (
            <Link href={meta.docs.qp.href} className="btn btn--md btn--neutral">
              <FileText width={18} height={18} strokeWidth={2} aria-hidden="true" />
              Read the {meta.docs.qp.label.toLowerCase()}
            </Link>
          ) : null}
        </div>
        <p className="mq-start__hint">
          <Clock width={16} height={16} strokeWidth={2} aria-hidden="true" />
          {mode === "exam"
            ? "The countdown keeps running if you leave or refresh; at zero your answers are submitted as they stand."
            : "Your answers are kept in this tab, so you can leave and resume."}
        </p>
      </section>

      {hydrated && history.length ? (
        <section className="pg__block" aria-labelledby="mq-history-heading">
          <h2 id="mq-history-heading" className="pg-h2">
            Your attempts at this paper
          </h2>
          <ul className="mq-atts">
            {history.map((attempt) => (
              <AttemptLine key={attempt.id} attempt={attempt} from={from} />
            ))}
          </ul>
        </section>
      ) : null}

      <ModalDialog open={confirm} onOpenChange={setConfirm} title="Start a new attempt?" description="Your unfinished attempt stays in your history.">
        <div className="mq-dlg">
          <p>
            You&rsquo;ll start a new {modeLabel(mode).toLowerCase()} attempt at {meta.identifier}. The unfinished one isn&rsquo;t
            deleted: you can resume it from your history.
          </p>
          <div className="mq-dlg__acts">
            <button type="button" className="btn btn--md btn--neutral" onClick={() => setConfirm(false)}>
              Cancel
            </button>
            <button type="button" className="btn btn--md btn--primary" onClick={start}>
              Start {mode === "exam" ? "exam" : "practice"}
            </button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}

/* ---------- Question sets: topic, mistakes, saved ---------- */

export interface SetStartProps {
  readonly subjectKey: string;
  readonly board: BoardSlug;
  readonly qualification: string;
  readonly subject: string;
  /** "Physics 0625". */
  readonly subjectLabel: string;
  readonly title: string;
  readonly source: AttemptSource;
  /** null while the questions are being found. */
  readonly questionIds: readonly string[] | null;
  readonly error?: boolean;
  readonly onRetry?: () => void;
  /** Exam minutes per question, from the subject's papers. */
  readonly minutesPerQuestion: number;
  readonly empty: ReactNode;
  readonly from: string | null;
}

/** Start panel for a set of questions (any length up to 40), in either mode. */
export function SetStart(props: SetStartProps) {
  const router = useRouter();
  const { owner } = useMcqOwner();
  const [mode, setMode] = useState<McqMode>("practice");
  const ids = props.questionIds;
  const minutes = ids ? Math.max(1, Math.ceil(ids.length * props.minutesPerQuestion)) : 0;

  if (props.error) {
    return (
      <div className="state mq-state" role="alert">
        <p className="state__title">The questions couldn&rsquo;t be loaded</p>
        <p>Check your connection and try again.</p>
        <div className="ph__ctas">
          <button type="button" className="btn btn--md btn--outline" onClick={props.onRetry}>
            Try again
          </button>
        </div>
      </div>
    );
  }
  if (!ids) return <Skeleton className="mq-start__skel" />;
  if (!ids.length) return <>{props.empty}</>;

  const start = () => {
    const attempt = startAttempt({
      owner,
      subjectKey: props.subjectKey,
      title: props.title,
      source: props.source,
      paperId: null,
      contentVersion: "sample-1",
      questionIds: ids,
      mode,
      minutes,
    });
    router.push(routes.mcqSolve(props.board, props.qualification, props.subject, attempt.id, { from: props.from }));
  };

  return (
    <div className="mq-start">
      <Facts
        items={[
          ["Questions", ids.length],
          ["Marks", ids.length],
          ["Exam time", `${minutes} minutes`],
          ["Subject", props.subjectLabel],
        ]}
      />
      <section className="mq-start__mode" aria-labelledby="mq-mode-heading">
        <h2 id="mq-mode-heading" className="pg-h2">
          How do you want to solve it?
        </h2>
        <ModeChoice value={mode} onChange={setMode} minutes={minutes} />
        <div className="ph__ctas">
          <button type="button" className="btn btn--md btn--primary" onClick={start}>
            Start {mode === "exam" ? "exam" : "practice"}
          </button>
        </div>
      </section>
    </div>
  );
}

/** Discards an unfinished attempt (used from history). */
export function discardAttempt(id: string) {
  mcqAttemptStore.discard(id);
}
