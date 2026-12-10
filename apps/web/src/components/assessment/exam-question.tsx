"use client";

import { ContentBlocks } from "@/components/learning/content/blocks";
import { AnswerField } from "@/components/learning/questions/answer-field";
import { MarkPanel } from "@/components/learning/questions/mark-panel";
import { DrawTools } from "@/components/learning/questions/practice-question";
import { Options, RoughWork } from "@/components/mcq/solver/question-card";
import { QuestionSheet } from "@/components/mcq/solver/question-sheet";
import type { ToolSettings } from "@/components/workspace/annotations/annotation-layer";
import { useAnnotations } from "@/components/workspace/annotations/store";
import { QUESTION_KIND_LABELS, type QuestionPart, type QuestionScheme, type QuestionStimulus, type TopicQuestion } from "@/data/learning/model";
import type { ResultRow } from "@/lib/assessment/results";
import type { PartAnswer, QuestionAttempt } from "@/lib/learning/records";
import { CircleAlert, CircleCheck, CircleDashed, CircleX, ClipboardCheck, Flag } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

/*
 * One question of an assessment (Phase 1B.8), on the 1B.4 question layout: fixed-layout sheets you
 * can annotate, an answer for each part (an option, typed text, a number with its unit, or a drawing
 * on the part's own axes), the marks for every part, and rough work. While the exam runs there is
 * no hint, no mark scheme, no assistant and no answer: only the question and the student's work.
 * After submission the same question is read-only and the mark scheme, the student's own marking and
 * the review actions sit beside it.
 */

export const examInkKey = (attempt: string, question: string, part: string) => `exam/${attempt}/${question}/${part}`;

export interface ExamQuestionReview {
  readonly row: ResultRow;
  readonly scheme: QuestionScheme | null;
  readonly schemeError: boolean;
  readonly onLoadScheme: () => void;
  /** The student's marking in the 1B.4 mark-panel shape. */
  readonly marking: QuestionAttempt;
  readonly onAward: (partId: string, pointIds: string[]) => void;
  readonly onSaveMarks: (score: number) => void;
  readonly onChangeMarks: () => void;
  readonly onNext: (() => void) | null;
  readonly topicName: string;
  /** Review actions (resource links, assistant, retry), already filtered to what exists. */
  readonly actions: ReactNode;
}

export interface ExamQuestionProps {
  readonly attemptId: string;
  readonly question: TopicQuestion;
  readonly stimulus: QuestionStimulus | null;
  /** Show the shared material above this question (the first of its group in the paper). */
  readonly showStimulus: boolean;
  readonly number: number;
  readonly answers: Readonly<Record<string, PartAnswer>>;
  readonly rough: string;
  readonly flagged: boolean;
  readonly locked: boolean;
  readonly settings: ToolSettings;
  readonly onActivateInk: (key: string) => void;
  readonly onSetTool: (tool: ToolSettings["tool"]) => void;
  readonly onAnswer: (partId: string, answer: PartAnswer) => void;
  readonly onInk: (partId: string, has: boolean) => void;
  readonly onRough: (text: string) => void;
  readonly onFlag: () => void;
  /** Present once submitted. */
  readonly review: ExamQuestionReview | null;
}

const marksText = (n: number) => `${n} mark${n === 1 ? "" : "s"}`;

/** Reports whether a drawing part has ink, so "answered" comes from what the student drew. */
function InkWatch({ docKey, onChange }: { docKey: string; onChange: (has: boolean) => void }) {
  const ink = useAnnotations(docKey);
  const has = ink.items.length > 0;
  const report = useRef(onChange);
  useLayoutEffect(() => {
    report.current = onChange;
  });
  useEffect(() => {
    report.current(has);
  }, [has]);
  return null;
}

const ROW_STATE: Record<ResultRow["state"], { label: string; icon: typeof CircleCheck }> = {
  correct: { label: "Correct", icon: CircleCheck },
  incorrect: { label: "Incorrect", icon: CircleX },
  unanswered: { label: "Not answered", icon: CircleDashed },
  awaiting: { label: "Awaiting your marking", icon: ClipboardCheck },
  "self-marked": { label: "Marked by you", icon: ClipboardCheck },
  "awaiting-key": { label: "Being marked", icon: CircleDashed },
};

function PartView({ part, props, struck, onStrike }: { part: QuestionPart; props: ExamQuestionProps; struck: readonly string[]; onStrike: (option: string) => void }) {
  const { attemptId, question, number, answers, settings, locked, review } = props;
  const key = examInkKey(attemptId, question.id, part.id);
  const answer = answers[part.id];
  const label = `Question ${number}${part.label ? ` ${part.label}` : ""}`;
  const answerId = `xq-${number}-${part.id}-opts`;
  const partScheme = review?.scheme?.parts.find((entry) => entry.partId === part.id) ?? null;
  return (
    <div className="lpq__part" data-response={part.response}>
      <div className="lpq__part-head">
        {part.label ? <span className="lpq__part-label">{part.label}</span> : null}
        <span className="lpq__marks pc-tabular">[{marksText(part.marks)}]</span>
      </div>
      <QuestionSheet inkKey={key} label={label} settings={settings} editNoteId={null} onEditNote={() => {}} onActivate={() => props.onActivateInk(key)}>
        <ContentBlocks blocks={part.stem} />
      </QuestionSheet>
      {part.response === "choice" ? (
        <>
          <p id={answerId} className="sr-only">
            Options for {label.toLowerCase()}
          </p>
          <Options
            question={{ options: part.options ?? [], optionLayout: part.optionLayout ?? "list", optionHead: part.optionHead }}
            headingId={answerId}
            selected={answer?.choice ?? null}
            correct={review && partScheme?.correct ? partScheme.correct : null}
            wrong={review && partScheme?.correct && answer?.choice && answer.choice !== partScheme.correct ? answer.choice : null}
            struck={struck}
            canPick={!locked}
            locked={locked}
            onSelect={(option) => props.onAnswer(part.id, { choice: option })}
            onStrike={onStrike}
          />
        </>
      ) : part.response === "drawing" ? (
        <>
          {!locked ? <InkWatch docKey={key} onChange={(has) => props.onInk(part.id, has)} /> : null}
          <DrawTools docKey={key} settings={settings} onSetTool={(tool) => (props.onActivateInk(key), props.onSetTool(tool))} readOnly={locked} />
          {locked && review ? <p className="xq-drawn">{review.row.progress === "unanswered" ? "Nothing was drawn for this part." : "Your drawing is shown on the axes above."}</p> : null}
        </>
      ) : (
        <AnswerField part={part} value={answer?.text ?? ""} readOnly={locked} label={`Your answer to ${label.toLowerCase()}`} onCommit={(text) => props.onAnswer(part.id, { text })} />
      )}
    </div>
  );
}

export function ExamQuestion(props: ExamQuestionProps) {
  const { attemptId, question, stimulus, showStimulus, number, settings, review, locked, flagged } = props;
  const [struck, setStruck] = useState<Readonly<Record<string, readonly string[]>>>({});
  const [roughOpen, setRoughOpen] = useState(Boolean(props.rough));
  const [tab, setTab] = useState<"answer" | "scheme">("scheme");
  const [scale, setScale] = useState(1);
  const answerRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = answerRef.current;
    if (!el) return;
    const measure = () => setScale(Math.max(0.75, Math.min(1.25, el.clientWidth / 360)));
    measure();
    if (typeof ResizeObserver !== "function") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const headingId = `xq-${number}`;
  const total = question.parts.reduce((sum, part) => sum + part.marks, 0);
  const meta = [QUESTION_KIND_LABELS[question.kind], marksText(total), question.parts.length > 1 ? `${question.parts.length} parts` : null].filter(Boolean);
  const showScheme = Boolean(review?.scheme);
  const state = review ? ROW_STATE[review.row.state] : null;
  const StateIcon = state?.icon ?? CircleAlert;

  return (
    <article
      className="lpq xq"
      aria-labelledby={headingId}
      data-reviewed={review ? "" : undefined}
      data-tab={showScheme ? tab : undefined}
      data-question={question.id}
      data-index={number - 1}
      style={{ "--mq-scale": String(scale) } as CSSProperties}
    >
      {showStimulus && stimulus ? (
        <div className="lpq__stim xq__stim">
          <p className="mqq__stim-intro">{stimulus.intro}</p>
          <QuestionSheet
            inkKey={examInkKey(attemptId, question.id, "stim")}
            label={`Shared material for question ${number}`}
            settings={settings}
            editNoteId={null}
            onEditNote={() => {}}
            onActivate={() => props.onActivateInk(examInkKey(attemptId, question.id, "stim"))}
          >
            <ContentBlocks blocks={stimulus.blocks} />
          </QuestionSheet>
        </div>
      ) : stimulus ? (
        <p className="xq__stim-ref">{stimulus.intro} The shared material is above the first of these questions.</p>
      ) : null}

      <header className="lpq__head">
        <div className="lpq__title">
          <h2 id={headingId} tabIndex={-1}>
            Question {number}
          </h2>
          <p className="lpq__meta">{meta.join(" · ")}</p>
          {review ? <p className="lpq__paper">Topic: {review.topicName}</p> : null}
        </div>
        <div className="lpq__acts">
          {review && state ? (
            <span className="xq__state" data-state={review.row.state}>
              <StateIcon width={16} height={16} strokeWidth={2.2} aria-hidden="true" />
              {state.label}
              {review.row.score !== null ? <b className="pc-tabular">{` · ${review.row.score} / ${review.row.max}`}</b> : null}
            </span>
          ) : null}
          {!review ? (
            <button
              type="button"
              className="mq-ibtn"
              aria-pressed={flagged}
              aria-label={flagged ? `Unflag question ${number}` : `Flag question ${number} to come back to`}
              title={flagged ? "Flagged: select to unflag" : "Flag to come back to"}
              disabled={locked}
              onClick={props.onFlag}
            >
              <Flag width={18} height={18} strokeWidth={2} fill={flagged ? "currentColor" : "none"} aria-hidden="true" />
            </button>
          ) : flagged ? (
            <span className="xq__flagged">
              <Flag width={14} height={14} strokeWidth={2.4} fill="currentColor" aria-hidden="true" />
              Flagged
            </span>
          ) : null}
        </div>
      </header>

      {showScheme ? (
        <div className="lpq__tabs" role="tablist" aria-label={`Question ${number}`}>
          <button type="button" role="tab" id={`${headingId}-ta`} aria-selected={tab === "answer"} aria-controls={`${headingId}-pa`} onClick={() => setTab("answer")}>
            Your answer
          </button>
          <button type="button" role="tab" id={`${headingId}-ts`} aria-selected={tab === "scheme"} aria-controls={`${headingId}-ps`} onClick={() => setTab("scheme")}>
            Mark scheme
          </button>
        </div>
      ) : null}

      <div className="lpq__grid">
        <div className="lpq__answer" ref={answerRef} id={`${headingId}-pa`} role={showScheme ? "tabpanel" : undefined} aria-labelledby={showScheme ? `${headingId}-ta` : undefined}>
          {question.intro.length ? (
            <QuestionSheet
              inkKey={examInkKey(attemptId, question.id, "intro")}
              label={`Question ${number} introduction`}
              settings={settings}
              editNoteId={null}
              onEditNote={() => {}}
              onActivate={() => props.onActivateInk(examInkKey(attemptId, question.id, "intro"))}
            >
              <ContentBlocks blocks={question.intro} />
            </QuestionSheet>
          ) : null}
          {question.parts.map((part) => (
            <PartView
              key={part.id}
              part={part}
              props={props}
              struck={struck[part.id] ?? []}
              onStrike={(option) =>
                setStruck((prev) => {
                  const list = prev[part.id] ?? [];
                  return { ...prev, [part.id]: list.includes(option) ? list.filter((o) => o !== option) : [...list, option] };
                })
              }
            />
          ))}

          {!review || props.rough ? (
            <RoughWork
              questionId={`${attemptId}-${question.id}`}
              label={`Question ${number}`}
              open={roughOpen}
              onToggle={() => setRoughOpen(!roughOpen)}
              note={props.rough}
              readOnly={locked}
              onNote={props.onRough}
              inkKey={examInkKey(attemptId, question.id, "rough")}
            />
          ) : null}

          {review && !review.scheme ? (
            <p className="lpq__loading" role="status">
              {review.schemeError ? (
                <>
                  The mark scheme didn&rsquo;t load.{" "}
                  <button type="button" className="ltq__clear" onClick={review.onLoadScheme}>
                    Try again
                  </button>
                </>
              ) : (
                "Loading the mark scheme…"
              )}
            </p>
          ) : null}
        </div>

        {review?.scheme ? (
          <div className="lpq__scheme" id={`${headingId}-ps`} role="tabpanel" aria-labelledby={`${headingId}-ts`}>
            {review.row.state === "awaiting" ? (
              <p className="xq__mark-note">Tick each point your answer earns, then save your marks. Your submitted answer stays exactly as you wrote it.</p>
            ) : null}
            {review.row.state === "unanswered" && question.marking === "self" ? (
              <p className="xq__mark-note">You didn&rsquo;t answer this question, so there is nothing to mark: it scores 0. The mark scheme is here to learn from.</p>
            ) : null}
            <MarkPanel
              question={question}
              scheme={review.scheme}
              attempt={review.marking}
              number={number}
              onAward={review.onAward}
              onSave={review.onSaveMarks}
              onChangeMarks={review.onChangeMarks}
              onRetry={null}
              onNext={() => review.onNext?.()}
              hasNext={Boolean(review.onNext)}
              note="Sample mark scheme written for this synthetic mock question, not an examiner's scheme. Your marks are your own, kept apart from any key marks."
              savedText={review.row.state === "unanswered" && question.marking === "self" ? `Not answered: 0 of ${review.row.max}.` : undefined}
            />
          </div>
        ) : null}
      </div>
      {/* Below both panels, so the actions stay in reach whichever tab a narrow screen shows. */}
      {review ? review.actions : null}
    </article>
  );
}
