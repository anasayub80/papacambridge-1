"use client";

import { Options, RoughWork, type QuestionWatch } from "@/components/mcq/solver/question-card";
import { WatchButton } from "@/components/video-learning/watch-button";
import { QuestionSheet } from "@/components/mcq/solver/question-sheet";
import type { ToolSettings } from "@/components/workspace/annotations/annotation-layer";
import { annotationStore, useAnnotations } from "@/components/workspace/annotations/store";
import { STUDENT_PLAN } from "@/data/pricing";
import { DIFFICULTY_LABELS, QUESTION_KIND_LABELS, type QuestionPart, type QuestionScheme, type QuestionStimulus, type TopicQuestion } from "@/data/learning/model";
import type { PartAnswer, QuestionAttempt } from "@/lib/learning/records";
import { Bookmark, BookmarkCheck, Eraser, ExternalLink, Flag, Lightbulb, MessagesSquare, NotebookText, PenLine, Redo2, SkipForward, Trash2, Undo2 } from "lucide-react";
import Link from "next/link";
import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { ContentBlocks } from "../content/blocks";
import { AnswerField } from "./answer-field";
import { MarkPanel } from "./mark-panel";

/*
 * One topical question in the practice workspace (Phase 1B.4): its shared data, introduction and
 * parts on fixed-layout sheets you can annotate (as in the MCQ solver), an answer for each part
 * (typed, numeric with its unit, an option, or drawn on the part's own axes), rough work, then
 * Review answer → the mark scheme beside the answer on wide screens, or as a tab on narrow ones.
 */

export const inkKey = (session: string, question: string, part: string) => `topicq/${session}/${question}/${part}`;

/** The study assistant's entry points for this question (1B.7); absent where the page has none. */
export interface QuestionAssist {
  /** Prewritten guided steps exist for this question. */
  readonly guided: boolean;
  /** Written parts with sample answer feedback (ids). */
  readonly feedbackParts: readonly string[];
  /** Opens the assistant about this question, optionally running one action. */
  readonly onAsk: (action: "hint" | "guided" | "explain-mistake" | null) => void;
  /** Opens answer feedback for one written part. */
  readonly onFeedback: (partId: string) => void;
}

export interface PracticeQuestionProps {
  readonly sessionId: string;
  readonly question: TopicQuestion;
  readonly stimulus: QuestionStimulus | null;
  readonly number: number;
  readonly attempt: QuestionAttempt;
  readonly scheme: QuestionScheme | null;
  readonly schemeError: boolean;
  readonly settings: ToolSettings;
  readonly saved: boolean;
  readonly sourceHref: string | null;
  readonly reviseHref: string | null;
  /** The question's solution video (1B.6), offered once the answer has been reviewed. */
  readonly watch?: QuestionWatch | null;
  readonly hasNext: boolean;
  readonly assist?: QuestionAssist | null;
  readonly onActivateInk: (key: string) => void;
  readonly onSetTool: (tool: ToolSettings["tool"]) => void;
  readonly onAnswer: (partId: string, answer: PartAnswer) => void;
  readonly onRough: (text: string) => void;
  readonly onToggleSave: () => void;
  readonly onFlag: () => void;
  readonly onSkip: () => void;
  readonly onReview: () => void;
  readonly onLoadScheme: () => void;
  readonly onAward: (partId: string, pointIds: string[]) => void;
  readonly onSaveMarks: (score: number) => void;
  readonly onRetry: () => void;
  readonly onNext: () => void;
}

/** The drawing tools under a drawing part (shared with the 1B.8 exam workspace). */
export function DrawTools({ docKey, settings, onSetTool, readOnly }: { docKey: string; settings: ToolSettings; onSetTool: (tool: ToolSettings["tool"]) => void; readOnly: boolean }) {
  const ink = useAnnotations(docKey);
  if (readOnly) return null;
  return (
    <div className="lpd" role="toolbar" aria-label="Drawing tools for your answer">
      <span className="lpd__hint">Draw your answer on the axes.</span>
      <button type="button" className="mq-ibtn" aria-pressed={settings.tool === "pen"} aria-label="Pen" title="Pen" onClick={() => onSetTool(settings.tool === "pen" ? null : "pen")}>
        <PenLine width={16} height={16} strokeWidth={2} aria-hidden="true" />
      </button>
      <button type="button" className="mq-ibtn" aria-pressed={settings.tool === "eraser"} aria-label="Eraser" title="Eraser" onClick={() => onSetTool(settings.tool === "eraser" ? null : "eraser")}>
        <Eraser width={16} height={16} strokeWidth={2} aria-hidden="true" />
      </button>
      <button type="button" className="mq-ibtn" aria-label="Undo drawing" title="Undo" disabled={!ink.canUndo} onClick={() => annotationStore.undo(docKey)}>
        <Undo2 width={16} height={16} strokeWidth={2} aria-hidden="true" />
      </button>
      <button type="button" className="mq-ibtn" aria-label="Redo drawing" title="Redo" disabled={!ink.canRedo} onClick={() => annotationStore.redo(docKey)}>
        <Redo2 width={16} height={16} strokeWidth={2} aria-hidden="true" />
      </button>
      <button type="button" className="mq-textbtn" disabled={!ink.items.length} onClick={() => annotationStore.clear(docKey)}>
        <Trash2 width={16} height={16} strokeWidth={2} aria-hidden="true" />
        Clear
      </button>
      <span className="sr-only" role="status">
        {ink.items.length ? `${ink.items.length} stroke${ink.items.length === 1 ? "" : "s"} drawn` : "Nothing drawn yet"}
      </span>
    </div>
  );
}

function PartView({
  part,
  props,
  answerId,
  struck,
  onStrike,
}: {
  part: QuestionPart;
  props: PracticeQuestionProps;
  answerId: string;
  struck: readonly string[];
  onStrike: (option: string) => void;
}) {
  const { sessionId, question, number, attempt, settings, scheme } = props;
  const key = inkKey(sessionId, question.id, part.id);
  const reviewed = attempt.reviewed;
  const answer = attempt.answers[part.id];
  const label = `Question ${number}${part.label ? ` ${part.label}` : ""}`;
  const partScheme = scheme?.parts.find((entry) => entry.partId === part.id) ?? null;
  return (
    <div className="lpq__part" data-response={part.response}>
      <div className="lpq__part-head">
        {part.label ? <span className="lpq__part-label">{part.label}</span> : null}
        <span className="lpq__marks pc-tabular">
          [{part.marks} mark{part.marks === 1 ? "" : "s"}]
        </span>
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
            correct={reviewed && partScheme?.correct ? partScheme.correct : null}
            wrong={reviewed && partScheme?.correct && answer?.choice && answer.choice !== partScheme.correct ? answer.choice : null}
            struck={struck}
            canPick={!reviewed}
            locked={reviewed}
            onSelect={(option) => props.onAnswer(part.id, { choice: option })}
            onStrike={onStrike}
          />
        </>
      ) : part.response === "drawing" ? (
        <DrawTools docKey={key} settings={settings} onSetTool={(tool) => (props.onActivateInk(key), props.onSetTool(tool))} readOnly={reviewed} />
      ) : (
        <AnswerField part={part} value={answer?.text ?? ""} readOnly={reviewed} label={`Your answer to ${label.toLowerCase()}`} onCommit={(text) => props.onAnswer(part.id, { text })} />
      )}
    </div>
  );
}

/** The study assistant's entry points: hints and guided steps while answering; mistakes and feedback after review. */
function AssistRow({ assist, question, reviewed }: { assist: QuestionAssist; question: TopicQuestion; reviewed: boolean }) {
  const parts = question.parts.filter((part) => assist.feedbackParts.includes(part.id));
  return (
    <div className="lpq__assist">
      <p className="lpq__assist-h">
        Study assistant <span className="tag tag--amber">Prototype</span>
      </p>
      <div className="lpq__help-row">
        {!reviewed ? (
          <>
            <button type="button" className="mq-textbtn" onClick={() => assist.onAsk("hint")}>
              <MessagesSquare width={16} height={16} strokeWidth={2} aria-hidden="true" />
              Step-by-step hints
            </button>
            {assist.guided ? (
              <button type="button" className="mq-textbtn" onClick={() => assist.onAsk("guided")}>
                <MessagesSquare width={16} height={16} strokeWidth={2} aria-hidden="true" />
                Work through it with me
              </button>
            ) : null}
            <button type="button" className="mq-textbtn" onClick={() => assist.onAsk(null)}>
              <MessagesSquare width={16} height={16} strokeWidth={2} aria-hidden="true" />
              Ask about this question
            </button>
          </>
        ) : (
          <>
            <button type="button" className="mq-textbtn" onClick={() => assist.onAsk("explain-mistake")}>
              <MessagesSquare width={16} height={16} strokeWidth={2} aria-hidden="true" />
              Explain my mistake
            </button>
            {parts.map((part) => (
              <button key={part.id} type="button" className="mq-textbtn" onClick={() => assist.onFeedback(part.id)}>
                <MessagesSquare width={16} height={16} strokeWidth={2} aria-hidden="true" />
                {parts.length > 1 || question.parts.length > 1 ? `Get feedback on part ${part.label}` : "Get feedback on my answer"}
              </button>
            ))}
          </>
        )}
      </div>
      <p className="lpq__planned-note">
        {process.env.PC_FIXTURES !== "1"
          ? `${STUDENT_PLAN} · the study assistant isn’t connected yet. Nothing is sent anywhere.`
          : reviewed && parts.length
            ? `${STUDENT_PLAN} · sample feedback written in advance, not AI. It never changes the marks you give yourself.`
            : `${STUDENT_PLAN} · sample replies written in advance, not AI. Nothing is sent anywhere.`}
      </p>
    </div>
  );
}

export function PracticeQuestion(props: PracticeQuestionProps) {
  const { sessionId, question, stimulus, number, attempt, scheme, settings } = props;
  const [tab, setTab] = useState<"answer" | "scheme">("scheme");
  const [struck, setStruck] = useState<Readonly<Record<string, readonly string[]>>>({});
  const [hint, setHint] = useState(false);
  const [roughOpen, setRoughOpen] = useState(Boolean(attempt.rough));
  const [scale, setScale] = useState(1);
  const answerRef = useRef<HTMLDivElement>(null);
  // Sheets are laid out at 360px and scaled to this question's answer column, as in the MCQ solver.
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
  const headingId = `pq-${number}`;
  const reviewed = attempt.reviewed;
  const total = question.parts.reduce((sum, part) => sum + part.marks, 0);
  const meta = [
    QUESTION_KIND_LABELS[question.kind],
    `${total} mark${total === 1 ? "" : "s"}`,
    question.difficulty ? `${DIFFICULTY_LABELS[question.difficulty.level]} (sample rating)` : null,
    question.calculator ? "Calculator" : null,
  ].filter(Boolean);
  const source =
    question.source.kind === "mcq-bank"
      ? `${question.source.identifier}, question ${question.source.number}`
      : `Filed under sample paper ${question.paper.paper} · ${question.session.label} ${question.year} (${question.source.samplePaper}), question ${question.source.number}`;
  const showScheme = reviewed && scheme;

  return (
    <article
      className="lpq"
      aria-labelledby={headingId}
      data-reviewed={reviewed ? "" : undefined}
      data-tab={showScheme ? tab : undefined}
      data-question={question.id}
      style={{ "--mq-scale": String(scale) } as CSSProperties}
    >
      <header className="lpq__head">
        <div className="lpq__title">
          <h2 id={headingId} tabIndex={-1}>
            Question {number}
          </h2>
          <p className="lpq__meta">{meta.join(" · ")}</p>
          <p className="lpq__paper">
            Paper {question.paper.paper} · {question.paper.name} · {question.session.label} {question.year}
          </p>
        </div>
        <div className="lpq__acts">
          <button type="button" className="mq-ibtn" aria-pressed={props.saved} aria-label={props.saved ? "Saved" : "Save question"} title={props.saved ? "Saved to My Library" : "Save question"} onClick={props.onToggleSave}>
            {props.saved ? <BookmarkCheck width={18} height={18} strokeWidth={2} aria-hidden="true" /> : <Bookmark width={18} height={18} strokeWidth={2} aria-hidden="true" />}
          </button>
          <button type="button" className="mq-ibtn" aria-pressed={attempt.flagged} aria-label="Flag for later" title="Flag for later" onClick={props.onFlag}>
            <Flag width={18} height={18} strokeWidth={2} aria-hidden="true" />
          </button>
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
          {stimulus ? (
            <div className="lpq__stim">
              <p className="mqq__stim-intro">{stimulus.intro}</p>
              <QuestionSheet inkKey={inkKey(sessionId, question.id, "stim")} label={`Shared data for question ${number}`} settings={settings} editNoteId={null} onEditNote={() => {}} onActivate={() => props.onActivateInk(inkKey(sessionId, question.id, "stim"))}>
                <ContentBlocks blocks={stimulus.blocks} />
              </QuestionSheet>
            </div>
          ) : null}
          {question.intro.length ? (
            <QuestionSheet inkKey={inkKey(sessionId, question.id, "intro")} label={`Question ${number} introduction`} settings={settings} editNoteId={null} onEditNote={() => {}} onActivate={() => props.onActivateInk(inkKey(sessionId, question.id, "intro"))}>
              <ContentBlocks blocks={question.intro} />
            </QuestionSheet>
          ) : null}
          {question.parts.map((part) => (
            <PartView
              key={part.id}
              part={part}
              props={props}
              answerId={`${headingId}-${part.id}-opts`}
              struck={struck[part.id] ?? []}
              onStrike={(option) =>
                setStruck((prev) => {
                  const list = prev[part.id] ?? [];
                  return { ...prev, [part.id]: list.includes(option) ? list.filter((o) => o !== option) : [...list, option] };
                })
              }
            />
          ))}

          <RoughWork
            questionId={question.id}
            label={`Question ${number}`}
            open={roughOpen}
            onToggle={() => setRoughOpen(!roughOpen)}
            note={attempt.rough}
            readOnly={false}
            onNote={props.onRough}
            inkKey={inkKey(sessionId, question.id, "rough")}
          />

          {!reviewed ? (
            <div className="lpq__review">
              <button type="button" className="btn btn--primary btn--sm" onClick={() => (setTab("scheme"), props.onReview())}>
                {question.marking === "auto" ? "Check answer" : "Review answer"}
              </button>
              <button type="button" className="btn btn--neutral btn--sm" onClick={props.onSkip}>
                <SkipForward width={16} height={16} strokeWidth={2} aria-hidden="true" />
                Skip for now
              </button>
              <p className="lpq__review-note">
                {question.marking === "auto"
                  ? "Your choice is marked against the key."
                  : "You'll see the mark scheme and mark your answer yourself. Your answer is kept as written."}
              </p>
            </div>
          ) : !scheme ? (
            <p className="lpq__loading" role="status">
              {props.schemeError ? (
                <>
                  The mark scheme didn&rsquo;t load.{" "}
                  <button type="button" className="ltq__clear" onClick={props.onLoadScheme}>
                    Try again
                  </button>
                </>
              ) : (
                "Loading the mark scheme…"
              )}
            </p>
          ) : null}

          <div className="lpq__help">
            <p className="lpq__help-h">Help with this question</p>
            <div className="lpq__help-row">
              {!reviewed ? (
                <button
                  type="button"
                  className="mq-textbtn"
                  aria-expanded={hint}
                  onClick={() => {
                    if (!scheme) props.onLoadScheme();
                    setHint(!hint);
                  }}
                >
                  <Lightbulb width={16} height={16} strokeWidth={2} aria-hidden="true" />
                  {hint ? "Hide hint" : "Show a hint"}
                </button>
              ) : null}
              {props.reviseHref ? (
                <Link className="mq-textbtn" href={props.reviseHref}>
                  <NotebookText width={16} height={16} strokeWidth={2} aria-hidden="true" />
                  Revise this in the note
                </Link>
              ) : null}
            </div>
            {hint && !reviewed ? (
              <div className="lpq__hint" role="status">
                {scheme ? (scheme.hint ? <ContentBlocks blocks={[{ t: "p", c: scheme.hint }]} /> : <p>No hint is written for this question yet.</p>) : <p>Loading the hint…</p>}
              </div>
            ) : null}
            {props.assist && !showScheme ? <AssistRow assist={props.assist} question={question} reviewed={reviewed} /> : null}
          </div>

          <p className="lpq__src">
            <span>{source}.</span>{" "}
            {props.sourceHref ? (
              <>
                <span>The sample PDF doesn&rsquo;t contain this question.</span>{" "}
                <Link href={props.sourceHref} className="lpq__src-link">
                  Open that sample paper
                  <ExternalLink width={14} height={14} strokeWidth={2} aria-hidden="true" />
                </Link>
              </>
            ) : null}
          </p>
        </div>

        {showScheme ? (
          <div className="lpq__scheme" id={`${headingId}-ps`} role="tabpanel" aria-labelledby={`${headingId}-ts`}>
            {props.watch ? (
              // With the worked solution, which is what shows after review at every width (the
              // answer panel is a hidden tab below 1000px).
              <div className="lpq__watch">
                <WatchButton
                  video={props.watch.video}
                  chapterId={props.watch.chapterId}
                  surface="question"
                  href={props.watch.href}
                  from={props.watch.from}
                  returnLabel={`Back to question ${props.number}`}
                />
              </div>
            ) : null}
            {props.assist ? <AssistRow assist={props.assist} question={question} reviewed /> : null}
            <MarkPanel
              question={question}
              scheme={scheme}
              attempt={attempt}
              number={number}
              onAward={props.onAward}
              onSave={props.onSaveMarks}
              onRetry={() => (setTab("answer"), props.onRetry())}
              onNext={props.onNext}
              hasNext={props.hasNext}
            />
          </div>
        ) : null}
      </div>
    </article>
  );
}
