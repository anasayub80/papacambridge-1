"use client";

import type { ProgressCounts } from "@/lib/assessment/attempt";
import { ModalDialog } from "@papacambridge/ui";
import Link from "next/link";

/*
 * The assessment dialogs (Phase 1B.8): the final submission review, the time-up notice, leaving a
 * timed exam, and keyboard shortcuts. The submission review says exactly how many questions are
 * answered, partly answered, not answered and flagged before anything is final.
 */

const list = (numbers: readonly number[]) => (numbers.length > 12 ? `${numbers.slice(0, 12).join(", ")} and ${numbers.length - 12} more` : numbers.join(", "));
const questions = (n: number) => `${n} question${n === 1 ? "" : "s"}`;

export interface SubmitReview {
  readonly counts: ProgressCounts;
  readonly unanswered: readonly number[];
  readonly partial: readonly number[];
  readonly flagged: readonly number[];
  /** "12:30 left" or "18:04 so far". */
  readonly timeText: string;
  readonly timed: boolean;
}

export function SubmitReviewDialog({
  open,
  onOpenChange,
  review,
  busy,
  onSubmit,
  onGoTo,
  noun = "exam",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** "exam" for a mock, "test" for a custom test or retry. */
  noun?: "exam" | "test";
  review: SubmitReview;
  busy: boolean;
  onSubmit: () => void;
  onGoTo: (questionNumber: number) => void;
}) {
  const { counts } = review;
  const incomplete = counts.unanswered + counts.partial;
  return (
    <ModalDialog
      open={open}
      onOpenChange={(next) => !busy && onOpenChange(next)}
      title={`Submit your ${noun}?`}
      description="Check what is left before you submit. Your answers are final once submitted; marking comes next."
    >
      <div className="mq-dlg mq-dlg--sticky xdlg">
        <dl className="mqsum xsum">
          <div>
            <dt>Questions</dt>
            <dd>{counts.total}</dd>
          </div>
          <div>
            <dt>Fully answered</dt>
            <dd>{counts.answered}</dd>
          </div>
          <div>
            <dt>Partly answered</dt>
            <dd>{counts.partial}</dd>
          </div>
          <div>
            <dt>Not answered</dt>
            <dd>{counts.unanswered}</dd>
          </div>
          <div>
            <dt>Flagged</dt>
            <dd>{counts.flagged}</dd>
          </div>
          <div>
            <dt>{review.timed ? "Time left" : "Time so far"}</dt>
            <dd className="pc-tabular">{review.timeText}</dd>
          </div>
        </dl>
        {incomplete ? (
          <p className="xsum__warn" role="note">
            <b>
              {counts.unanswered ? `${questions(counts.unanswered)} not answered` : ""}
              {counts.unanswered && counts.partial ? " and " : ""}
              {counts.partial ? `${questions(counts.partial)} only partly answered` : ""}.
            </b>{" "}
            Anything left blank scores no marks.
          </p>
        ) : (
          <p className="mqsum__note">Every question has an answer.</p>
        )}
        {review.unanswered.length ? <p className="mqsum__note">Not answered: {review.unanswered.length === 1 ? "question" : "questions"} {list(review.unanswered)}.</p> : null}
        {review.partial.length ? <p className="mqsum__note">Partly answered: {review.partial.length === 1 ? "question" : "questions"} {list(review.partial)}.</p> : null}
        {review.flagged.length ? <p className="mqsum__note">Flagged: {review.flagged.length === 1 ? "question" : "questions"} {list(review.flagged)}.</p> : null}
        <div className="xdlg__review" role="group" aria-label="Go back to questions">
          {review.unanswered.length ? (
            <button type="button" className="mq-textbtn" onClick={() => onGoTo(review.unanswered[0]!)}>
              Review not answered
            </button>
          ) : null}
          {review.partial.length ? (
            <button type="button" className="mq-textbtn" onClick={() => onGoTo(review.partial[0]!)}>
              Review partly answered
            </button>
          ) : null}
          {review.flagged.length ? (
            <button type="button" className="mq-textbtn" onClick={() => onGoTo(review.flagged[0]!)}>
              Review flagged
            </button>
          ) : null}
        </div>
        <p className="mqsum__note">You can&rsquo;t change your answers after submitting. Multiple-choice questions are marked by the key; you mark your written answers against the mark scheme.</p>
        <div className="mq-dlg__acts">
          <button type="button" className="btn btn--md btn--neutral" onClick={() => onOpenChange(false)} disabled={busy}>
            Back to questions
          </button>
          <button type="button" className="btn btn--md btn--primary" onClick={onSubmit} disabled={busy} aria-disabled={busy}>
            {busy ? "Submitting…" : `Submit ${noun}`}
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}

/** The time limit was reached: the answers were locked and submitted as they stood. */
/** Shown once when the clock ends an exam; closing it leaves the student in the review behind it. */
export function TimeUpDialog({ open, onClose, resultsHref, answeredText }: { open: boolean; onClose: () => void; resultsHref: string; answeredText: string }) {
  return (
    <ModalDialog open={open} onOpenChange={(next) => (next ? undefined : onClose())} title="Time is up" description="Your answers were locked and submitted exactly as they stood when time ran out.">
      <div className="mq-dlg">
        <p className="mqsum__note">{answeredText}</p>
        <div className="mq-dlg__acts">
          <button type="button" className="btn btn--md btn--neutral" onClick={onClose}>
            Review answers
          </button>
          <Link href={resultsHref} className="btn btn--md btn--primary">
            See your results
          </Link>
        </div>
      </div>
    </ModalDialog>
  );
}

/** Leaving a timed exam: the clock keeps going, which the student should know before going. */
export function LeaveDialog({
  open,
  onOpenChange,
  leaveHref,
  leaveLabel,
  timeText,
  noun = "exam",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  leaveHref: string;
  leaveLabel: string;
  timeText: string;
  noun?: "exam" | "test";
}) {
  return (
    <ModalDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Save and leave the ${noun}?`}
      description={`Your answers stay saved in this tab and you can resume from ${noun === "exam" ? "the mock's page" : "your tests"}.`}
    >
      <div className="mq-dlg">
        <p className="mqsum__note">
          <b>The timer keeps running while you&rsquo;re away</b> ({timeText}), as it would in an exam room. If time runs out, your answers are submitted as they stand.
        </p>
        <div className="mq-dlg__acts">
          <button type="button" className="btn btn--md btn--neutral" onClick={() => onOpenChange(false)}>
            Stay in the {noun}
          </button>
          <Link href={leaveHref} className="btn btn--md btn--primary">
            {leaveLabel}
          </Link>
        </div>
      </div>
    </ModalDialog>
  );
}

const SHORTCUTS: readonly (readonly [keys: string, what: string])[] = [
  ["N / P", "Next or previous question"],
  ["U", "Next question not answered"],
  ["F", "Flag or unflag the current question"],
  ["V", "Switch between the whole paper and one question at a time"],
  ["?", "Show these shortcuts"],
  ["Esc", "Close a panel or dialog"],
];

export function ExamShortcutsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <ModalDialog open={open} onOpenChange={onOpenChange} title="Keyboard shortcuts" description="They only work when you're not typing in an answer, so they never change what you type.">
      <div className="mq-dlg">
        <dl className="mqkeys">
          {SHORTCUTS.map(([keys, what]) => (
            <div key={keys}>
              <dt>
                <kbd className="kbd">{keys}</kbd>
              </dt>
              <dd>{what}</dd>
            </div>
          ))}
        </dl>
      </div>
    </ModalDialog>
  );
}
