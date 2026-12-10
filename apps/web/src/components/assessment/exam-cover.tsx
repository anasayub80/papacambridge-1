"use client";

import { ContentBlocks } from "@/components/learning/content/blocks";
import { PageHead, SampleFootnote } from "@/components/learner/parts";
import { FORMAT_LABELS, MARKING_LABELS, type AssessmentDefinition } from "@/data/assessment/model";
import { isExpired, progressCounts, remainingMs, type ExamAttempt } from "@/lib/assessment/attempt";
import { attemptHref, resultsHref } from "@/lib/assessment/links";
import { assessmentState, provisionalText } from "@/lib/assessment/results";
import { examStore, useOwnerExamAttempts } from "@/lib/assessment/store";
import { formatClock } from "@/lib/mcq/attempt";
import { useStudyOwner } from "@/lib/owner";
import { useHydrated } from "@/lib/tab-store";
import { ModalDialog } from "@papacambridge/ui";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

/*
 * The exam cover (Phase 1B.8B): what the paper is, how long, what is allowed and how it is marked,
 * before anything starts. Opening it starts nothing: the attempt (and its timer) is created only by
 * Start exam. It never asks for candidate, centre or exam numbers.
 */

export interface ExamCoverProps {
  readonly definition: AssessmentDefinition;
  readonly subjectName: string;
  readonly subjectLabel: string;
  readonly eyebrow: string;
  /** "Syllabus code" and "0625". */
  readonly code: { readonly term: string; readonly value: string } | null;
  readonly subjectHref: string;
  readonly mocksHref: string;
}

/** "2 of 8 answered, 1 partly": partly answered questions are never counted as answered. */
function progressText(attempt: ExamAttempt): string {
  const counts = progressCounts(attempt);
  return `${counts.answered} of ${attempt.questions.length} answered${counts.partial ? `, ${counts.partial} partly` : ""}`;
}
const when = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

const ANSWER_METHODS: readonly (readonly [string, string])[] = [
  ["Multiple choice", "Choose one option. You can change it until you submit, and cross options out (right-click or long-press) to narrow them down."],
  ["Typed answers", "Type in the answer space. Short answers take a line; longer answers take a few sentences. Your words are kept exactly as typed."],
  ["Numbers and units", "Calculations have a number field with its unit beside it. Show working in the answer or in Rough work."],
  ["Symbols", "Use the symbol buttons under an answer for ², ³, ×, ÷, °, Δ and similar, so you don't need a special keyboard."],
  ["Drawing", "Where a question asks for a sketch, choose the pen under its axes and draw. The eraser and Undo fix mistakes."],
  ["Rough work", "Each question has a rough-work area for typing or sketching. It is never marked."],
  ["Flags and the navigator", "Flag a question to come back to it. The navigator shows answered, partly answered, not answered and flagged questions, and jumps to the next one left."],
];

export function ExamCover({ definition, subjectName, subjectLabel, eyebrow, code, subjectHref, mocksHref }: ExamCoverProps) {
  const hydrated = useHydrated();
  const { owner } = useStudyOwner();
  const attempts = useOwnerExamAttempts(owner);
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const [now] = useState(() => Date.now());
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [starting, setStarting] = useState(false);
  const state = hydrated ? assessmentState(attempts, definition.id, now) : null;
  const open = state?.open ?? null;
  const expired = open ? isExpired(open, now) : false;
  const mcq = definition.questions.filter((q) => q.marking === "auto").length;
  const written = definition.questions.length - mcq;

  const start = () => {
    if (starting) return;
    setStarting(true);
    const attempt = examStore.start(definition, { owner, timed: true, from: pathname });
    const href = attemptHref(attempt);
    if (href) router.push(href);
    else setStarting(false);
  };
  const restart = () => {
    if (open) examStore.discard(open.id);
    setConfirmRestart(false);
    start();
  };

  const facts: readonly (readonly [string, string])[] = [
    ...(code ? ([[code.term, code.value]] as const) : []),
    [definition.component?.term ?? "Paper", definition.component?.number ? `${definition.component.term} ${definition.component.number}` : "PapaCambridge format"],
    ["Time (sample)", `${definition.minutes} minutes`],
    ["Marks", String(definition.totalMarks)],
    ["Questions", written && mcq ? `${definition.questions.length} (${mcq} multiple choice, ${written} written)` : String(definition.questions.length)],
    ["Calculator", definition.calculator ? "Allowed" : "Not allowed"],
    ["Format", FORMAT_LABELS[definition.format]],
  ];

  return (
    <div className="lpage">
      <nav aria-label="Breadcrumb" className="lcrumbs">
        <ol>
          <li>
            <Link href="/learn/subjects">My subjects</Link>
          </li>
          <li>
            <Link href={subjectHref}>{subjectLabel}</Link>
          </li>
          <li>
            <Link href={mocksHref}>Mock exams</Link>
          </li>
          <li aria-current="page">{definition.component?.name ?? definition.title}</li>
        </ol>
      </nav>

      <div className="xcover">
        <div className="xcover__sheet">
          <PageHead title={definition.title} eyebrow={`${eyebrow} · ${subjectName}`} />
          <p className="xcover__label">
            <span className="tag tag--amber">Synthetic mock</span>
            <span className="xcover__note">Written by PapaCambridge for practice. Not an exam board paper, and not endorsed by one.</span>
          </p>

          <dl className="xcover__facts">
            {facts.map(([term, value]) => (
              <div key={term}>
                <dt>{term}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>

          <section className="xcover__block" aria-labelledby="xc-instructions">
            <h2 className="xcover__h" id="xc-instructions">
              Instructions
            </h2>
            <ul className="xcover__list">
              {definition.instructions.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            {definition.note ? <p className="xcover__note">{definition.note}</p> : null}
          </section>

          <section className="xcover__block" aria-labelledby="xc-equipment">
            <h2 className="xcover__h" id="xc-equipment">
              Equipment
            </h2>
            <ul className="xcover__list">
              {definition.equipment.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </section>

          <section className="xcover__block" aria-labelledby="xc-materials">
            <h2 className="xcover__h" id="xc-materials">
              Supporting material
            </h2>
            {definition.materials.length ? (
              definition.materials.map((material) => (
                <details key={material.id} className="xcover__guide xcover__material">
                  <summary>
                    <ChevronRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
                    {material.title}
                  </summary>
                  <div className="xcover__guide-body">
                    <p className="xcover__note">{material.note} It also opens beside the questions during the exam.</p>
                    <div className="lc">
                      <ContentBlocks blocks={material.blocks} headingLevel={3} />
                    </div>
                  </div>
                </details>
              ))
            ) : (
              <p className="xcover__note">None for this paper.</p>
            )}
          </section>

          <section className="xcover__block" aria-labelledby="xc-marking">
            <h2 className="xcover__h" id="xc-marking">
              Marking
            </h2>
            <p className="xcover__note xcover__note--body">{MARKING_LABELS[definition.marking]}. No grade is given: these are sample papers without grade boundaries.</p>
          </section>

          <section className="xcover__block">
            <details className="xcover__guide">
              <summary>
                <ChevronRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
                How to answer on screen
              </summary>
              <div className="xcover__guide-body">
                <dl>
                  {ANSWER_METHODS.map(([term, text]) => (
                    <div key={term}>
                      <dt>{term}</dt>
                      <dd>{text}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </details>
          </section>
        </div>

        <aside className="xcover__side" aria-label="Start or resume">
          <div className="xcover__panel">
            {!state ? (
              <>
                <h2>Ready when you are</h2>
                <p className="mock-row__pending" aria-hidden="true" />
              </>
            ) : open ? (
              <>
                <h2>{expired ? "Time ended on your attempt" : "You have an attempt in progress"}</h2>
                <p>
                  {expired
                    ? "Open it to submit what you wrote and see your results."
                    : `${progressText(open)} · ${formatClock(remainingMs(open.timer, now) ?? 0)} left. The timer keeps running while you're away.`}
                </p>
                <Link className="btn btn--primary btn--md" href={attemptHref(open) ?? mocksHref}>
                  {expired ? "Open and submit" : "Resume exam"}
                </Link>
                {!expired ? (
                  <button type="button" className="btn btn--neutral btn--md" onClick={() => setConfirmRestart(true)}>
                    Start again
                  </button>
                ) : null}
              </>
            ) : (
              <>
                <h2>{state.latest ? "Sit it again" : "Ready when you are"}</h2>
                <p>
                  The {definition.minutes}-minute timer starts when you select Start exam, and keeps running if you leave the page. There is no pause.
                  {state.latest ? " A resit is a new attempt: your earlier answers and marks stay." : ""}
                </p>
                <button type="button" className="btn btn--primary btn--md" onClick={start} disabled={starting}>
                  {starting ? "Starting…" : state.latest ? "Start resit" : "Start exam"}
                </button>
              </>
            )}
            <p className="xcover__fine">Saved in this tab only, not to an account. Browser timing is a practice aid, not secure exam timing.</p>

            {state?.submitted.length ? (
              <div className="xcover__history">
                <h3>Previous attempts</h3>
                <ul>
                  {state.submitted.map((attempt) => {
                    const summary = attempt === state.latest ? state.latestSummary! : null;
                    const href = resultsHref(attempt);
                    return (
                      <li key={attempt.id}>
                        <span>{when.format(attempt.submittedAt ?? attempt.updatedAt)}</span>
                        <span>{summary ? (summary.complete ? `${summary.awarded}/${summary.max}` : provisionalText(summary).replace(/\.$/, "")) : "Submitted"}</span>
                        {href ? (
                          <Link href={href} aria-label={`Results of the attempt on ${when.format(attempt.submittedAt ?? attempt.updatedAt)}`}>
                            Results
                          </Link>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}
          </div>
        </aside>
      </div>

      <SampleFootnote>
        Prototype: a synthetic mock with a sample length, time and conditions. Real exam rules, access arrangements and timing policies are not decided. Nothing here is sent anywhere.
      </SampleFootnote>

      <ModalDialog open={confirmRestart} onOpenChange={setConfirmRestart} title="Start again?" description="Your unfinished attempt and its answers will be discarded, and a new timer starts.">
        <div className="mq-dlg">
          <div className="mq-dlg__acts">
            <button type="button" className="btn btn--md btn--neutral" onClick={() => setConfirmRestart(false)}>
              Keep my attempt
            </button>
            <button type="button" className="btn btn--md btn--primary" onClick={restart}>
              Discard and start again
            </button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
