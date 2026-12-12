"use client";

import { planTag } from "@/data/learner-access";
import { Calculator } from "@/components/mcq/solver/calculator";
import { useFullscreen, useMedia } from "@/components/mcq/solver/use-solver-env";
import { ThemeToggle } from "@/components/header/theme-toggle";
import type { ToolSettings } from "@/components/workspace/annotations/annotation-layer";
import { annotationStore, useAnnotations } from "@/components/workspace/annotations/store";
import { ContentBlocks } from "@/components/learning/content/blocks";
import { AssistantHost, AssistantLauncher, openAssistant } from "@/components/workspace/assistant/assistant-host";
import { ACTIONS } from "@/lib/assistant/reply";
import { hasFeedbackSamples } from "@/lib/assistant/sample-index";
import type { TopicLinks as AssistTopicLinks } from "@/lib/assistant/samples/respond";
import type { SupportingMaterial } from "@/data/assessment/model";
import type { QuestionScheme, TopicQuestion } from "@/data/learning/model";
import {
  isExpired,
  isLocked,
  leavePage,
  markReviewed,
  moveTo,
  noteWarning,
  progressCounts,
  questionProgress,
  remainingMs,
  returnToPage,
  setAnswer,
  setInked,
  setRough,
  setView,
  timeUsedMs,
  toggleFlag,
  withAutoMarks,
  withSelfMark,
  type ExamAttempt,
  type ExamLayout,
} from "@/lib/assessment/attempt";
import { assessmentHomeHref, resultsHref as resultsHrefFor } from "@/lib/assessment/links";
import { autoMarksFrom, inFilter, isReviewFilter, lostMarks, provisionalText, summarise, type ReviewFilter } from "@/lib/assessment/results";
import { examSaveText, examStore } from "@/lib/assessment/store";
import { formatClock, spokenDuration } from "@/lib/mcq/attempt";
import { safeReturnPath } from "@/lib/pro-links";
import { ModalDialog, Skeleton, useRadioGroup } from "@papacambridge/ui";
import { Menu, MenuCheckboxItem, MenuItem, MenuLabel, MenuSeparator } from "@papacambridge/ui/menu";
import {
  ArrowLeft,
  Calculator as CalculatorIcon,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Eraser,
  Eye,
  EyeOff,
  FileText,
  Highlighter,
  Keyboard,
  ListOrdered,
  Maximize2,
  MessagesSquare,
  Minimize2,
  MoreHorizontal,
  MousePointer2,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  PenLine,
  Redo2,
  Rows3,
  Send,
  Square,
  Timer,
  Undo2,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useEffectEvent, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { ExamShortcutsDialog, LeaveDialog, SubmitReviewDialog, TimeUpDialog, type SubmitReview } from "./exam-dialogs";
import { ExamNavigator, type NavItem } from "./exam-navigator";
import { ExamQuestion, type ExamQuestionReview } from "./exam-question";
import { examAssistantSession } from "./review-assistant";
import type { ExamContent } from "./use-exam-content";

/*
 * The assessment workspace (Phase 1B.8B/C): one full-window screen for an attempt, on the MCQ
 * solver's shell (`.ws .mqw`: header, navigator column, main column, side panel, phone dock and
 * drawers) with the 1B.4 question layout inside. While the attempt is in progress it is the exam:
 * the whole paper or one question at a time over the same attempt, the navigator, the timer (it
 * never pauses in a timed exam), flags, rough work, annotation, the calculator where permitted and
 * the permitted materials. No hint, mark scheme, answer, video or assistant exists in this state.
 * Once submitted, the same screen is the review: read-only answers, the key's marks, the student's
 * own marking against each mark scheme, filters and the review actions.
 */

export interface ExamSettings {
  readonly calculator: boolean;
  readonly instructions: readonly string[];
  readonly materials: readonly SupportingMaterial[];
  readonly warnings: readonly number[];
}

export interface ReviewExtras {
  /** Resource actions for one question, with the workspace's assistant buttons (`assist`) among them. */
  readonly actionsFor: (question: TopicQuestion, index: number, attempt: ExamAttempt, assist: ReactNode) => ReactNode;
  readonly topicName: (topicId: string) => string;
}

/** What the review's study assistant needs from the page (1B.7, after submission only). */
export interface ExamAssist {
  readonly subjectKey: string;
  readonly syllabusVersion: string;
  readonly linksFor: (topicId: string) => AssistTopicLinks;
}

export interface ExamWorkspaceProps {
  readonly attempt: ExamAttempt;
  readonly content: Extract<ExamContent, { status: "ready" }>;
  readonly settings: ExamSettings;
  readonly subjectLabel: string;
  readonly review: ReviewExtras;
  /** The study assistant in the review (never during the exam), or null where it isn't offered. */
  readonly assist: ExamAssist | null;
}

type Tool = "none" | "pen" | "highlighter" | "eraser";
const TOOLS: readonly Tool[] = ["none", "pen", "highlighter", "eraser"];
const PROGRAMMATIC_MS = 900;

function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return el.isContentEditable || el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || Boolean(el.closest("[role='dialog'], [role='menu'], [role='listbox']"));
}

/** The minute-level phrase a screen reader hears (the visible clock changes every second). */
function spokenTime(ms: number): string {
  const minutes = Math.ceil(ms / 60_000);
  return ms <= 60_000 ? "less than a minute" : `${minutes} minutes`;
}

export function ExamWorkspace({ attempt, content, settings, subjectLabel, review: reviewExtras, assist }: ExamWorkspaceProps) {
  const router = useRouter();
  const params = useSearchParams();
  const pathname = usePathname() ?? "";
  const titleId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const wide = useMedia("(min-width: 1061px)");
  const fullscreen = useFullscreen();
  const reviewing = attempt.status === "submitted";
  const questions = attempt.questions;
  const total = questions.length;
  const current = Math.min(attempt.current, total - 1);
  // The review's assistant follows the question it was asked about (and the part, for feedback).
  const [assistFor, setAssistFor] = useState<{ index: number; part: string | null } | null>(null);
  const layout: ExamLayout = attempt.layout;
  const resultsHref = resultsHrefFor(attempt) ?? "/learn";
  const home = safeReturnPath(attempt.from) ?? assessmentHomeHref(attempt) ?? "/learn";

  const update = useCallback((change: (a: ExamAttempt) => ExamAttempt) => examStore.update(attempt.id, change), [attempt.id]);
  const mark = useCallback((change: (a: ExamAttempt) => ExamAttempt) => examStore.mark(attempt.id, change), [attempt.id]);
  const keep = (change: (a: ExamAttempt, now: number) => ExamAttempt) => (reviewing ? mark((a) => change(a, Date.now())) : update((a) => change(a, Date.now())));

  /* ---------- Clock ---------- */

  const [now, setNow] = useState(() => Date.now());
  const locked = isLocked(attempt, now);
  const timedExam = attempt.timer.limitMs !== null;
  const noun = attempt.assessment.type === "mock" ? "exam" : "test";
  const remaining = remainingMs(attempt.timer, now) ?? 0;
  const used = timeUsedMs(attempt, now);
  const lowTime = timedExam && !reviewing && remaining <= 5 * 60_000;
  const [toast, setToast] = useState<string | null>(null);
  const [announce, setAnnounce] = useState("");
  const [timeUp, setTimeUp] = useState(false);

  const tick = useEffectEvent(() => {
    const t = Date.now();
    setNow(t);
    const stored = examStore.find(attempt.id);
    if (!stored || stored.status !== "in-progress") return;
    if (isExpired(stored, t)) {
      examStore.submit(stored.id, "time");
      annotationStore.flush();
      setTimeUp(true);
      setAnnounce("Time is up. Your answers have been submitted.");
      return;
    }
    if (stored.timer.limitMs === null) return;
    const left = remainingMs(stored.timer, t) ?? 0;
    const passed = settings.warnings.filter((seconds) => left <= seconds * 1000 && !stored.timer.warned.includes(seconds));
    if (passed.length) {
      update((a) => passed.reduce((acc, seconds) => noteWarning(acc, seconds, t), a));
      const smallest = Math.min(...passed);
      const text = smallest >= 120 ? `${Math.round(smallest / 60)} minutes left` : smallest >= 60 ? "1 minute left" : `${smallest} seconds left`;
      setToast(text);
      setAnnounce(text);
    }
  });

  useEffect(() => {
    if (reviewing) return;
    // The first tick at once (an exam that ran out while the page was closed submits now), then every second.
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [reviewing]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  // Untimed tests stop counting while the page is closed; a timed exam never pauses.
  useEffect(() => {
    if (reviewing) return;
    update((a) => returnToPage(a, Date.now()));
    const onHide = () => {
      update((a) => leavePage(a, Date.now()));
      annotationStore.flush();
    };
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) update((a) => returnToPage(a, Date.now()));
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") annotationStore.flush();
    };
    window.addEventListener("pagehide", onHide);
    window.addEventListener("pageshow", onShow);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", onHide);
      window.removeEventListener("pageshow", onShow);
      document.removeEventListener("visibilitychange", onVisibility);
      update((a) => leavePage(a, Date.now()));
      annotationStore.flush();
    };
  }, [reviewing, update]);

  /* ---------- Review: marking sources ---------- */

  const [schemes, setSchemes] = useState<ReadonlyMap<string, QuestionScheme> | null>(null);
  const [schemeError, setSchemeError] = useState(false);
  const [schemeRound, setSchemeRound] = useState(0);
  useEffect(() => {
    if (!reviewing) return;
    let live = true;
    import("@/data/learning/schemes")
      .then((module) => module.loadSchemes(questions.map((q) => q.id), Object.fromEntries(questions.map((q) => [q.id, q.marks]))))
      .then((map) => {
        if (!live) return;
        setSchemes(map);
        setSchemeError(false);
        const stored = examStore.find(attempt.id);
        if (stored && !stored.auto) {
          const auto = autoMarksFrom(stored, map);
          if (auto) mark((a) => withAutoMarks(a, auto, Date.now()));
        }
      })
      .catch(() => live && setSchemeError(true));
    return () => {
      live = false;
    };
  }, [reviewing, questions, attempt.id, mark, schemeRound]);

  const summary = useMemo(() => (reviewing ? summarise(attempt, attempt.submittedAt ?? attempt.updatedAt) : null), [reviewing, attempt]);
  const filterParam = params.get("filter");
  const reviewFilter: ReviewFilter = isReviewFilter(filterParam) ? filterParam : "all";
  const setReviewFilter = (filter: ReviewFilter) => {
    const next = new URLSearchParams(params.toString());
    if (filter === "all") next.delete("filter");
    else next.set("filter", filter);
    next.delete("q");
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    const first = summary?.rows.findIndex((row) => inFilter(row, filter)) ?? -1;
    if (first >= 0) go(first);
  };

  /* ---------- Navigation ---------- */

  const programmatic = useRef(0);
  const scrollToQuestion = (index: number, focus: boolean) => {
    programmatic.current = Date.now();
    requestAnimationFrame(() => {
      const heading = document.getElementById(`xq-${index + 1}`);
      if (layout === "paper") heading?.closest("article")?.scrollIntoView({ block: "start" });
      else mainRef.current?.scrollTo({ top: 0 });
      if (focus) heading?.focus({ preventScroll: true });
    });
  };
  const go = (index: number, focus = true) => {
    const target = Math.max(0, Math.min(total - 1, index));
    keep((a, t) => moveTo(a, target, t));
    if (reviewing) mark((a) => markReviewed(a, questions[target]!.id, Date.now()));
    scrollToQuestion(target, focus);
    setNavDrawer(false);
  };
  const setLayout = (next: ExamLayout) => {
    keep((a, t) => setView(a, { layout: next }, t));
    programmatic.current = Date.now();
    requestAnimationFrame(() => {
      const heading = document.getElementById(`xq-${current + 1}`);
      if (next === "paper") heading?.closest("article")?.scrollIntoView({ block: "start" });
      else mainRef.current?.scrollTo({ top: 0 });
    });
  };

  // Opening with ?q=: that question, once.
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    const q = Number(params.get("q"));
    const target = Number.isInteger(q) && q >= 1 && q <= total ? q - 1 : current;
    if (target !== current) keep((a, t) => moveTo(a, target, t));
    if (reviewing) mark((a) => markReviewed(a, questions[target]!.id, Date.now()));
    scrollToQuestion(target, false);
    // Runs once on open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // In the whole-paper view the current question follows the scroll (the first one in the reading band).
  useEffect(() => {
    const main = mainRef.current;
    if (layout !== "paper" || !main || typeof IntersectionObserver !== "function") return;
    const visible = new Map<number, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const index = Number((entry.target as HTMLElement).dataset.index);
          if (entry.isIntersecting) visible.set(index, entry.boundingClientRect.top);
          else visible.delete(index);
        }
        if (Date.now() - programmatic.current < PROGRAMMATIC_MS || !visible.size) return;
        const top = [...visible.entries()].sort((a, b) => a[1] - b[1])[0]![0];
        const stored = examStore.find(attempt.id);
        if (stored && stored.current !== top) (stored.status === "submitted" ? examStore.mark : examStore.update)(attempt.id, (a) => moveTo(a, top, Date.now()));
      },
      // The same reading band as the MCQ solver: a question's last lines at the top don't keep it current.
      { root: main, rootMargin: "-20% 0px -55% 0px" },
    );
    main.querySelectorAll("article[data-index]").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [layout, attempt.id, reviewFilter]);

  /* ---------- Panels, tools and dialogs ---------- */

  const [navOpen, setNavOpen] = useState(true);
  const [navDrawer, setNavDrawer] = useState(false);
  const hasMaterials = settings.materials.length > 0;
  const [panel, setPanel] = useState<"info" | "materials" | null>(null);
  const [sideDrawer, setSideDrawer] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const [annotate, setAnnotate] = useState(false);
  const [tool, setTool] = useState<Tool>("none");
  const [activeInk, setActiveInk] = useState<string | null>(null);
  const ink = useAnnotations(activeInk ?? "exam/none");
  const toolRadio = useRadioGroup({ values: TOOLS, value: tool, onChange: setTool });
  const [submitOpen, setSubmitOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const toolSettings: ToolSettings = {
    tool: reviewing || locked || !annotate || tool === "none" ? null : tool,
    color: tool === "highlighter" ? "yellow" : "blue",
    width: 1,
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    else void rootRef.current?.requestFullscreen?.().catch(() => {});
  };

  const submitNow = () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    annotationStore.flush();
    const after = examStore.submit(attempt.id, "manual");
    if (after?.status === "submitted") router.push(resultsHref);
    else {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const counts = progressCounts(attempt);
  const progressOf = (index: number) => questionProgress(attempt, questions[index]!);
  const submitReview: SubmitReview = {
    counts,
    unanswered: questions.flatMap((q, i) => (questionProgress(attempt, q) === "unanswered" ? [i + 1] : [])),
    partial: questions.flatMap((q, i) => (questionProgress(attempt, q) === "partial" ? [i + 1] : [])),
    flagged: questions.flatMap((q, i) => (attempt.flags.includes(q.id) ? [i + 1] : [])),
    timeText: formatClock(timedExam ? remaining : used),
    timed: timedExam,
  };

  // Shortcuts only when the student isn't typing (answers, rough work, maths) and no dialog is open.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) return;
      const key = event.key.toLowerCase();
      if (key === "escape" && tool !== "none") return setTool("none");
      if (key === "n") return (event.preventDefault(), go(current + 1));
      if (key === "p") return (event.preventDefault(), go(current - 1));
      if (key === "v") return (event.preventDefault(), setLayout(layout === "paper" ? "single" : "paper"));
      if (key === "?") return (event.preventDefault(), setShortcutsOpen(true));
      if (reviewing || locked) return;
      if (key === "u") {
        const target = questions.findIndex((q, i) => i > current && questionProgress(attempt, q) === "unanswered");
        const wrap = target >= 0 ? target : questions.findIndex((q) => questionProgress(attempt, q) === "unanswered");
        if (wrap >= 0) {
          event.preventDefault();
          go(wrap);
        }
      }
      if (key === "f") {
        event.preventDefault();
        update((a) => toggleFlag(a, questions[current]!.id, Date.now()));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  /* ---------- Rendering ---------- */

  const rows = summary?.rows ?? null;
  const navItems: NavItem[] = questions.map((q, i) => ({
    id: q.id,
    progress: progressOf(i),
    flagged: attempt.flags.includes(q.id),
    row: rows?.[i] ?? null,
    reviewed: attempt.reviewed.includes(q.id),
  }));
  const navigator = (
    <ExamNavigator items={navItems} current={current} review={reviewing} reviewFilter={reviewFilter} onReviewFilter={setReviewFilter} onGo={(i) => go(i)} />
  );

  const shownIndexes = layout === "single" ? [current] : questions.map((_, i) => i).filter((i) => !rows || inFilter(rows[i]!, reviewFilter));
  const firstOfStimulus = new Map<string, number>();
  questions.forEach((q, i) => {
    if (q.stimulusId && !firstOfStimulus.has(q.stimulusId) && shownIndexes.includes(i)) firstOfStimulus.set(q.stimulusId, i);
  });

  /** A question's answers and marking as a 1B.4 practice record (for the mark panel and the assistant). */
  const markingFor = (index: number, question: TopicQuestion) => {
    const self = attempt.self[question.id];
    const autoMark = attempt.auto?.[question.id];
    const unanswered = rows?.[index]?.state === "unanswered";
    return {
      answers: attempt.answers[question.id] ?? {},
      reviewed: true,
      awarded: self?.awarded ?? {},
      score: question.marking === "auto" ? (autoMark?.score ?? null) : unanswered ? 0 : (self?.score ?? null),
      max: question.parts.reduce((sum, part) => sum + part.marks, 0),
      flagged: attempt.flags.includes(question.id),
      skipped: false,
      rough: attempt.rough[question.id] ?? "",
      history: [],
      updatedAt: attempt.updatedAt,
    };
  };

  /* ---------- Review: the study assistant (follows the question it was asked about) ---------- */

  const assistIndex = assistFor && assistFor.index < total ? assistFor.index : current;
  const assistQuestion = reviewing && assist ? content.questions.get(questions[assistIndex]?.id ?? "") : undefined;
  const sessionFor = (index: number, part: string | null) => {
    const question = content.questions.get(questions[index]?.id ?? "");
    if (!reviewing || !assist || !question || content.changed.has(question.id)) return null;
    return examAssistantSession({
      attempt,
      subjectKey: assist.subjectKey,
      syllabusVersion: assist.syllabusVersion,
      topicName: reviewExtras.topicName(question.topicId),
      question,
      number: index + 1,
      marking: markingFor(index, question),
      scheme: schemes?.get(question.id) ?? null,
      feedbackPart: part,
      links: assist.linksFor(question.topicId),
    });
  };
  const assistSession = assistQuestion ? sessionFor(assistIndex, assistFor && assistFor.index === assistIndex ? assistFor.part : null) : null;
  const askAbout = (index: number, action: "explain-mistake" | "method" | null, part: string | null = null) => {
    setAssistFor({ index, part });
    const next = sessionFor(index, part);
    if (!next) return;
    if (action) openAssistant(next.context.key, { action, text: ACTIONS[action].label });
    else openAssistant();
  };
  const assistButtons = (index: number, question: TopicQuestion): ReactNode => {
    if (!assist || !rows) return null;
    const row = rows[index]!;
    const feedbackParts = question.parts.filter((part) => part.response !== "choice" && hasFeedbackSamples(question.id, part.id));
    const explain = lostMarks(row);
    return (
      <>
        {explain || row.progress === "unanswered" ? (
          <button type="button" className="mq-textbtn" onClick={() => askAbout(index, explain ? "explain-mistake" : "method")}>
            <MessagesSquare width={16} height={16} strokeWidth={2} aria-hidden="true" />
            {explain ? ACTIONS["explain-mistake"].label : ACTIONS.method.label}
            <span className="sr-only"> (question {index + 1})</span>
            <span className="tag tag--accent">{planTag("study-assistant")}</span>
          </button>
        ) : null}
        {feedbackParts.map((part) => (
          <button key={part.id} type="button" className="mq-textbtn" onClick={() => askAbout(index, null, part.id)}>
            <MessagesSquare width={16} height={16} strokeWidth={2} aria-hidden="true" />
            Sample answer feedback{question.parts.length > 1 ? ` (part ${(part.label ?? part.id).replace(/[()]/g, "")})` : ""}
            <span className="sr-only"> (question {index + 1})</span>
            <span className="tag tag--accent">{planTag("study-assistant")}</span>
          </button>
        ))}
      </>
    );
  };

  const reviewFor = (index: number, question: TopicQuestion): ExamQuestionReview | null => {
    if (!reviewing || !rows) return null;
    const row = rows[index]!;
    return {
      row,
      scheme: schemes?.get(question.id) ?? null,
      schemeError,
      onLoadScheme: () => setSchemeRound((n) => n + 1),
      marking: markingFor(index, question),
      onAward: (partId, pointIds) =>
        mark((a) => withSelfMark(a, question.id, { awarded: { ...(a.self[question.id]?.awarded ?? {}), [partId]: pointIds }, score: null }, Date.now())),
      onSaveMarks: (value) => mark((a) => withSelfMark(a, question.id, { awarded: a.self[question.id]?.awarded ?? {}, score: value }, Date.now())),
      onChangeMarks: () => mark((a) => withSelfMark(a, question.id, { awarded: a.self[question.id]?.awarded ?? {}, score: null }, Date.now())),
      onNext: index < total - 1 ? () => go(index + 1) : null,
      topicName: reviewExtras.topicName(question.topicId),
      actions: reviewExtras.actionsFor(question, index, attempt, assistButtons(index, question)),
    };
  };

  const questionView = (index: number) => {
    const ref = questions[index]!;
    const question = content.questions.get(ref.id);
    if (!question || content.changed.has(ref.id)) {
      return (
        <article key={ref.id} className="lpq xq xq--gone" data-index={index} aria-labelledby={`xq-${index + 1}`}>
          <h2 id={`xq-${index + 1}`} tabIndex={-1}>
            Question {index + 1}
          </h2>
          <p>This question has changed since the attempt began, so it can&rsquo;t be shown as you saw it. Its marks stay as they were.</p>
        </article>
      );
    }
    const stimulus = question.stimulusId ? (content.stimuli.get(question.stimulusId) ?? null) : null;
    return (
      <ExamQuestion
        key={ref.id}
        attemptId={attempt.id}
        question={question}
        stimulus={stimulus}
        showStimulus={layout === "single" || (question.stimulusId ? firstOfStimulus.get(question.stimulusId) === index : false)}
        number={index + 1}
        answers={attempt.answers[ref.id] ?? {}}
        rough={attempt.rough[ref.id] ?? ""}
        flagged={attempt.flags.includes(ref.id)}
        locked={locked}
        settings={toolSettings}
        onActivateInk={setActiveInk}
        onSetTool={(next) => {
          setAnnotate(true);
          setTool(next === "pen" || next === "eraser" || next === "highlighter" ? next : "none");
        }}
        onAnswer={(partId, answer) => update((a) => setAnswer(a, ref.id, partId, answer, Date.now()))}
        onInk={(partId, has) => update((a) => setInked(a, ref.id, partId, has, Date.now()))}
        onRough={(text) => update((a) => setRough(a, ref.id, text, Date.now()))}
        onFlag={() => update((a) => toggleFlag(a, ref.id, Date.now()))}
        review={reviewFor(index, question)}
      />
    );
  };

  const saveText = examSaveText(examStore.blocked());
  const timerText = timedExam ? formatClock(remaining) : formatClock(used);
  const timerLabel = timedExam ? `Time left: ${spokenTime(remaining)}` : `Time so far: ${spokenDuration(Math.floor(used / 60_000) * 60_000)}`;
  const timer = reviewing ? null : attempt.timerHidden ? (
    <button type="button" className="mqw-timer xtimer xtimer--hidden" onClick={() => keep((a, t) => setView(a, { timerHidden: false }, t))} aria-label="Show the timer (it is still running)">
      <Eye width={16} height={16} strokeWidth={2} aria-hidden="true" />
      <span className="xtimer__hide-text">Timer hidden</span>
    </button>
  ) : (
    <div className="xtimer-wrap">
      <div className="mqw-timer xtimer" data-low={lowTime ? "" : undefined} role="timer" aria-label={timerLabel}>
        <Timer width={16} height={16} strokeWidth={2} aria-hidden="true" />
        <span aria-hidden="true">{timerText}</span>
        <span className="xtimer__k" aria-hidden="true">
          {timedExam ? "left" : "so far"}
        </span>
      </div>
      <button type="button" className="ws-ibtn xtimer__toggle" onClick={() => keep((a, t) => setView(a, { timerHidden: true }, t))} aria-label="Hide the timer (it keeps running)" title="Hide timer">
        <EyeOff width={16} height={16} strokeWidth={2} aria-hidden="true" />
      </button>
    </div>
  );

  const info = (
    <div className="xinfo">
      <h2 className="xinfo__h">Instructions</h2>
      <ul className="xinfo__list">
        {settings.instructions.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <p className="xinfo__note">{settings.calculator ? "A calculator is allowed: use the on-screen one or your own." : "No calculator for this paper."}</p>
      <p className="xinfo__note">
        {timedExam
          ? "The timer keeps running if you leave or close the page, as in an exam room. Browser timing is a practice aid, not secure exam timing."
          : "Untimed: take as long as you need. The clock only counts while this page is open."}
      </p>
      <p className="xinfo__note">{saveText}.</p>
    </div>
  );
  const materials = hasMaterials ? (
    <div className="xinfo">
      {settings.materials.map((material) => (
        <section key={material.id} className="xmat" aria-labelledby={`xmat-${material.id}`}>
          <h2 className="xinfo__h" id={`xmat-${material.id}`}>
            {material.title}
          </h2>
          <p className="xinfo__note">{material.note}</p>
          <div className="lc xmat__body">
            <ContentBlocks blocks={material.blocks} headingLevel={3} />
          </div>
        </section>
      ))}
    </div>
  ) : null;
  const panelBody = panel === "materials" && materials ? materials : info;

  const moreMenu = (
    <Menu
      trigger={
        <button type="button" className="ws-hbtn mqw-more" aria-label="More options" title="More options">
          <MoreHorizontal width={18} height={18} strokeWidth={2} aria-hidden="true" />
        </button>
      }
    >
      <MenuLabel>View</MenuLabel>
      <MenuCheckboxItem checked={layout === "single"} onCheckedChange={(on) => setLayout(on ? "single" : "paper")}>
        One question at a time
      </MenuCheckboxItem>
      {!reviewing && !wide ? (
        <MenuCheckboxItem checked={annotate} onCheckedChange={setAnnotate}>
          Annotate questions
        </MenuCheckboxItem>
      ) : null}
      {!reviewing ? (
        <MenuCheckboxItem checked={!attempt.timerHidden} onCheckedChange={(on) => keep((a, t) => setView(a, { timerHidden: !on }, t))}>
          Show timer
        </MenuCheckboxItem>
      ) : null}
      {!wide ? (
        <MenuItem onClick={() => (setPanel("info"), setSideDrawer(true))}>
          <FileText width={18} height={18} strokeWidth={2} aria-hidden="true" />
          Instructions
        </MenuItem>
      ) : null}
      {!wide && hasMaterials ? (
        <MenuItem onClick={() => (setPanel("materials"), setSideDrawer(true))}>
          <FileText width={18} height={18} strokeWidth={2} aria-hidden="true" />
          Materials
        </MenuItem>
      ) : null}
      {settings.calculator && !reviewing ? (
        <MenuItem onClick={() => setCalcOpen((open) => !open)}>
          <CalculatorIcon width={18} height={18} strokeWidth={2} aria-hidden="true" />
          {calcOpen ? "Close calculator" : "Calculator"}
        </MenuItem>
      ) : null}
      {fullscreen.supported ? (
        <MenuItem onClick={toggleFullscreen}>
          {fullscreen.active ? <Minimize2 width={18} height={18} strokeWidth={2} aria-hidden="true" /> : <Maximize2 width={18} height={18} strokeWidth={2} aria-hidden="true" />}
          {fullscreen.active ? "Exit full screen" : "Full screen"}
        </MenuItem>
      ) : null}
      <MenuItem onClick={() => setShortcutsOpen(true)}>
        <Keyboard width={18} height={18} strokeWidth={2} aria-hidden="true" />
        Keyboard shortcuts
      </MenuItem>
      <MenuSeparator />
      <MenuLabel>{saveText}</MenuLabel>
    </Menu>
  );

  const pager =
    layout === "single" ? (
      <nav className="xpager" aria-label="Question navigation">
        <button type="button" className="btn btn--neutral btn--sm" disabled={current === 0} onClick={() => go(current - 1)}>
          <ChevronLeft width={16} height={16} strokeWidth={2} aria-hidden="true" />
          Previous
        </button>
        <span className="xpager__pos pc-tabular">
          Question {current + 1} of {total}
        </span>
        {current < total - 1 ? (
          <button type="button" className="btn btn--neutral btn--sm" onClick={() => go(current + 1)}>
            Next
            <ChevronRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
          </button>
        ) : !reviewing ? (
          <button type="button" className="btn btn--primary btn--sm" onClick={() => setSubmitOpen(true)} disabled={locked}>
            Review and submit
          </button>
        ) : (
          <Link className="btn btn--primary btn--sm" href={resultsHref}>
            Results
          </Link>
        )}
      </nav>
    ) : null;

  const leave = timedExam && !reviewing ? (
    <button type="button" className="ws-back mqw-back" onClick={() => setLeaveOpen(true)} aria-label="Save and exit">
      <ArrowLeft width={20} height={20} strokeWidth={2} aria-hidden="true" />
      <span className="ws-back__text">Save and exit</span>
    </button>
  ) : (
    <Link href={home} className="ws-back mqw-back" aria-label={reviewing ? "Exit the review" : "Save and exit"}>
      <ArrowLeft width={20} height={20} strokeWidth={2} aria-hidden="true" />
      <span className="ws-back__text">{reviewing ? "Exit" : "Save and exit"}</span>
    </Link>
  );

  return (
    <div
      ref={rootRef}
      className="ws mqw exw"
      data-layout={layout}
      data-annotate={annotate && !reviewing ? "" : undefined}
      data-review={reviewing ? "" : undefined}
    >
      <header className="ws-head mqw-head">
        {leave}
        {wide ? (
          <button
            type="button"
            className="ws-ibtn ws-ibtn--line"
            aria-pressed={navOpen}
            aria-label={navOpen ? "Hide the question navigator" : "Show the question navigator"}
            title={navOpen ? "Hide navigator" : "Show navigator"}
            onClick={() => setNavOpen((open) => !open)}
          >
            {navOpen ? <PanelLeftClose width={18} height={18} strokeWidth={2} aria-hidden="true" /> : <PanelLeftOpen width={18} height={18} strokeWidth={2} aria-hidden="true" />}
          </button>
        ) : null}
        <div className="ws-head__title mqw-title">
          <h1 id={titleId}>
            <span className="xhead__name">{attempt.assessment.title}</span>
            <span className="sr-only">, </span>
            <span className="ws-head__tag">{reviewing ? "Review" : attempt.assessment.type === "mock" ? "Mock exam" : attempt.assessment.type === "retry" ? "Practice retry" : "Custom test"}</span>
          </h1>
          <p>{subjectLabel} · Synthetic sample</p>
        </div>
        <p className="mqw-count" aria-label={`${counts.answered} of ${total} fully answered${counts.partial ? `, ${counts.partial} partly` : ""}`}>
          <span aria-hidden="true">
            {counts.answered}/{total}
          </span>
        </p>
        {timer}
        <div className="ws-head__actions mqw-actions">
          {wide ? (
            <>
              <div className="ws-switch mqw-view" role="radiogroup" aria-label="View">
                <ViewOption active={layout === "paper"} onSelect={() => setLayout("paper")} icon={<Rows3 width={16} height={16} strokeWidth={2} aria-hidden="true" />} label="Whole paper" />
                <ViewOption active={layout === "single"} onSelect={() => setLayout("single")} icon={<Square width={16} height={16} strokeWidth={2} aria-hidden="true" />} label="One at a time" />
              </div>
              {!reviewing ? (
                <button type="button" className="ws-hbtn" aria-pressed={annotate} onClick={() => setAnnotate((on) => !on)} title="Draw and highlight on the questions" disabled={locked}>
                  <PenLine width={18} height={18} strokeWidth={2} aria-hidden="true" />
                  <span>Annotate</span>
                </button>
              ) : null}
              {settings.calculator && !reviewing ? (
                <button type="button" className="ws-ibtn ws-ibtn--line" aria-pressed={calcOpen} aria-label="Calculator" title="Calculator" onClick={() => setCalcOpen((open) => !open)}>
                  <CalculatorIcon width={18} height={18} strokeWidth={2} aria-hidden="true" />
                </button>
              ) : null}
              <button
                type="button"
                className="ws-ibtn ws-ibtn--line"
                aria-pressed={Boolean(panel)}
                aria-label={panel ? "Hide instructions and materials" : "Show instructions and materials"}
                title={panel ? "Hide side panel" : hasMaterials ? "Instructions and materials" : "Instructions"}
                onClick={() => setPanel(panel ? null : hasMaterials ? "materials" : "info")}
              >
                {panel ? <PanelRightClose width={18} height={18} strokeWidth={2} aria-hidden="true" /> : <PanelRightOpen width={18} height={18} strokeWidth={2} aria-hidden="true" />}
              </button>
            </>
          ) : null}
          {reviewing && assist ? <AssistantLauncher small label="Assistant" className="xasst" /> : null}
          {moreMenu}
          <ThemeToggle />
          {reviewing ? (
            <Link href={resultsHref} className="btn btn--sm btn--primary mqw-submit">
              <ClipboardCheck width={16} height={16} strokeWidth={2} aria-hidden="true" />
              <span>Results</span>
            </Link>
          ) : (
            <button type="button" className="btn btn--sm btn--primary mqw-submit" onClick={() => setSubmitOpen(true)} disabled={locked || submitting}>
              <Send width={16} height={16} strokeWidth={2} aria-hidden="true" />
              <span>Submit</span>
            </button>
          )}
        </div>
      </header>

      {annotate && !reviewing && !locked ? (
        <div className="xink" role="toolbar" aria-label="Annotation tools">
          <div role="radiogroup" aria-label="Annotation tool" className="lpw__group">
            {TOOLS.map((value) => {
              const Icon = value === "none" ? MousePointer2 : value === "pen" ? PenLine : value === "highlighter" ? Highlighter : Eraser;
              const label = value === "none" ? "Select text (no drawing)" : value === "pen" ? "Pen" : value === "highlighter" ? "Highlighter" : "Eraser";
              return (
                <button key={value} type="button" className="mq-ibtn" {...toolRadio(value)} aria-label={label} title={label} onClick={() => setTool(value)}>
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
          <span className="xink__hint">{tool === "none" ? "Choose a pen or highlighter, then draw on a question." : "Drawing on the questions. Esc returns to the pointer."}</span>
        </div>
      ) : null}

      {toast ? (
        <div className="mqw-toast" aria-hidden="true">
          <Timer width={16} height={16} strokeWidth={2} />
          {toast}
        </div>
      ) : null}
      {reviewing && summary ? (
        <p className="mqw-banner">
          Reviewing a submitted attempt. Your answers can&rsquo;t be changed.{" "}
          {summary.complete ? `${summary.awarded} of ${summary.max} marks.` : provisionalText(summary)}
        </p>
      ) : locked ? (
        <p className="mqw-banner" role="status">
          Time is up: your answers are locked.
        </p>
      ) : null}

      <div className="ws-body mqw-body">
        {wide && navOpen ? (
          <nav className="mqw-nav" aria-label="Questions">
            {navigator}
          </nav>
        ) : null}
        <main ref={mainRef} className="mqw-main exw-main" aria-labelledby={titleId} data-layout={layout}>
          {reviewing && rows && layout === "paper" && reviewFilter !== "all" ? (
            <p className="xfilter-note" role="status">
              Showing {shownIndexes.length} of {total}: {reviewFilter === "awaiting" ? "awaiting your marking" : reviewFilter === "lost" ? "answers that lost marks" : reviewFilter === "partial" ? "partly answered" : reviewFilter}.{" "}
              <button type="button" className="mq-textbtn" onClick={() => setReviewFilter("all")}>
                Show all
              </button>
            </p>
          ) : null}
          {reviewing && schemeError ? (
            <p className="xfilter-note" role="alert">
              The mark schemes didn&rsquo;t load, so marking can&rsquo;t continue yet. Your answers are safe.{" "}
              <button type="button" className="mq-textbtn" onClick={() => setSchemeRound((n) => n + 1)}>
                Try again
              </button>
            </p>
          ) : null}
          <div className="exw-list">{shownIndexes.length ? shownIndexes.map(questionView) : <p className="xfilter-note">No questions match this filter.</p>}</div>
          {pager}
          {layout === "paper" && !reviewing ? (
            <div className="xend">
              <p>
                End of the paper. {counts.answered} of {total} fully answered{counts.partial ? `, ${counts.partial} partly` : ""}.
              </p>
              <button type="button" className="btn btn--primary btn--md" onClick={() => setSubmitOpen(true)} disabled={locked}>
                Review and submit
              </button>
            </div>
          ) : null}
          <p className="mqw-foot">{saveText} · Original sample questions in a synthetic mock, not a real paper</p>
        </main>
        {wide && panel ? (
          <aside className="mqw-side exw-side" aria-label={panel === "materials" ? "Materials" : "Instructions"}>
            <div className="mqw-side__head">
              <div className="mqw-tabs" role="tablist" aria-label="Side panel">
                <button type="button" role="tab" className="mqw-tab" aria-selected={panel === "info"} onClick={() => setPanel("info")}>
                  Instructions
                </button>
                {hasMaterials ? (
                  <button type="button" role="tab" className="mqw-tab" aria-selected={panel === "materials"} onClick={() => setPanel("materials")}>
                    Materials
                  </button>
                ) : null}
              </div>
              <button type="button" className="ws-ibtn" aria-label="Close the side panel" title="Close" onClick={() => setPanel(null)}>
                <PanelRightClose width={16} height={16} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
            <div className="mqw-side__body" role="tabpanel">
              {panelBody}
            </div>
          </aside>
        ) : null}
        {calcOpen && settings.calculator && !reviewing ? <Calculator onClose={() => setCalcOpen(false)} /> : null}
      </div>

      {!wide ? (
        <nav className="mqw-dock" aria-label="Workspace">
          <button type="button" className="mqw-dock__btn" onClick={() => go(current - 1)} disabled={current === 0} aria-label="Previous question">
            <ChevronLeft width={20} height={20} strokeWidth={2} aria-hidden="true" />
          </button>
          <button type="button" className="mqw-dock__btn mqw-dock__btn--wide" onClick={() => setNavDrawer(true)} aria-haspopup="dialog">
            <ListOrdered width={18} height={18} strokeWidth={2} aria-hidden="true" />
            <span className="pc-tabular">
              {current + 1} of {total}
            </span>
          </button>
          {hasMaterials ? (
            <button type="button" className="mqw-dock__btn mqw-dock__btn--wide" onClick={() => (setPanel("materials"), setSideDrawer(true))} aria-haspopup="dialog">
              <FileText width={18} height={18} strokeWidth={2} aria-hidden="true" />
              <span>Materials</span>
            </button>
          ) : null}
          <button type="button" className="mqw-dock__btn" onClick={() => go(current + 1)} disabled={current >= total - 1} aria-label="Next question">
            <ChevronRight width={20} height={20} strokeWidth={2} aria-hidden="true" />
          </button>
        </nav>
      ) : null}

      <ModalDialog open={navDrawer && !wide} onOpenChange={setNavDrawer} title="Questions" placement="drawer-left" className="mqw-drawer">
        <div className="mqw-drawer__body">{navigator}</div>
      </ModalDialog>
      <ModalDialog open={sideDrawer && !wide} onOpenChange={setSideDrawer} title={panel === "materials" ? "Materials" : "Instructions"} placement="drawer-right" className="mqw-drawer">
        <div className="mqw-drawer__body">{panelBody}</div>
      </ModalDialog>

      {!reviewing ? (
        <SubmitReviewDialog
          open={submitOpen && !locked}
          onOpenChange={setSubmitOpen}
          review={submitReview}
          busy={submitting}
          onSubmit={submitNow}
          noun={noun}
          onGoTo={(number) => {
            setSubmitOpen(false);
            go(number - 1);
          }}
        />
      ) : null}
      <TimeUpDialog
        open={timeUp}
        onClose={() => setTimeUp(false)}
        resultsHref={resultsHref}
        answeredText={`Fully answered: ${counts.answered} of ${total} questions${counts.partial ? `; partly answered: ${counts.partial}` : ""}. Marking comes next.`}
      />
      <LeaveDialog open={leaveOpen} onOpenChange={setLeaveOpen} leaveHref={home} leaveLabel="Save and exit" noun={noun} timeText={`${formatClock(remaining)} left`} />
      <ExamShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
      {reviewing && assist ? <AssistantHost session={assistSession} /> : null}

      <div className="sr-only" aria-live="polite">
        {announce}
      </div>
    </div>
  );
}

function ViewOption({ active, onSelect, icon, label }: { active: boolean; onSelect: () => void; icon: ReactNode; label: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      tabIndex={active ? 0 : -1}
      className="ws-switch__opt mqw-view__opt"
      onClick={onSelect}
      onKeyDown={(event) => {
        if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
          event.preventDefault();
          const sibling = (event.currentTarget.nextElementSibling ?? event.currentTarget.previousElementSibling) as HTMLButtonElement | null;
          sibling?.click();
          sibling?.focus();
        }
      }}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

export function ExamShell({ title, back, children }: { title: string; back: string; children?: ReactNode }) {
  return (
    <div className="ws mqw exw" aria-busy={children ? undefined : true}>
      <header className="ws-head mqw-head">
        <Link href={back} className="ws-back mqw-back" aria-label="Back">
          <ArrowLeft width={20} height={20} strokeWidth={2} aria-hidden="true" />
          <span className="ws-back__text">Back</span>
        </Link>
        <div className="ws-head__title mqw-title">
          <h1>{title}</h1>
        </div>
        <div className="ws-head__actions mqw-actions">
          <ThemeToggle />
        </div>
      </header>
      <div className="mqw-shellbody">{children ?? <Skeleton className="mqw-skel" />}</div>
    </div>
  );
}
