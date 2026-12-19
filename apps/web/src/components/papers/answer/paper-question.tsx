"use client";

import { ContentBlocks } from "@/components/learning/content/blocks";
import { AnswerField } from "@/components/learning/questions/answer-field";
import { MarkPanel } from "@/components/learning/questions/mark-panel";
import { DrawTools } from "@/components/learning/questions/practice-question";
import { Options } from "@/components/mcq/solver/question-card";
import { QuestionSheet, SHEET_WIDTH } from "@/components/mcq/solver/question-sheet";
import type { ToolSettings } from "@/components/workspace/annotations/annotation-layer";
import { useAnnotations } from "@/components/workspace/annotations/store";
import type { QuestionPart, QuestionScheme } from "@/data/learning/model";
import { fieldKey, partName, workingKey, type PaperField, type PaperPart, type PaperQuestion, type PaperScheme } from "@/data/papers/interactive/model";
import type { PartAnswer, QuestionAttempt } from "@/lib/learning/records";
import { canEdit, paperInkKey, partState, type PaperAttempt, type PartState } from "@/lib/papers/attempt";
import { answerKey, hasAnswerText, partAnswerText, type PreparedAnswerView } from "@/lib/papers/ai-marking";
import type { SolvedPaperSolutionMap } from "@/lib/yearly-solved-papers/to-interactive";
import { CircleCheck, CircleDashed, ClipboardCheck, PencilLine } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { AiMarkButton, AiMarkingPanel, aiAnnouncement, aiView, type AiEntry, type AiGate } from "./ai-marking";
import { SolvedCheckPanel } from "./solved-check-panel";

/*
 * One question of an interactive past paper (option B prototype): the shared material, then each
 * part with its marks, its working space and answer boxes as printed, and Check. Checking opens the
 * part's typed mark scheme in the 1B.4 mark panel, where the student ticks the points their answer
 * earns and saves their own marks. AI Mark Answer (owner brief, 14 Dec 2026) sits beside Check and
 * opens its estimate in the same place, above the student's own marking (`ai-marking.tsx`).
 * Answer boxes are the 1B.4 answer fields (typing tools for powers,
 * subscripts and symbols); a choice is the MCQ radiogroup; a figure marked for drawing is a 1B.3
 * question sheet, so strokes stay on the figure at any width.
 */

export type SchemeState = { readonly status: "idle" | "loading" | "error" } | { readonly status: "ready"; readonly scheme: PaperScheme };

export interface PaperActions {
  answer(key: string, answer: PartAnswer): void;
  check(partId: string): void;
  award(partId: string, pointIds: string[]): void;
  save(partId: string, score: number): void;
  reopen(partId: string): void;
  ink(questionId: string, has: boolean): void;
  loadScheme(): void;
  next(partId: string): void;
  setTool(tool: ToolSettings["tool"]): void;
  /** AI Mark Answer: marks the part, or opens the note when AI marking is closed or there's no answer. */
  aiPress(part: PaperPart): void;
  /** Reviewers only (PC_FIXTURES): puts a prepared answer in the part's boxes. */
  aiUsePrepared(part: PaperPart, answer: PreparedAnswerView): void;
}

/** AI marking for every part of the attempt shown (the workspace keeps it, apart from the attempt). */
export interface AiContext {
  readonly gate: AiGate;
  /** Part id → this attempt's AI marking. */
  readonly entries: Readonly<Record<string, AiEntry>>;
  /** Products whose purchase includes AI marking for this paper, as links ("See Mathematics 0580 …"). */
  readonly products: readonly { readonly label: string; readonly href: string }[];
  readonly signInHref: string;
  /** "May June 2025 · Paper 4 · Variant 2". */
  readonly paperLabel: string;
}

export const partDomId = (partId: string) => `pa-part-${partId}`;
export const partHeadingId = (partId: string) => `pa-h-${partId}`;
export const aiButtonId = (partId: string) => `pa-aibtn-${partId}`;

const marksText = (n: number) => `${n} mark${n === 1 ? "" : "s"}`;

export const STATE_TEXT: Readonly<Record<PartState, string>> = {
  unanswered: "Not answered",
  answered: "Answered",
  checked: "Checked: mark it",
  marked: "Marked",
};

/** Reports whether a figure has a drawing, so "has work" comes from what the student drew. */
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

/** Scales the fixed 360px sheet to its column (75–160%), so a figure is large enough to draw on. */
function useSheetScale() {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    // The sheet's 1px frame sits inside this width; round down so the sheet never needs a scrollbar.
    const measure = () => setScale(Math.max(0.75, Math.min(1.6, Math.floor(((el.clientWidth - 2) / SHEET_WIDTH) * 1000) / 1000)));
    measure();
    if (typeof ResizeObserver !== "function") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return { ref, scale };
}

function DrawableFigure({
  question,
  attempt,
  settings,
  actions,
}: {
  question: PaperQuestion;
  attempt: PaperAttempt;
  settings: ToolSettings;
  actions: PaperActions;
}) {
  const { ref, scale } = useSheetScale();
  const key = paperInkKey(attempt.id, question.id);
  const figureAt = question.intro.findIndex((block) => block.t === "figure");
  const before = question.intro.slice(0, figureAt);
  const figure = question.intro.slice(figureAt, figureAt + 1);
  const after = question.intro.slice(figureAt + 1);
  const open = attempt.status === "open";
  return (
    <>
      {before.length ? <ContentBlocks blocks={before} /> : null}
      <div ref={ref} className="pa-draw" style={{ "--mq-scale": String(scale) } as CSSProperties}>
        <QuestionSheet inkKey={key} label={`Figure for question ${question.number}`} settings={open ? settings : { ...settings, tool: null }} editNoteId={null} onEditNote={() => {}}>
          <ContentBlocks blocks={figure} />
        </QuestionSheet>
        {open ? <InkWatch docKey={key} onChange={(has) => actions.ink(question.id, has)} /> : null}
        {open ? (
          <>
            <p className="pa-draw__hint">{question.drawOn?.hint}</p>
            <DrawTools docKey={key} settings={settings} onSetTool={actions.setTool} readOnly={false} />
          </>
        ) : null}
      </div>
      {after.length ? <ContentBlocks blocks={after} /> : null}
    </>
  );
}

/** One answer box as an answer field (the 1B.4 component) or a choice (the MCQ radiogroup). */
function FieldView({
  question,
  part,
  field,
  index,
  count,
  attempt,
  locked,
  actions,
}: {
  question: PaperQuestion;
  part: PaperPart;
  field: PaperField;
  index: number;
  count: number;
  attempt: PaperAttempt;
  locked: boolean;
  actions: PaperActions;
}) {
  const key = fieldKey(part, field);
  const name = partName(question, part);
  const answer = attempt.answers[key];
  const captionId = `pa-cap-${key.replace(/\./g, "-")}`;
  const which = field.caption ?? (field.answerLine?.label ? `${field.answerLine.label} =` : null);
  const label = `Your answer to ${name.toLowerCase()}${which ? `, ${which}` : count > 1 ? `, box ${index + 1} of ${count}` : ""}`;

  if (field.response === "choice") {
    return (
      <div className="pa-field pa-field--choice">
        <p id={captionId} className="pa-field__cap">
          {field.caption ?? "Choose one"}
          <span className="sr-only">, {name.toLowerCase()}</span>
        </p>
        <Options
          question={{ options: field.options ?? [], optionLayout: "list" }}
          headingId={captionId}
          selected={answer?.choice ?? null}
          correct={null}
          wrong={null}
          struck={[]}
          canPick={!locked}
          locked={locked}
          onSelect={(option) => actions.answer(key, { choice: option })}
          onStrike={() => {}}
        />
      </div>
    );
  }

  // The answer line as printed: "x =", "$", a unit; an unlabelled one-line box reads "Answer".
  // An unlabelled numeric box prints "Answer" before it, as the paper's answer line does; a unit stays after it.
  const bare = field.response === "numeric" && !field.caption && !field.answerLine?.label && !field.answerLine?.prefix;
  const line = bare ? { ...field.answerLine, prefix: "Answer" } : field.answerLine;
  const asPart: QuestionPart = {
    id: key,
    label: part.label,
    marks: part.marks,
    stem: [],
    response: field.response,
    ...(line ? { answerLine: line } : {}),
    ...(field.lines ? { lines: field.lines } : {}),
  };
  return (
    <div className="pa-field" data-response={field.response}>
      {field.caption || field.response !== "numeric" ? (
        <p className="pa-field__cap" aria-hidden="true">
          {field.caption ?? "Answer"}
        </p>
      ) : null}
      <AnswerField part={asPart} value={answer?.text ?? ""} readOnly={locked} label={label} onCommit={(text) => actions.answer(key, { text })} />
    </div>
  );
}

function StateTag({ state, score, max }: { state: PartState; score: number | null; max: number }) {
  const Icon = state === "marked" ? CircleCheck : state === "checked" ? ClipboardCheck : state === "answered" ? PencilLine : CircleDashed;
  return (
    <span className="pa-state" data-state={state}>
      <Icon width={15} height={15} strokeWidth={2.2} aria-hidden="true" />
      {state === "marked" && score !== null ? `${score} / ${max} · your marking` : STATE_TEXT[state]}
    </span>
  );
}

function PartView({
  question,
  part,
  attempt,
  scheme,
  actions,
  ai,
  solvedSolutions,
  hasNext,
}: {
  question: PaperQuestion;
  part: PaperPart;
  attempt: PaperAttempt;
  scheme: SchemeState;
  actions: PaperActions;
  ai?: AiContext;
  solvedSolutions?: SolvedPaperSolutionMap;
  hasNext: boolean;
}) {
  const ref = attempt.parts.find((entry) => entry.id === part.id);
  const state = ref ? partState(attempt, ref) : "unanswered";
  const locked = !canEdit(attempt, part.id);
  const mark = attempt.marks[part.id] ?? null;
  const name = partName(question, part);
  const checked = attempt.checked.includes(part.id);
  const partSolution = solvedSolutions?.[part.id] ?? null;
  const partScheme = scheme.status === "ready" ? (scheme.scheme.parts.find((entry) => entry.partId === part.id) ?? null) : null;
  const schemeRef = useRef<HTMLDivElement>(null);
  const focusScheme = useRef(false);
  const wasMarked = useRef(state === "marked");

  // After Check, move focus to the mark scheme / solution once it is on the page.
  useEffect(() => {
    if (focusScheme.current && (partScheme || partSolution) && checked) {
      schemeRef.current?.focus();
      focusScheme.current = false;
    }
  }, [partScheme, partSolution, checked]);
  // After saving marks the Save button goes away: keep focus in the panel, not on the page body.
  useEffect(() => {
    if (state === "marked" && !wasMarked.current) schemeRef.current?.focus();
    wasMarked.current = state === "marked";
  }, [state]);

  const markAttempt: QuestionAttempt = {
    answers: {},
    reviewed: true,
    awarded: { [part.id]: mark?.awarded ?? [] },
    score: mark?.score ?? null,
    max: part.marks,
    flagged: false,
    skipped: false,
    rough: "",
    history: [],
    updatedAt: attempt.updatedAt,
  };
  const markScheme: QuestionScheme | null = partScheme
    ? { questionId: `${attempt.paper.id}#${part.id}`, version: attempt.paper.version, parts: [partScheme], explanation: [], worked: [], mistakes: [] }
    : null;
  const label = part.label ? `${question.number}${part.label}` : String(question.number);
  // A question with one unlettered part has no question heading: the part's heading is level 2.
  const Heading = part.label ? "h3" : "h2";
  // AI marking: the result belongs to the answer it marked; a changed answer clears it.
  const answerText = partAnswerText(part, attempt);
  const aiNow = ai ? aiView(ai.entries[part.id] ?? null, answerKey(answerText), ai.gate, hasAnswerText(answerText)) : null;
  const aiPanelId = `pa-ai-${part.id}`;
  const selfMark = () => {
    focusScheme.current = true;
    actions.check(part.id);
  };

  return (
    <section id={partDomId(part.id)} className="pa-part" aria-labelledby={partHeadingId(part.id)} data-state={state}>
      <div className="pa-part__head">
        <Heading id={partHeadingId(part.id)} className="pa-part__label" tabIndex={-1}>
          <span className="sr-only">Question {question.number}</span>
          {part.label ? <span>{part.label}</span> : null}
        </Heading>
        <div className="pa-part__stem">
          <ContentBlocks blocks={part.stem} />
        </div>
        <span className="pa-part__marks pc-tabular" aria-label={marksText(part.marks)}>
          [{part.marks}]
        </span>
      </div>

      <div className="pa-part__body">
        {part.working ? (
          <div className="pa-field pa-field--working">
            <p className="pa-field__cap" aria-hidden="true">
              Working <span className="pa-field__opt">(optional)</span>
            </p>
            <AnswerField
              part={{ id: workingKey(part), label: part.label, marks: part.marks, stem: [], response: "long-text", lines: part.working }}
              value={attempt.answers[workingKey(part)]?.text ?? ""}
              readOnly={locked}
              label={`Working for ${name.toLowerCase()} (optional)`}
              onCommit={(text) => actions.answer(workingKey(part), { text })}
            />
          </div>
        ) : null}
        <div className="pa-fields" data-count={part.fields.length}>
          {part.fields.map((field, index) => (
            <FieldView key={field.id || "only"} question={question} part={part} field={field} index={index} count={part.fields.length} attempt={attempt} locked={locked} actions={actions} />
          ))}
        </div>

        <div className="pa-part__foot">
          <StateTag state={state} score={mark?.score ?? null} max={part.marks} />
          <div className="pa-part__acts">
            {ai ? <AiMarkButton id={aiButtonId(part.id)} gate={ai.gate} view={aiNow} name={name.toLowerCase()} panelId={aiPanelId} onPress={() => actions.aiPress(part)} /> : null}
            {!checked ? (
              <button type="button" className={`btn btn--sm ${state === "answered" ? "btn--primary" : "btn--neutral"}`} onClick={selfMark}>
                {state === "answered" ? "Check answer" : partSolution ? "Show the solution" : "Show the mark scheme"}
                <span className="sr-only"> for {name.toLowerCase()}</span>
              </button>
            ) : null}
          </div>
          {ai ? (
            <p className="sr-only" role="status">
              {aiAnnouncement(aiNow, name)}
            </p>
          ) : null}
        </div>

        {ai ? (
          <AiMarkingPanel
            id={aiPanelId}
            gate={ai.gate}
            view={aiNow}
            name={name.toLowerCase()}
            headingLevel={part.label ? 4 : 3}
            scheme={partScheme}
            editable={!locked}
            checked={checked}
            partId={part.id}
            products={ai.products}
            signInHref={ai.signInHref}
            paperLabel={ai.paperLabel}
            inked={attempt.inked.includes(question.id)}
            onRetry={() => actions.aiPress(part)}
            onSelfMark={selfMark}
            onUsePrepared={(prepared) => actions.aiUsePrepared(part, prepared)}
          />
        ) : null}

        {checked ? (
          <div ref={schemeRef} className="pa-scheme" tabIndex={-1} aria-label={`${partSolution ? "Worked solution" : "Mark scheme"} for ${name.toLowerCase()}`}>
            {partSolution ? (
              <SolvedCheckPanel
                solution={partSolution}
                chosenOption={attempt.answers[part.id]?.choice ?? null}
                savedScore={mark?.score ?? null}
                hasNext={hasNext}
                onSave={(score) => actions.save(part.id, score)}
                onReopen={() => actions.reopen(part.id)}
                onNext={() => actions.next(part.id)}
              />
            ) : markScheme ? (
              <MarkPanel
                question={{ id: `${attempt.paper.id}#${part.id}`, marking: "self", parts: [{ id: part.id, label: part.label, marks: part.marks, stem: [], response: "text" }] }}
                scheme={markScheme}
                attempt={markAttempt}
                number={label}
                onAward={(_, ids) => actions.award(part.id, ids)}
                onSave={(score) => actions.save(part.id, score)}
                onChangeMarks={() => actions.reopen(part.id)}
                onRetry={null}
                onNext={() => actions.next(part.id)}
                hasNext={hasNext && state === "marked"}
                nextLabel="Next part"
                note="Typed from PapaCambridge’s synthetic sample mark scheme, not an examiner’s scheme. Your marks are your own."
              />
            ) : scheme.status === "error" ? (
              <p className="pa-scheme__state" role="alert">
                The mark scheme didn&rsquo;t load. Your answer is saved.{" "}
                <button type="button" className="mq-textbtn" onClick={actions.loadScheme}>
                  Try again
                </button>
              </p>
            ) : (
              <p className="pa-scheme__state" role="status">
                Loading the mark scheme…
              </p>
            )}
          </div>
        ) : null}
      </div>
    </section>
  );
}

export function PaperQuestionView({
  question,
  attempt,
  scheme,
  settings,
  actions,
  ai,
  solvedSolutions,
  lastPartId,
}: {
  question: PaperQuestion;
  attempt: PaperAttempt;
  scheme: SchemeState;
  settings: ToolSettings;
  actions: PaperActions;
  /** AI Mark Answer for every part; left out where no AI marking is offered (the Write Papers Online page's demo), which hides it. */
  ai?: AiContext;
  /** Actual supplied worked solutions (`subjects/` JSON) for Solve Online reveal + self-marking. */
  solvedSolutions?: SolvedPaperSolutionMap;
  /** The paper's last part (it has no "Next part"). */
  lastPartId: string;
}) {
  const headingId = `pa-q-${question.number}`;
  const single = question.parts.length === 1 && !question.parts[0]!.label;
  return (
    <article className="pa-q" aria-labelledby={single ? partHeadingId(question.parts[0]!.id) : headingId} data-single={single ? "" : undefined}>
      {!single ? (
        <h2 id={headingId} className="pa-q__num">
          <span className="pa-q__word">Question </span>
          {question.number}
        </h2>
      ) : (
        <span className="pa-q__num" aria-hidden="true">
          <span className="pa-q__word">Question </span>
          {question.number}
        </span>
      )}
      <div className="pa-q__body">
        {question.intro.length ? (
          <div className="pa-q__intro">
            {question.drawOn ? <DrawableFigure question={question} attempt={attempt} settings={settings} actions={actions} /> : <ContentBlocks blocks={question.intro} />}
          </div>
        ) : null}
        {question.parts.map((part) => (
          <PartView key={part.id} question={question} part={part} attempt={attempt} scheme={scheme} actions={actions} ai={ai} solvedSolutions={solvedSolutions} hasNext={part.id !== lastPartId} />
        ))}
      </div>
    </article>
  );
}
