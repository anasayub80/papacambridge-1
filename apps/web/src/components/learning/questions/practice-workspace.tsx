"use client";

import { ThemeToggle } from "@/components/header/theme-toggle";
import { ContentSkeleton } from "@/components/learner/session-gate";
import { useLearner } from "@/components/learner/learner-context";
import { ProNotice } from "@/components/learner/parts";
import type { ToolSettings } from "@/components/workspace/annotations/annotation-layer";
import { annotationStore, useAnnotations } from "@/components/workspace/annotations/store";
import type { QuestionScheme, QuestionStimulus, TopicQuestion } from "@/data/learning/model";
import type { QuestionSummary } from "@/data/learning/summary";
import { PRO_BENEFITS, planCta, planPhrase, planTag } from "@/data/learner-access";
import { STUDENT_PLAN } from "@/data/pricing";
import { questionVideos, type VideoResource } from "@/data/video/model";
import { applyFilters, parseFilters } from "@/lib/learning/filters";
import { questionScore } from "@/lib/learning/marking";
import { createSession, retry, saveSession, sessionProgress, updateAttempt, withSessionParam } from "@/lib/learning/practice";
import { setStudyPrefs, useStudyPrefs } from "@/lib/learning/prefs";
import { attempted, practiceRecords, useOwnedRecords, type PracticeSession, type QuestionAttempt } from "@/lib/learning/records";
import { toggleSavedLearning } from "@/lib/learning/saved";
import { usePracticeContext } from "@/lib/learning/use-practice";
import { useMcqOwner } from "@/lib/mcq/attempt-store";
import { toggleSavedQuestion } from "@/lib/mcq/saved";
import { returnLabel, safeReturnPath } from "@/lib/pro-links";
import { useHydrated } from "@/lib/tab-store";
import { videoHref } from "@/lib/video/links";
import { useRadioGroup } from "@papacambridge/ui";
import { ArrowLeft, ArrowRight, Columns2, Eraser, Flag, Highlighter, ListOrdered, Lock, MousePointer2, PenLine, Redo2, Square, Undo2 } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AssistantHost, AssistantLauncher, openAssistant } from "@/components/workspace/assistant/assistant-host";
import { ACTIONS } from "@/lib/assistant/reply";
import { GUIDED_QUESTION_IDS, hasFeedbackSamples } from "@/lib/assistant/sample-index";
import { canPractise } from "./question-list";
import type { AssistSession } from "@/components/workspace/assistant/assistant-session";
import { practiceAssistantSession } from "./practice-assistant";
import { PracticeQuestion } from "./practice-question";

/*
 * The topical practice workspace (Phase 1B.4, Pro): a full-window study screen for one topic's
 * questions. One question at a time (Focus) or all in a column (All), a numbered navigator with
 * each question's state, annotation tools for the question sheets, and the write → review →
 * self-mark → worked solution → next loop. The set, answers, marks, flags, rough work and position
 * stay in this tab (`pc_topic_practice_v1`), so Back, a refresh or a later visit resumes it.
 * Everything here is a prototype presentation of Pro: nothing is granted, charged or sent.
 */

export interface PracticeContext {
  readonly subjectKey: string;
  readonly subjectLabel: string;
  readonly boardCode: string;
  readonly qualificationName: string;
  readonly topicId: string;
  readonly topicName: string;
  readonly subtopics: readonly { readonly id: string; readonly slug: string; readonly name: string }[];
  /** The topic workspace's Questions view (the default way back). */
  readonly questionsHref: string;
  /** The topic workspace's Notes view for a subtopic slug. */
  readonly notesHref: Readonly<Record<string, string>>;
  /** Sample paper links by question id (where the question is filed). */
  readonly paperHref: Readonly<Record<string, string>>;
  /** The subject's videos that explain topical questions (1B.6), mapped by question id. */
  readonly videos?: readonly VideoResource[];
}

export interface PracticeWorkspaceProps {
  readonly context: PracticeContext;
  readonly questions: readonly TopicQuestion[];
  readonly stimuli: readonly QuestionStimulus[];
  readonly summaries: readonly QuestionSummary[];
}

type Tool = "none" | "pen" | "highlighter" | "eraser";
const TOOLS: readonly Tool[] = ["none", "pen", "highlighter", "eraser"];

/** Saves a change to a set, stamped now (kept out of render for the React Compiler). */
function touch(session: PracticeSession, change: Partial<Pick<PracticeSession, "index" | "layout" | "status">>) {
  saveSession({ ...session, ...change, updatedAt: Date.now() });
}

function stateOf(attempt: QuestionAttempt | undefined): { key: string; label: string } {
  if (!attempt) return { key: "new", label: "not started" };
  if (attempt.score !== null) return { key: attempt.score >= attempt.max ? "full" : "part", label: `marked ${attempt.score} of ${attempt.max}` };
  if (attempt.reviewed) return { key: "review", label: "reviewing" };
  if (attempted(attempt)) return { key: "answered", label: "answered" };
  if (attempt.skipped) return { key: "skipped", label: "skipped" };
  return { key: "new", label: "not started" };
}

export function PracticeWorkspace({ context, questions, stimuli, summaries }: PracticeWorkspaceProps) {
  const params = useSearchParams();
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const { accessState } = useLearner();
  const { owner } = useMcqOwner();
  const hydrated = useHydrated();
  const prefs = useStudyPrefs();
  const ctx = usePracticeContext(owner, context.topicId);
  const sessions = useOwnedRecords(practiceRecords, owner);
  const sessionId = params.get("session");
  const session = sessionId ? (sessions.find((entry) => entry.id === sessionId) ?? null) : null;
  const from = safeReturnPath(params.get("from")) ?? context.questionsHref;
  const allowed = canPractise(accessState);
  const byId = useMemo(() => new Map(questions.map((q) => [q.id, q] as const)), [questions]);
  const subFromParam = params.get("sub");
  const sub = context.subtopics.find((entry) => entry.slug === subFromParam || entry.id === subFromParam) ?? null;

  // A new set from the URL's filters, created once and then reopened by its id.
  const created = useRef(false);
  const planned = useMemo(() => applyFilters(summaries, parseFilters(params, sub?.id ?? null), ctx), [summaries, params, sub, ctx]);
  useEffect(() => {
    if (!hydrated || !allowed || sessionId || created.current || !planned.length) return;
    created.current = true;
    const filterLabel = [sub?.name, params.get("type") || params.get("paper") || params.get("series") || params.get("diff") || params.get("status") ? "filtered" : null]
      .filter(Boolean)
      .join(" · ");
    const next = createSession({
      owner,
      subjectKey: context.subjectKey,
      topicId: context.topicId,
      version: questions[0]?.version ?? "sample-1",
      title: `${context.topicName} questions`,
      label: `${filterLabel ? `${filterLabel} · ` : ""}${planned.length} question${planned.length === 1 ? "" : "s"} · ${context.subjectLabel}`,
      path: `${pathname}?${params.toString()}`,
      questions: planned.map((q) => ({ id: q.id, marks: q.marks })),
      startAt: params.get("q"),
      layout: prefs.practiceLayout,
    });
    saveSession(next);
    router.replace(withSessionParam(`${pathname}?${params.toString()}`, next.id), { scroll: false });
  }, [hydrated, allowed, sessionId, planned, owner, context, questions, pathname, params, prefs.practiceLayout, router, sub]);

  if (!hydrated) return <ContentSkeleton label="Opening your questions" />;
  if (!allowed) return <Gate context={context} from={from} access={accessState} sessions={ctx.sessions} />;
  if (!sessionId) {
    return planned.length ? (
      <ContentSkeleton label="Starting your questions" />
    ) : (
      <Empty from={from} title="No questions match these filters" text="Go back to the topic and change the filters to start a set." />
    );
  }
  if (!session) {
    return (
      <Empty
        from={from}
        title="This set isn't in this tab any more"
        text="Practice sets are kept in this browser tab only, so closing the tab clears them. Start a new set from the topic."
      />
    );
  }
  return <Workspace key={session.id} session={session} context={context} byId={byId} stimuli={stimuli} from={from} saved={ctx.saved} />;
}

function Empty({ from, title, text }: { from: string; title: string; text: string }) {
  return (
    <div className="lpw-state">
      <h1 className="lgate__title">{title}</h1>
      <p>{text}</p>
      <Link className="btn btn--primary btn--md" href={from}>
        <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
        {returnLabel(from)}
      </Link>
    </div>
  );
}

function Gate({ context, from, access, sessions }: { context: PracticeContext; from: string; access: string; sessions: readonly PracticeSession[] }) {
  const benefit = PRO_BENEFITS.find((entry) => entry.id === "topical-questions")!;
  const done = sessions.reduce((sum, session) => sum + sessionProgress(session).attempted, 0);
  return (
    <div className="lpw-state">
      <p className="lpw-state__lock">
        <Lock width={18} height={18} strokeWidth={2} aria-hidden="true" />
        {planTag("topic-questions")}
      </p>
      <h1 className="lgate__title">{benefit.title}</h1>
      <p>{benefit.summary}</p>
      <p>
        {access === "expired"
          ? `Your sample ${STUDENT_PLAN} has ended, so new answers are paused. ${done ? `The ${done} question${done === 1 ? "" : "s"} you answered in ${context.topicName} stay in this tab.` : "Anything you answered stays in this tab."}`
          : `${benefit.open} They're part of ${planPhrase("topic-questions")}. Whether Free students can try some questions first is not decided.`}
      </p>
      <div className="ph__ctas">
        <Link className="btn btn--primary btn--md" href={planCta("topic-questions").href}>
          {planCta("topic-questions").label}
        </Link>
        <Link className="btn btn--neutral btn--md" href={from}>
          {returnLabel(from)}
        </Link>
      </div>
      <p className="lpw-state__note">Prototype: the plan here is a sample state. Nothing is granted, charged or sent.</p>
    </div>
  );
}

function Workspace({
  session,
  context,
  byId,
  stimuli,
  from,
  saved,
}: {
  session: PracticeSession;
  context: PracticeContext;
  byId: ReadonlyMap<string, TopicQuestion>;
  stimuli: readonly QuestionStimulus[];
  from: string;
  saved: ReadonlySet<string>;
}) {
  const { owner } = useMcqOwner();
  const pathname = usePathname() ?? "";
  const videoMap = useMemo(() => questionVideos(context.videos ?? []), [context.videos]);
  const [tool, setTool] = useState<Tool>("none");
  const [activeInk, setActiveInk] = useState<string | null>(null);
  const [navOpen, setNavOpen] = useState(true);
  const [schemes, setSchemes] = useState<ReadonlyMap<string, QuestionScheme>>(new Map());
  const [schemeErrors, setSchemeErrors] = useState<ReadonlySet<string>>(new Set());
  const loading = useRef(new Set<string>());
  const mainRef = useRef<HTMLDivElement>(null);
  const ids = session.questionIds.filter((id) => byId.has(id));
  const index = Math.min(session.index, Math.max(0, ids.length - 1));
  const layout = session.layout;
  const settings: ToolSettings = { tool: tool === "none" ? null : tool, color: tool === "highlighter" ? "yellow" : "blue", width: 1 };
  const ink = useAnnotations(activeInk ?? "topicq/none");
  const progress = sessionProgress(session);
  const radio = useRadioGroup({ values: TOOLS, value: tool, onChange: setTool });

  const latest = () => practiceRecords.get(owner, session.id) ?? session;
  const mutate = useCallback(
    (questionId: string, change: (attempt: QuestionAttempt) => QuestionAttempt) => saveSession(updateAttempt(practiceRecords.get(owner, session.id) ?? session, questionId, change)),
    [owner, session],
  );
  const goTo = (next: number, focus = true) => {
    const clamped = Math.max(0, Math.min(ids.length - 1, next));
    touch(latest(), { index: clamped });
    if (!focus) return;
    requestAnimationFrame(() => {
      const heading = document.getElementById(`pq-${clamped + 1}`);
      if (layout === "continuous") heading?.closest("article")?.scrollIntoView({ block: "start" });
      else mainRef.current?.scrollTo({ top: 0 });
      heading?.focus({ preventScroll: layout !== "continuous" });
    });
  };
  const setLayout = (next: "focus" | "continuous") => {
    setStudyPrefs({ practiceLayout: next });
    touch(latest(), { layout: next });
  };

  const loadScheme = useCallback(
    (questionId: string) => {
      const q = byId.get(questionId);
      if (!q || loading.current.has(questionId)) return;
      loading.current.add(questionId);
      setSchemeErrors((prev) => {
        const next = new Set(prev);
        next.delete(questionId);
        return next;
      });
      import("@/data/learning/schemes")
        .then((module) => module.loadSchemes([questionId], { [questionId]: q.parts.reduce((sum, part) => sum + part.marks, 0) }))
        .then((map) => setSchemes((prev) => new Map([...prev, ...map])))
        .catch(() => setSchemeErrors((prev) => new Set(prev).add(questionId)))
        .finally(() => loading.current.delete(questionId));
    },
    [byId],
  );

  // Reopening a set: schemes for answers already under review.
  useEffect(() => {
    for (const id of ids) if (session.attempts[id]?.reviewed && !schemes.has(id)) loadScheme(id);
  }, [ids, session.attempts, schemes, loadScheme]);

  // Multiple-choice parts are marked by the key as soon as it is available.
  useEffect(() => {
    for (const id of ids) {
      const q = byId.get(id);
      const attempt = session.attempts[id];
      const scheme = schemes.get(id);
      if (q?.marking === "auto" && attempt?.reviewed && attempt.score === null && scheme) {
        const { score } = questionScore(q, scheme, {}, attempt.answers);
        mutate(id, (a) => ({ ...a, score }));
      }
    }
  }, [ids, byId, session.attempts, schemes, mutate]);

  // Annotation shortcuts mirror the reader: Escape returns to the pointer.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && tool !== "none" && !document.querySelector('[role="dialog"]')) setTool("none");
    };
    window.addEventListener("keydown", onKey);
    const flush = () => annotationStore.flush();
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pagehide", flush);
    };
  }, [tool]);

  const finished = session.status === "finished";
  const shown = layout === "focus" ? ids.slice(index, index + 1) : ids;

  // The study assistant (1B.7) follows the question it was asked about, or the current one.
  const [assistFor, setAssistFor] = useState<{ id: string; part: string | null } | null>(null);
  const assistId = assistFor && byId.has(assistFor.id) ? assistFor.id : ids[index];
  const assistSession = (id: string | undefined, part: string | null) => {
    const q = id ? byId.get(id) : undefined;
    const attempt = id ? session.attempts[id] : undefined;
    if (!q || !attempt || !id) return null;
    const position = ids.indexOf(id);
    const subSlug = context.subtopics.find((entry) => entry.id === q.topic.subtopicId)?.slug ?? "";
    const built = practiceAssistantSession({
      subjectKey: context.subjectKey,
      syllabusVersion: q.syllabusVersion,
      topicName: context.topicName,
      question: q,
      number: position + 1,
      attempt,
      scheme: schemes.get(id) ?? null,
      feedbackPart: part,
      links: { note: context.notesHref[subSlug] ?? undefined, questions: context.questionsHref },
    });
    // The assistant's buttons act on this page (built here, not passed through the builder).
    const controls: AssistSession["controls"] = attempt.reviewed
      ? {
          "open-scheme": {
            label: "Compare with mark scheme",
            run: () => {
              const panel = document.getElementById(`pq-${position + 1}-ps`);
              panel?.scrollIntoView({ block: "start" });
              panel?.querySelector<HTMLElement>("h3, h4, [tabindex='-1']")?.focus({ preventScroll: true });
            },
          },
          "try-again": {
            label: "Try again",
            run: () => {
              mutate(id, (a) => retry(a));
              setAssistFor({ id, part: null });
            },
          },
        }
      : {
          "review-answer": {
            label: q.marking === "auto" ? "Check answer" : "Review answer",
            run: () => {
              mutate(id, (a) => ({ ...a, reviewed: true, skipped: false }));
              loadScheme(id);
            },
          },
        };
    return { ...built, controls };
  };
  const assistant = assistSession(assistId, assistFor && assistFor.id === assistId ? assistFor.part : null);
  const askAbout = (id: string, action: "hint" | "guided" | "explain-mistake" | null, part: string | null = null) => {
    setAssistFor({ id, part });
    if (!part && action === null) return openAssistant();
    const next = assistSession(id, part);
    if (!next) return;
    if (action) openAssistant(next.context.key, { action, text: ACTIONS[action].label });
    else openAssistant();
  };

  const questionProps = (id: string, position: number) => {
    const q = byId.get(id)!;
    const mapped = videoMap.get(id);
    const videoTo = mapped ? videoHref(mapped.video, mapped.chapterId) : null;
    const attempt = session.attempts[id]!;
    const stimulus = q.stimulusId ? (stimuli.find((s) => s.id === q.stimulusId) ?? null) : null;
    const subSlug = context.subtopics.find((entry) => entry.id === q.topic.subtopicId)?.slug ?? "";
    return {
      sessionId: session.id,
      question: q,
      stimulus,
      number: position + 1,
      attempt,
      scheme: schemes.get(id) ?? null,
      schemeError: schemeErrors.has(id),
      settings,
      saved: saved.has(id),
      sourceHref: context.paperHref[id] ?? null,
      reviseHref: context.notesHref[subSlug] ?? null,
      // The score never changes: the video opens over the set, which keeps every answer.
      watch:
        mapped && videoTo
          ? { video: mapped.video, chapterId: mapped.chapterId, href: videoTo, from: `${pathname}?session=${encodeURIComponent(session.id)}&q=${encodeURIComponent(id)}` }
          : null,
      hasNext: position < ids.length - 1,
      assist: {
        guided: GUIDED_QUESTION_IDS.includes(id),
        feedbackParts: q.parts.filter((part) => hasFeedbackSamples(id, part.id)).map((part) => part.id),
        onAsk: (action: "hint" | "guided" | "explain-mistake" | null) => askAbout(id, action),
        onFeedback: (partId: string) => {
          if (!schemes.has(id)) loadScheme(id);
          askAbout(id, null, partId);
        },
      },
      onActivateInk: setActiveInk,
      onSetTool: (next: ToolSettings["tool"]) => setTool(next === "pen" || next === "eraser" || next === "highlighter" ? next : "none"),
      onAnswer: (partId: string, answer: { text?: string; choice?: string }) =>
        mutate(id, (a) => ({ ...a, skipped: false, answers: { ...a.answers, [partId]: answer } })),
      onRough: (text: string) => mutate(id, (a) => ({ ...a, rough: text })),
      onToggleSave: () =>
        q.source.kind === "mcq-bank"
          ? toggleSavedQuestion({
              owner,
              questionId: id,
              subjectKey: context.subjectKey,
              topicId: context.topicId,
              title: `Question ${q.source.number} · ${q.source.identifier}`,
              boardCode: context.boardCode,
              context: `${context.qualificationName} · ${context.subjectLabel}`,
            })
          : toggleSavedLearning({
              owner,
              kind: "topic-question",
              itemId: id,
              subjectKey: context.subjectKey,
              topicId: context.topicId,
              subtopicId: q.topic.subtopicId,
              title: `${context.topicName} · ${q.paper.name} question`,
              boardCode: context.boardCode,
              context: `${context.qualificationName} · ${context.subjectLabel}`,
              category: "Topical question",
              href: context.questionsHref,
            }),
      onFlag: () => mutate(id, (a) => ({ ...a, flagged: !a.flagged })),
      onSkip: () => {
        mutate(id, (a) => ({ ...a, skipped: true }));
        if (position < ids.length - 1) goTo(position + 1);
      },
      onReview: () => {
        mutate(id, (a) => ({ ...a, reviewed: true, skipped: false }));
        loadScheme(id);
      },
      onLoadScheme: () => loadScheme(id),
      onAward: (partId: string, pointIds: string[]) => mutate(id, (a) => ({ ...a, awarded: { ...a.awarded, [partId]: pointIds } })),
      onSaveMarks: (score: number) => mutate(id, (a) => ({ ...a, score: Math.min(score, a.max) })),
      onRetry: () => mutate(id, (a) => retry(a)),
      onNext: () => goTo(position + 1),
    };
  };

  return (
    <div className="lpw" data-layout={layout} data-nav={navOpen ? "" : undefined} data-annotate={tool !== "none" ? "" : undefined}>
      <header className="lpw__bar">
        <Link className="lpw__back" href={from}>
          <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
          <span className="lpw__back-text">{returnLabel(from)}</span>
        </Link>
        <div className="lpw__title">
          <h1>{session.title}</h1>
          <p>{session.label}</p>
        </div>
        <span className="lpw__count pc-tabular" aria-label={`Question ${index + 1} of ${ids.length}`}>
          {index + 1} / {ids.length}
        </span>
        <div className="lpw__tools">
          <div role="radiogroup" aria-label="Annotation tool" className="lpw__group">
            {TOOLS.map((value) => {
              const Icon = value === "none" ? MousePointer2 : value === "pen" ? PenLine : value === "highlighter" ? Highlighter : Eraser;
              const label = value === "none" ? "Select text (no drawing)" : value === "pen" ? "Pen" : value === "highlighter" ? "Highlighter" : "Eraser";
              return (
                <button key={value} type="button" className="mq-ibtn" {...radio(value)} aria-label={label} title={label} onClick={() => setTool(value)}>
                  <Icon width={18} height={18} strokeWidth={2} aria-hidden="true" />
                </button>
              );
            })}
          </div>
          <button type="button" className="mq-ibtn" aria-label="Undo" title="Undo" disabled={!activeInk || !ink.canUndo} onClick={() => activeInk && annotationStore.undo(activeInk)}>
            <Undo2 width={18} height={18} strokeWidth={2} aria-hidden="true" />
          </button>
          <button type="button" className="mq-ibtn" aria-label="Redo" title="Redo" disabled={!activeInk || !ink.canRedo} onClick={() => activeInk && annotationStore.redo(activeInk)}>
            <Redo2 width={18} height={18} strokeWidth={2} aria-hidden="true" />
          </button>
          <span className="lpw__sep" aria-hidden="true" />
          <div role="group" aria-label="View" className="lpw__group">
            <button type="button" className="mq-ibtn" aria-pressed={layout === "focus"} aria-label="One question at a time" title="One question at a time" onClick={() => setLayout("focus")}>
              <Square width={18} height={18} strokeWidth={2} aria-hidden="true" />
            </button>
            <button type="button" className="mq-ibtn" aria-pressed={layout === "continuous"} aria-label="All questions in a column" title="All questions in a column" onClick={() => setLayout("continuous")}>
              <Columns2 width={18} height={18} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
          <button type="button" className="mq-ibtn lpw__navbtn" aria-pressed={navOpen} aria-controls="lpw-nav" aria-label="Question list" title="Question list" onClick={() => setNavOpen(!navOpen)}>
            <ListOrdered width={18} height={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
        <div className="lpw__theme">
          <AssistantLauncher small label="Assistant" className="lpw__asst" />
          <ThemeToggle />
        </div>
      </header>

      <div className="lpw__body">
        <nav className="lpw__nav" id="lpw-nav" aria-label="Questions in this set">
          <ol>
            {ids.map((id, i) => {
              const attempt = session.attempts[id];
              const state = stateOf(attempt);
              return (
                <li key={id}>
                  <button type="button" className="lpw__q" aria-current={i === index ? "step" : undefined} data-state={state.key} onClick={() => goTo(i)}>
                    <span className="lpw__q-n pc-tabular" aria-hidden="true">{i + 1}</span>
                    <span className="sr-only">
                      Question {i + 1}, {state.label}
                      {attempt?.flagged ? ", flagged" : ""}
                    </span>
                    {attempt?.flagged ? <Flag className="lpw__q-flag" width={12} height={12} strokeWidth={2.4} aria-hidden="true" /> : null}
                  </button>
                </li>
              );
            })}
          </ol>
          <p className="lpw__nav-sum pc-tabular">
            {progress.attempted} of {progress.total} answered{progress.marked ? ` · ${progress.score} / ${progress.max} marked` : ""}
          </p>
        </nav>

        <div className="lpw__main" ref={mainRef}>
          <ProNotice />
          {finished ? <Summary session={session} from={from} onReopen={() => touch(latest(), { status: "in-progress" })} /> : null}
          {shown.map((id) => {
            const position = ids.indexOf(id);
            return <PracticeQuestion key={id} {...questionProps(id, position)} />;
          })}
          <div className="lpw__foot">
            {layout === "focus" ? (
              <button type="button" className="btn btn--neutral btn--sm" disabled={index === 0} onClick={() => goTo(index - 1)}>
                <ArrowLeft width={16} height={16} strokeWidth={2} aria-hidden="true" />
                Previous
              </button>
            ) : (
              <span />
            )}
            {layout === "focus" && index < ids.length - 1 ? (
              <button type="button" className="btn btn--neutral btn--sm" onClick={() => goTo(index + 1)}>
                Next
                <ArrowRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
              </button>
            ) : !finished ? (
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={() => {
                  touch(latest(), { status: "finished" });
                  mainRef.current?.scrollTo({ top: 0 });
                }}
              >
                Finish set
              </button>
            ) : null}
          </div>
        </div>
      </div>
      <AssistantHost session={assistant} />
    </div>
  );
}

function Summary({ session, from, onReopen }: { session: PracticeSession; from: string; onReopen: () => void }) {
  const progress = sessionProgress(session);
  const wrong = session.questionIds.filter((id) => {
    const a = session.attempts[id];
    return a && a.score !== null && a.score < a.max;
  }).length;
  const [path, query = ""] = session.href.split("?");
  const search = new URLSearchParams(query);
  search.delete("session");
  search.delete("q");
  search.set("status", "incorrect");
  const again = `${path}?${search.toString()}`;
  return (
    <section className="lpw-sum" aria-labelledby="lpw-sum-h">
      <h2 id="lpw-sum-h" tabIndex={-1}>
        Set finished
      </h2>
      <dl className="lpw-sum__facts">
        <div>
          <dt>Answered</dt>
          <dd className="pc-tabular">
            {progress.attempted} of {progress.total}
          </dd>
        </div>
        <div>
          <dt>Your marks</dt>
          <dd className="pc-tabular">{progress.marked ? `${progress.score} / ${progress.max}` : "Not marked yet"}</dd>
        </div>
        <div>
          <dt>Flagged</dt>
          <dd className="pc-tabular">{progress.flagged}</dd>
        </div>
      </dl>
      <p className="lpw-sum__note">Marks you gave yourself against the sample mark schemes: a guide for your revision, not a grade.</p>
      <div className="ph__ctas">
        {wrong ? (
          <Link className="btn btn--primary btn--sm" href={again}>
            Practise the {wrong} not yet right
          </Link>
        ) : null}
        <button type="button" className="btn btn--neutral btn--sm" onClick={onReopen}>
          Keep working on this set
        </button>
        <Link className="btn btn--neutral btn--sm" href={from}>
          {returnLabel(from)}
        </Link>
      </div>
    </section>
  );
}
