"use client";

import { ModalDialog } from "@papacambridge/ui";
import Link from "next/link";

export interface SubmitSummary {
  readonly total: number;
  readonly answered: number;
  readonly unanswered: readonly number[];
  readonly flagged: readonly number[];
  readonly practice: boolean;
}

const list = (numbers: readonly number[]) => (numbers.length > 12 ? `${numbers.slice(0, 12).join(", ")} and ${numbers.length - 12} more` : numbers.join(", "));

/** Summary and confirmation before submitting. Submitting twice is impossible: the button waits. */
export function SubmitDialog({
  open,
  onOpenChange,
  summary,
  state,
  onSubmit,
  onGoTo,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  summary: SubmitSummary;
  state: "idle" | "marking" | "error";
  onSubmit: () => void;
  onGoTo: (questionNumber: number) => void;
}) {
  return (
    <ModalDialog
      open={open}
      onOpenChange={(next) => state !== "marking" && onOpenChange(next)}
      title="Submit your answers?"
      description={summary.practice ? "Your marks, every answer and the explanations come next." : "Your marks, the answers and the explanations appear after you submit."}
    >
      <div className="mq-dlg mq-dlg--sticky">
        <dl className="mqsum">
          <div>
            <dt>Answered</dt>
            <dd>
              {summary.answered} of {summary.total}
            </dd>
          </div>
          <div>
            <dt>Not answered</dt>
            <dd>{summary.unanswered.length}</dd>
          </div>
          <div>
            <dt>Flagged</dt>
            <dd>{summary.flagged.length}</dd>
          </div>
        </dl>
        {summary.unanswered.length ? (
          <p className="mqsum__note">
            Not answered: {summary.unanswered.length === 1 ? "question" : "questions"} {list(summary.unanswered)}.{" "}
            <button type="button" className="mq-textbtn" onClick={() => onGoTo(summary.unanswered[0]!)}>
              Go to question {summary.unanswered[0]}
            </button>
          </p>
        ) : null}
        {summary.flagged.length ? <p className="mqsum__note">Flagged for review: {summary.flagged.length === 1 ? "question" : "questions"} {list(summary.flagged)}.</p> : null}
        <p className="mqsum__note">You can&rsquo;t change your answers after submitting. No marks are taken away for wrong answers.</p>
        {state === "error" ? (
          <p className="mqsum__error" role="alert">
            Your answers couldn&rsquo;t be marked. They&rsquo;re still saved in this tab: try again.
          </p>
        ) : null}
        <div className="mq-dlg__acts">
          <button type="button" className="btn btn--md btn--neutral" onClick={() => onOpenChange(false)} disabled={state === "marking"}>
            Back to questions
          </button>
          <button type="button" className="btn btn--md btn--primary" onClick={onSubmit} disabled={state === "marking"} aria-disabled={state === "marking"}>
            {state === "marking" ? "Marking…" : state === "error" ? "Try again" : "Submit"}
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}

/** The exam timer reached zero: the answers were submitted as they stood. */
export function TimeUpDialog({
  open,
  state,
  resultsHref,
  onRetry,
}: {
  open: boolean;
  state: "marking" | "done" | "error";
  resultsHref: string;
  onRetry: () => void;
}) {
  return (
    <ModalDialog open={open} onOpenChange={() => {}} title="Time's up" description="Your answers have been locked and submitted as they stood.">
      <div className="mq-dlg">
        {state === "marking" ? <p role="status">Marking your answers…</p> : null}
        {state === "error" ? (
          <p className="mqsum__error" role="alert">
            Your answers are locked but couldn&rsquo;t be marked yet. They&rsquo;re saved in this tab.
          </p>
        ) : null}
        <div className="mq-dlg__acts">
          {state === "error" ? (
            <button type="button" className="btn btn--md btn--primary" onClick={onRetry}>
              Try marking again
            </button>
          ) : (
            <Link href={resultsHref} className="btn btn--md btn--primary" aria-disabled={state !== "done"} tabIndex={state === "done" ? undefined : -1}>
              See your results
            </Link>
          )}
        </div>
      </div>
    </ModalDialog>
  );
}

const SHORTCUTS: readonly (readonly [keys: string, what: string, when?: string])[] = [
  ["A–F or 1–6", "Choose an option for the current question"],
  ["Enter", "Check your answer", "Practice"],
  ["N / P", "Next or previous question"],
  ["U", "Next unanswered question"],
  ["M", "Flag or unflag the current question"],
  ["S", "Save or unsave the current question"],
  ["V", "Switch between continuous and focus view"],
  ["?", "Show these shortcuts"],
  ["Esc", "Close a panel or dialog"],
];

export function ShortcutsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <ModalDialog open={open} onOpenChange={onOpenChange} title="Keyboard shortcuts" description="They work when you're not typing in a field.">
      <div className="mq-dlg">
        <dl className="mqkeys">
          {SHORTCUTS.map(([keys, what, when]) => (
            <div key={keys}>
              <dt>
                <kbd className="kbd">{keys}</kbd>
              </dt>
              <dd>
                {what}
                {when ? <span className="mqkeys__when"> · {when}</span> : null}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </ModalDialog>
  );
}
