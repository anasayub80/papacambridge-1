"use client";

import type { ToolSettings } from "@/components/workspace/annotations/annotation-layer";
import { AnnotationToolbar } from "@/components/workspace/annotations/annotation-toolbar";
import { annotationStore, newAnnotationId, useAnnotations } from "@/components/workspace/annotations/store";
import { HeadTag } from "@/components/workspace/head-tag";
import { usePageTone } from "@/components/workspace/page-tone";
import type { PaneRequest, WorkspaceDoc } from "@/components/workspace/viewer-pane";
import { useTheme } from "@/context/theme-provider";
import type { BoardSlug } from "@/data/boards";
import type { McqKey, McqPaperMeta, McqQuestion, McqStimulus } from "@/data/mcq/model";
import type { DocKind } from "@/data/past-papers";
import {
  canAnswer as canAnswerNow,
  checkAnswer,
  clearAnswer,
  isSettled,
  moveTo,
  noteWarning,
  pause,
  resume,
  revealAnswer,
  selectAnswer,
  setNote,
  submitAttempt,
  toggleFlag,
  toggleStrike,
  tryAgain,
} from "@/lib/mcq/actions";
import {
  answeredCount,
  elapsedMs,
  formatClock,
  isExpired,
  isLocked,
  modeLabel,
  nextUnanswered,
  remainingMs,
  sourceLabel,
  spokenDuration,
  type McqAttempt,
} from "@/lib/mcq/attempt";
import { useArrivalFocus } from "@/lib/arrival-focus";
import { mcqAttemptStore, saveStatusText, useAttempt, useMcqOwner, useMcqStore } from "@/lib/mcq/attempt-store";
import { setMcqPrefs, useMcqPrefs, ZOOM_STEPS, PANEL_MAX, PANEL_MIN, type McqPanel } from "@/lib/mcq/prefs";
import { claimGuestSaved, toggleSavedQuestion, useSavedQuestions } from "@/lib/mcq/saved";
import { returnLabel } from "@/lib/pro-links";
import { routes } from "@/lib/routes";
import { useHydrated } from "@/lib/tab-store";
import { ModalDialog, Skeleton } from "@papacambridge/ui";
import { Menu, MenuCheckboxItem, MenuItem, MenuLabel, MenuSeparator } from "@papacambridge/ui/menu";
import {
  ArrowLeft,
  Calculator as CalculatorIcon,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileText,
  Keyboard,
  ListChecks,
  ListOrdered,
  Maximize2,
  Minimize2,
  Minus,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  PenLine,
  Play,
  Plus,
  Rows3,
  Send,
  Square,
  Timer,
  Wrench,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { McqReviewLink } from "../review-link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useEffectEvent, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { AssistantHost, AssistantLauncher, openAssistant } from "@/components/workspace/assistant/assistant-host";
import { assistantUi, useAssistantUi } from "@/components/workspace/assistant/assistant-session";
import { ACTIONS } from "@/lib/assistant/reply";
import { mcqAssistantSession } from "./solver-assistant";
import { Calculator } from "./calculator";
import { ShortcutsDialog, SubmitDialog, TimeUpDialog, type SubmitSummary } from "./dialogs";
import { AnswerSheet, Navigator, questionState } from "./panels";
import { SwipeDeck, type SwipeDeckHandle } from "./swipe-deck";
import { questionVideos, type VideoResource } from "@/data/video/model";
import { videoHref } from "@/lib/video/links";
import { inkKeyFor, QuestionCard, type QuestionLinks } from "./question-card";
import { SHEET_WIDTH } from "./question-sheet";
import { useFullscreen, useMedia } from "./use-solver-env";

const DocumentPanel = dynamic(() => import("./document-panel"), {
  ssr: false,
  loading: () => (
    <div className="mqdoc mqdoc--loading" role="status">
      <Skeleton className="mqdoc__skel" />
      <span className="sr-only">Loading the paper</span>
    </div>
  ),
});

export interface SolverContext {
  readonly board: BoardSlug;
  readonly qualification: string;
  readonly subject: string;
  readonly subjectKey: string;
  /** "Physics 0625". */
  readonly subjectLabel: string;
  readonly boardCode: string;
  readonly qualificationName: string;
  readonly calculator: boolean;
  readonly papers: readonly McqPaperMeta[];
  readonly topicNames: Readonly<Record<string, string>>;
  /** Topic ids with a written sample note (Phase 1B.4); no other topic has a note page. */
  readonly noteTopics?: readonly string[];
  /** Topic ids with a sample flashcard deck (Phase 1B.4). */
  readonly cardTopics?: readonly string[];
  /** The subject's videos that explain multiple-choice questions (1B.6), mapped by question id. */
  readonly videos?: readonly VideoResource[];
}

interface Props {
  readonly ctx: SolverContext;
  readonly attemptId: string | null;
  readonly initialQuestion: number | null;
  readonly from: string | null;
}

const MAX_FIT = 1.25;
/** Card padding and border on each side, around the 360px sheet. */
const CARD_CHROME = 17;
const DEFAULT_WARNINGS = [600, 300, 60];
const EXAM_ADVANCE_MS = 450;
const PRACTICE_ADVANCE_S = 3;
const INK_DEFAULT: ToolSettings = { tool: null, color: "red", width: 1 };

/** The full-window MCQ workspace (Phase 1B.3). Waits for this tab's attempts, then checks ownership. */
export function McqWorkspace({ ctx, attemptId, initialQuestion, from }: Props) {
  const hydrated = useHydrated();
  const attempt = useAttempt(attemptId);
  const { owner, signedIn } = useMcqOwner();
  const back = from ?? routes.mcqSubject(ctx.board, ctx.qualification, ctx.subject);
  if (!hydrated) return <Shell back={back} title="Loading your questions…" busy />;
  if (!attempt || attempt.subjectKey !== ctx.subjectKey) {
    return (
      <Shell back={back} title="Multiple-choice practice">
        <div className="state mq-state mqw-state">
          <p className="state__title">This attempt isn&rsquo;t in this tab</p>
          <p>Attempts are kept in the browser tab where they were made, and closing the tab clears them. Start the paper again from its page.</p>
          <div className="ph__ctas">
            <Link href={routes.mcqSubject(ctx.board, ctx.qualification, ctx.subject)} className="btn btn--md btn--outline">
              {ctx.subjectLabel} papers
            </Link>
            <McqReviewLink kind="history" className="btn btn--md btn--neutral">
              Your attempts
            </McqReviewLink>
          </div>
        </div>
      </Shell>
    );
  }
  if (attempt.owner !== owner) {
    const guestAttempt = attempt.owner === "guest";
    return (
      <Shell back={back} title={attempt.title}>
        <div className="state mq-state mqw-state">
          <p className="state__title">{guestAttempt ? "You made this attempt before signing in" : "This attempt belongs to another account"}</p>
          <p>
            {guestAttempt
              ? "Guest attempts stay separate from your account unless you choose to add them. Adding moves every guest attempt and saved question in this tab to your account."
              : signedIn
                ? "Sign in with the account that made it to open it."
                : "Sign in to the account that made it to open it. Your guest attempts stay separate."}
          </p>
          <div className="ph__ctas">
            {guestAttempt && signedIn ? (
              <button
                type="button"
                className="btn btn--md btn--primary"
                onClick={() => {
                  mcqAttemptStore.claimGuestAttempts(owner);
                  claimGuestSaved(owner);
                  mcqAttemptStore.flush();
                }}
              >
                Add guest attempts to this account
              </button>
            ) : (
              <Link href={routes.signIn(routes.mcqSolve(ctx.board, ctx.qualification, ctx.subject, attempt.id))} className="btn btn--md btn--primary">
                Sign in
              </Link>
            )}
            <Link href={routes.mcq()} className="btn btn--md btn--neutral">
              Multiple-choice practice
            </Link>
          </div>
        </div>
      </Shell>
    );
  }
  return <Solver key={attempt.id} ctx={ctx} attempt={attempt} initialQuestion={initialQuestion} from={from} owner={owner} />;
}

function Shell({ back, title, busy, children }: { back: string; title: string; busy?: boolean; children?: ReactNode }) {
  return (
    <div className="ws mqw" aria-busy={busy || undefined}>
      <header className="ws-head mqw-head">
        <Link href={back} className="ws-back" aria-label={returnLabel(back)}>
          <ArrowLeft width={20} height={20} strokeWidth={2} aria-hidden="true" />
        </Link>
        <div className="ws-head__title">
          <h1>{title}</h1>
        </div>
      </header>
      <div className="mqw-shellbody">{busy ? <Skeleton className="mqw-skel" /> : children}</div>
    </div>
  );
}

type ContentState = { status: "loading" } | { status: "error" } | { status: "ready"; questions: readonly McqQuestion[]; stimuli: readonly McqStimulus[] };

function Solver({ ctx, attempt, initialQuestion, from, owner }: { ctx: SolverContext; attempt: McqAttempt; initialQuestion: number | null; from: string | null; owner: string }) {
  const router = useRouter();
  const prefs = useMcqPrefs();
  const { resolved } = useTheme();
  const pageTone = usePageTone();
  const darkPages = pageTone === "dark" || (pageTone === "theme" && resolved === "dark");
  const wide = useMedia("(min-width: 1061px)");
  const phone = useMedia("(max-width: 720px)");
  const reducedMotion = useMedia("(prefers-reduced-motion: reduce)");
  const fullscreen = useFullscreen();
  const { status: saveStatus } = useMcqStore();
  const saved = useSavedQuestions(owner);
  const savedIds = useMemo(() => new Set(saved.map((item) => item.questionId!)), [saved]);
  const rootRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLDivElement>(null);
  const deckRef = useRef<SwipeDeckHandle>(null);
  const titleId = useId();
  useArrivalFocus(titleId);

  const review = attempt.status === "submitted";
  const practice = attempt.mode === "practice";
  const meta = attempt.paperId ? (ctx.papers.find((p) => p.id === attempt.paperId) ?? null) : null;
  const layout = prefs.layout;
  const total = attempt.questionIds.length;
  const back = from ?? (meta ? routes.mcqPaper(ctx.board, ctx.qualification, ctx.subject, meta.paperSlug) : routes.mcqSubject(ctx.board, ctx.qualification, ctx.subject));
  const resultsHref = routes.mcqResults(ctx.board, ctx.qualification, ctx.subject, attempt.id);

  /* ---------- Content and keys ---------- */

  const [contentTry, setContentTry] = useState(0);
  const contentRef = useRef<{ questions: readonly McqQuestion[]; stimuli: readonly McqStimulus[] } | null>(null);
  const questionIdsKey = attempt.questionIds.join("|");
  // Results are keyed by request, so a retry shows "loading" without resetting state in the effect.
  const contentKey = `${questionIdsKey}#${contentTry}`;
  const [loaded, setLoaded] = useState<{ key: string; value: ContentState } | null>(null);
  useEffect(() => {
    let live = true;
    import("@/data/mcq/loaders")
      .then((module) => module.loadQuestionSet(questionIdsKey.split("|")))
      .then((set) => {
        if (!live) return;
        contentRef.current = set;
        setLoaded({ key: contentKey, value: set.questions.length ? { status: "ready", ...set } : { status: "error" } });
      })
      .catch(() => live && setLoaded({ key: contentKey, value: { status: "error" } }));
    return () => {
      live = false;
    };
  }, [questionIdsKey, contentKey]);
  const content = useMemo<ContentState>(() => (loaded?.key === contentKey ? loaded.value : { status: "loading" }), [loaded, contentKey]);

  const [keys, setKeys] = useState<ReadonlyMap<string, McqKey> | null>(null);
  const keysRef = useRef<ReadonlyMap<string, McqKey> | null>(null);
  const loadKeys = useCallback(async () => {
    if (keysRef.current) return keysRef.current;
    const adapter = await import("@/data/mcq/marking-adapter");
    const keyMap = await adapter.loadKeys(questionIdsKey.split("|"));
    keysRef.current = keyMap;
    setKeys(keyMap);
    return keyMap;
  }, [questionIdsKey]);
  // Practice and review need answers; an exam in progress never asks for them.
  const keysAllowed = practice || review;
  useEffect(() => {
    if (keysAllowed) loadKeys().catch(() => {});
  }, [keysAllowed, loadKeys]);

  /* ---------- Store helpers ---------- */

  const update = useCallback((change: (a: McqAttempt) => McqAttempt) => mcqAttemptStore.update(attempt.id, change), [attempt.id]);
  const [announcement, setAnnouncement] = useState({ text: "", assertive: false, n: 0 });
  const announce = useCallback((text: string, assertive = false) => setAnnouncement((a) => ({ text, assertive, n: a.n + 1 })), []);

  /* ---------- Current question ---------- */

  const [current, setCurrentState] = useState(() => Math.min(Math.max(0, (initialQuestion ?? attempt.current + 1) - 1), total - 1));
  // Handlers read the current question from a ref, kept in step wherever it changes.
  const currentRef = useRef(current);
  const setCurrent = useCallback((index: number) => {
    currentRef.current = index;
    setCurrentState(index);
  }, []);
  const programmaticScroll = useRef(0);
  const questions = content.status === "ready" ? content.questions : null;

  const scrollToQuestion = useCallback(
    (index: number, focus = false) => {
      const target = document.getElementById(`q-${index + 1}`);
      if (!target) return;
      programmaticScroll.current = Date.now();
      target.scrollIntoView({ block: "start", behavior: reducedMotion ? "auto" : "smooth" });
      if (focus) target.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
    },
    [reducedMotion],
  );

  const go = useCallback(
    (index: number, options: { focus?: boolean } = {}) => {
      const target = Math.min(Math.max(0, index), total - 1);
      setCurrent(target);
      update((a) => moveTo(a, target, Date.now()));
      if (layout === "continuous") requestAnimationFrame(() => scrollToQuestion(target, options.focus));
      else if (options.focus) requestAnimationFrame(() => document.querySelector<HTMLElement>(".mqw-focus h2")?.focus({ preventScroll: true }));
      if (layout === "focus") mainRef.current?.scrollTo({ top: 0 });
    },
    [total, update, layout, scrollToQuestion, setCurrent],
  );

  // Previous / Next: in the one-at-a-time view the card swipes away; otherwise go straight there.
  const step = (direction: 1 | -1) => {
    if (layout === "focus" && deckRef.current) deckRef.current.swipe(direction);
    else go(currentRef.current + direction, { focus: true });
  };

  // Switching views keeps the place: continuous scrolls the current question into view.
  const lastLayout = useRef(layout);
  useEffect(() => {
    if (!questions) return;
    if (lastLayout.current !== layout || layout === "continuous") {
      const first = lastLayout.current !== layout;
      lastLayout.current = layout;
      if (layout === "continuous" && (first || currentRef.current > 0)) requestAnimationFrame(() => scrollToQuestion(currentRef.current));
    }
    // Only on view change and first content.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout, questions === null]);

  // Continuous view: the question at the top of the view becomes current (kept, not marked skipped).
  useEffect(() => {
    if (layout !== "continuous" || !questions || typeof IntersectionObserver !== "function") return;
    const root = mainRef.current;
    if (!root) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const visible = new Map<number, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const index = Number((entry.target as HTMLElement).dataset.index);
          if (entry.isIntersecting) visible.set(index, entry.boundingClientRect.top);
          else visible.delete(index);
        }
        if (Date.now() - programmaticScroll.current < 900 || !visible.size) return;
        const top = Math.min(...visible.keys());
        if (top !== currentRef.current) {
          setCurrent(top);
          if (timer) clearTimeout(timer);
          timer = setTimeout(() => mcqAttemptStore.update(attempt.id, (a) => (a.current === top || a.status !== "in-progress" ? a : { ...a, current: top })), 600);
        }
      },
      { root, rootMargin: "-20% 0px -55% 0px", threshold: 0 },
    );
    root.querySelectorAll<HTMLElement>(".mqw-item").forEach((node) => observer.observe(node));
    return () => {
      observer.disconnect();
      if (timer) clearTimeout(timer);
    };
  }, [layout, questions, attempt.id, setCurrent]);

  /* ---------- Timer ---------- */

  // Redraw clock only: timing itself comes from the attempt's timestamps.
  const [now, setNow] = useState(() => Date.now());
  const remaining = remainingMs(attempt.timer, now);
  const elapsed = elapsedMs(attempt.timer, now);
  const locked = isLocked(attempt, now);
  const paused = practice && !review && attempt.timer.runningSince === null;

  // Practice time stops while the page is closed or left, and starts again on return.
  useEffect(() => {
    if (attempt.status !== "in-progress") return;
    // Read the stored attempt, not this render's copy: a remount may follow a pause on unmount.
    update((a) => (a.timer.away ? resume(a, Date.now()) : a));
    const flushAll = () => {
      mcqAttemptStore.flush();
      annotationStore.flush();
    };
    const onHide = () => {
      update((a) => pause(a, Date.now(), true));
      flushAll();
    };
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) update((a) => (a.timer.away ? resume(a, Date.now()) : a));
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flushAll();
    };
    window.addEventListener("pagehide", onHide);
    window.addEventListener("pageshow", onShow);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", onHide);
      window.removeEventListener("pageshow", onShow);
      document.removeEventListener("visibilitychange", onVisibility);
      update((a) => pause(a, Date.now(), true));
      flushAll();
    };
    // Re-run only when the attempt's status changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt.id, attempt.status]);

  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  /* ---------- Submission ---------- */

  const submitting = useRef(false);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [submitState, setSubmitState] = useState<"idle" | "marking" | "error">("idle");
  const [timeUp, setTimeUp] = useState<null | "marking" | "done" | "error">(null);
  const submit = useCallback(
    async (reason: "manual" | "time") => {
      if (submitting.current) return;
      submitting.current = true;
      if (reason === "time") setTimeUp("marking");
      else setSubmitState("marking");
      try {
        let questionSet = contentRef.current;
        if (!questionSet) {
          const loaders = await import("@/data/mcq/loaders");
          questionSet = await loaders.loadQuestionSet(questionIdsKey.split("|"));
        }
        const questionsToMark = questionSet.questions;
        const loaded = await loadKeys();
        mcqAttemptStore.update(attempt.id, (a) => submitAttempt(a, questionsToMark, loaded, reason, Date.now()));
        mcqAttemptStore.flush();
        annotationStore.flush();
        if (reason === "manual") {
          setSubmitOpen(false);
          router.push(resultsHref);
        } else setTimeUp("done");
      } catch {
        submitting.current = false;
        if (reason === "time") setTimeUp("error");
        else setSubmitState("error");
      }
    },
    [attempt.id, loadKeys, questionIdsKey, resultsHref, router, setSubmitOpen, setSubmitState],
  );

  // One clock for the display, the exam warnings and expiry. An exam that ran out while the page
  // was closed is submitted on the first tick after it opens.
  const warnings = meta?.warnings ?? DEFAULT_WARNINGS;
  const tick = useEffectEvent(() => {
    const t = Date.now();
    setNow(t);
    const live = mcqAttemptStore.find(attempt.id);
    if (!live || live.status !== "in-progress") return;
    if (isExpired(live, t)) {
      if (!submitting.current) {
        setSubmitOpen(false);
        void submit("time");
      }
      return;
    }
    const left = remainingMs(live.timer, t);
    if (live.mode !== "exam" || left === null || live.timer.limitMs === null) return;
    const limitS = live.timer.limitMs / 1000;
    const due = warnings.filter((s) => s < limitS && left <= s * 1000 && !live.timer.warned.includes(s));
    if (!due.length) return;
    const smallest = Math.min(...due);
    update((a) => due.reduce((acc, s) => noteWarning(acc, s, t), a));
    const text = `${spokenDuration(smallest * 1000)} left`;
    announce(text, smallest <= 60);
    setToast(text);
  });
  useEffect(() => {
    if (attempt.status !== "in-progress") return;
    const first = setTimeout(() => tick(), 0);
    const id = setInterval(() => tick(), 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [attempt.status]);

  /* ---------- Answering ---------- */

  const [checking, setChecking] = useState<string | null>(null);
  // Auto-advance (one-at-a-time view only): a short pause in an exam; in practice a visible
  // countdown that the student can stop or skip.
  const advanceTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const [advance, setAdvance] = useState<{ target: number; left: number } | null>(null);
  const goRef = useRef(go);
  useEffect(() => {
    goRef.current = go;
  }, [go]);
  const clearAdvanceTimer = () => {
    if (advanceTimer.current !== null) {
      clearTimeout(advanceTimer.current);
      clearInterval(advanceTimer.current);
    }
    advanceTimer.current = null;
  };
  const cancelAdvance = useCallback(() => {
    clearAdvanceTimer();
    setAdvance(null);
  }, []);
  useEffect(() => clearAdvanceTimer, []);
  const advanceTo = useCallback(
    (target: number) => {
      cancelAdvance();
      goRef.current(target);
      announce(`Question ${target + 1}`);
    },
    [cancelAdvance, announce],
  );
  const startCountdown = useCallback(
    (target: number) => {
      cancelAdvance();
      let left = PRACTICE_ADVANCE_S;
      setAdvance({ target, left });
      advanceTimer.current = setInterval(() => {
        left -= 1;
        if (left > 0) setAdvance({ target, left });
        else advanceTo(target);
      }, 1000);
    },
    [cancelAdvance, advanceTo],
  );

  const onSelect = useCallback(
    (questionId: string, option: string) => {
      const before = mcqAttemptStore.find(attempt.id);
      if (!before) return;
      const wasUnanswered = !before.answers[questionId];
      const after = update((a) => selectAnswer(a, questionId, option, Date.now()));
      if (!after || after === before) return;
      cancelAdvance();
      const index = after.questionIds.indexOf(questionId);
      if (prefs.autoAdvance && layout === "focus" && after.mode === "exam" && wasUnanswered && index === currentRef.current) {
        const next = nextUnanswered(after, index);
        if (next !== null && next !== index) {
          advanceTimer.current = setTimeout(() => advanceTo(next), EXAM_ADVANCE_MS);
        }
      }
    },
    [attempt.id, update, cancelAdvance, prefs.autoAdvance, layout, advanceTo],
  );
  const onClear = useCallback((questionId: string) => update((a) => clearAnswer(a, questionId, Date.now())), [update]);
  const onStrike = useCallback((questionId: string, option: string) => update((a) => toggleStrike(a, questionId, option, Date.now())), [update]);
  const onFlag = useCallback(
    (questionId: string) => {
      const after = update((a) => toggleFlag(a, questionId, Date.now()));
      if (after) announce(after.flags.includes(questionId) ? "Flagged for review" : "Flag removed");
    },
    [update, announce],
  );
  const onNote = useCallback((questionId: string, text: string) => update((a) => setNote(a, questionId, text, Date.now())), [update]);
  const onTryAgain = useCallback((questionId: string) => update((a) => tryAgain(a, questionId, Date.now())), [update]);

  const onCheck = useCallback(
    async (questionId: string) => {
      if (!practice) return;
      setChecking(questionId);
      try {
        const loaded = await loadKeys();
        const key = loaded.get(questionId);
        if (!key) throw new Error("No key");
        const after = update((a) => checkAnswer(a, questionId, key, Date.now()));
        const record = after?.checked[questionId];
        if (!record) return;
        announce(record.lastCorrect ? "Correct" : "Not correct. Try again, or use Flash Reveal to see the answer.");
        const index = after.questionIds.indexOf(questionId);
        if (record.lastCorrect && prefs.autoAdvance && layout === "focus" && index === currentRef.current) {
          const next = nextUnanswered(after, index);
          if (next !== null && next !== index) startCountdown(next);
        }
      } catch {
        announce("Your answer couldn't be checked. Try again.", true);
      } finally {
        setChecking(null);
      }
    },
    [practice, loadKeys, update, announce, prefs.autoAdvance, layout, startCountdown],
  );

  const onReveal = useCallback(
    (questionId: string) => {
      const after = update((a) => revealAnswer(a, questionId, Date.now()));
      if (after?.revealed.includes(questionId)) {
        loadKeys()
          .then((loaded) => announce(`Answer revealed: ${loaded.get(questionId)?.correct ?? ""}. No mark for this question.`))
          .catch(() => announce("The answer couldn't be loaded. Try again.", true));
      }
    },
    [update, loadKeys, announce],
  );

  const onSave = useCallback(
    (question: McqQuestion) => {
      const paper = ctx.papers.find((p) => p.id === question.paperId);
      const now = toggleSavedQuestion({
        owner,
        questionId: question.id,
        subjectKey: ctx.subjectKey,
        topicId: question.topic.topicId,
        title: `Question ${question.number} · ${paper?.identifier ?? ctx.subjectLabel}`,
        boardCode: ctx.boardCode,
        context: `${ctx.qualificationName} · ${ctx.subjectLabel}`,
      });
      announce(now ? "Saved to My Library" : "Removed from My Library");
    },
    [ctx, owner, announce],
  );

  /* ---------- Annotation and panels ---------- */

  const [annotate, setAnnotate] = useState(false);
  const [ink, setInk] = useState<ToolSettings>(INK_DEFAULT);
  const settings = annotate ? ink : INK_DEFAULT;
  const [editNoteId, setEditNoteId] = useState<string | null>(null);
  const [rough, setRough] = useState<ReadonlySet<string>>(() => new Set());
  const inkBase = `mcq/${attempt.id}`;
  const currentId = attempt.questionIds[current] ?? attempt.questionIds[0]!;
  const currentInkKey = inkKeyFor(inkBase, currentId);
  const currentInk = useAnnotations(currentInkKey);

  const [navDrawer, setNavDrawer] = useState(false);
  const [sideDrawer, setSideDrawer] = useState<McqPanel | null>(null);
  const [docSheet, setDocSheet] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [docKind, setDocKind] = useState<DocKind>("qp");
  const [paneRequest, setPaneRequest] = useState<PaneRequest | null>(null);
  const docs = useMemo<WorkspaceDoc[]>(() => {
    if (!meta) return [];
    const list: WorkspaceDoc[] = [];
    const base = `${meta.board}/${meta.qualification}/${meta.subject}/${meta.paperSlug}`;
    const qp = meta.docs.qp;
    if (qp) list.push({ kind: "qp", label: qp.label, short: qp.short, available: qp.available, file: qp.file, key: `${base}/qp` });
    // An exam in progress offers the question paper only: never the mark scheme.
    const ms = meta.docs.ms;
    if (ms && (practice || review)) list.push({ kind: "ms", label: ms.label, short: ms.short, available: ms.available, file: ms.file, key: `${base}/ms` });
    return list;
  }, [meta, practice, review]);
  const hasDocs = docs.some((doc) => doc.available);
  const panel: McqPanel | null = wide ? prefs.panel : sideDrawer;
  const openPanel = useCallback(
    (which: McqPanel) => {
      if (which === "document" && phone) setDocSheet(true);
      else if (wide) {
        // One right-hand column: a side panel replaces the study assistant.
        assistantUi.close();
        setMcqPrefs({ panel: which });
      }
      else setSideDrawer(which);
    },
    [phone, wide, setDocSheet, setSideDrawer],
  );
  const onShowInPaper = useCallback(
    (question: McqQuestion) => {
      setDocKind("qp");
      openPanel("document");
      setPaneRequest((r) => ({ kind: "page", pane: 0, n: (r?.n ?? 0) + 1, page: question.source.page }));
    },
    [openPanel, setDocKind],
  );
  const toggleRough = useCallback((questionId: string) => setRough((set) => {
    const next = new Set(set);
    if (next.has(questionId)) next.delete(questionId);
    else next.add(questionId);
    return next;
  }), []);
  const onActivate = useCallback(
    (index: number) => {
      if (index !== currentRef.current) setCurrent(index);
    },
    [setCurrent],
  );
  const addNote = useCallback(() => {
    const note = { id: newAnnotationId(), kind: "note" as const, page: 0, color: ink.color, x: 16, y: 16, text: "" };
    annotationStore.add(currentInkKey, note);
    setEditNoteId(note.id);
  }, [currentInkKey, ink.color, setEditNoteId]);

  /* ---------- Layout: question scale ---------- */

  const [fit, setFit] = useState(1);
  useEffect(() => {
    const main = mainRef.current;
    if (!main) return;
    const measure = () => {
      const width = main.clientWidth;
      // Phones trim the space around the card (solver.css) so the question is drawn as large as it can be.
      const pad = width <= 720 ? 8 : 24;
      const chrome = width <= 720 ? 11 : CARD_CHROME;
      setFit(Math.max(0.5, Math.min(MAX_FIT, (width - pad * 2 - chrome * 2) / SHEET_WIDTH)));
    };
    measure();
    if (typeof ResizeObserver !== "function") return;
    const observer = new ResizeObserver(measure);
    observer.observe(main);
    return () => observer.disconnect();
  }, [content.status]);
  const scale = fit * prefs.zoom;
  const cardWidth = Math.ceil(SHEET_WIDTH * scale + CARD_CHROME * 2);
  const scaleStyle = { "--mq-scale": String(scale), "--mq-card": `${cardWidth}px` } as CSSProperties;
  const zoomIndex = (ZOOM_STEPS as readonly number[]).indexOf(prefs.zoom);
  const setZoom = (direction: 1 | -1) => {
    const next = ZOOM_STEPS[Math.min(ZOOM_STEPS.length - 1, Math.max(0, zoomIndex + direction))]!;
    setMcqPrefs({ zoom: next });
    announce(`Question zoom ${Math.round(next * 100)}%`);
  };

  /* ---------- Derived state ---------- */

  const states = useMemo(
    () => attempt.questionIds.map((id) => questionState(attempt, id, savedIds, attempt.result?.perQuestion[id])),
    [attempt, savedIds],
  );
  const stimuli = useMemo(() => new Map((content.status === "ready" ? content.stimuli : []).map((s) => [s.id, s])), [content]);
  const answered = answeredCount(attempt);
  const canAnswer = useCallback((questionId: string) => canAnswerNow(attempt, questionId, Date.now()), [attempt]);
  const summary: SubmitSummary = useMemo(() => {
    const numbers = (filter: (id: string) => boolean) => attempt.questionIds.map((id, i) => (filter(id) ? i + 1 : 0)).filter(Boolean);
    return {
      total,
      answered,
      unanswered: numbers((id) => !attempt.answers[id] && !attempt.revealed.includes(id)),
      flagged: numbers((id) => attempt.flags.includes(id)),
      practice,
    };
  }, [attempt, total, answered, practice]);
  const nextIncorrect = useCallback(() => {
    for (let step = 1; step <= total; step++) {
      const index = (currentRef.current + step) % total;
      const r = states[index]?.result;
      if (r === "incorrect" || r === "revealed") {
        go(index, { focus: true });
        return;
      }
    }
  }, [states, total, go]);
  const goNextUnanswered = useCallback(() => {
    const next = nextUnanswered(attempt, currentRef.current);
    if (next !== null) go(next, { focus: true });
    else announce("Every question has an answer");
  }, [attempt, go, announce]);

  const videoMap = useMemo(() => questionVideos(ctx.videos ?? []), [ctx.videos]);
  const linksFor = useCallback(
    (question: McqQuestion): QuestionLinks => {
      const topicId = question.topic.topicId;
      const slug = topicId.split(".").slice(1).join(".");
      const mapped = videoMap.get(question.id);
      const videoTo = mapped ? videoHref(mapped.video, mapped.chapterId) : null;
      return {
        topicName: ctx.topicNames[topicId] ?? null,
        notesHref: slug && ctx.noteTopics?.includes(topicId) ? routes.note(ctx.board, ctx.qualification, ctx.subject, slug) : null,
        practiseHref: routes.mcqPractice(ctx.board, ctx.qualification, ctx.subject, { set: "topic", topic: topicId }),
        flashcardsHref: slug && ctx.cardTopics?.includes(topicId) ? routes.learnFlashcards(ctx.board, ctx.qualification, ctx.subject, slug) : null,
        video:
          mapped && videoTo
            ? {
                video: mapped.video,
                chapterId: mapped.chapterId,
                href: videoTo,
                from: routes.mcqSolve(ctx.board, ctx.qualification, ctx.subject, attempt.id, { q: attempt.questionIds.indexOf(question.id) + 1 }),
              }
            : null,
      };
    },
    [ctx, videoMap, attempt.id, attempt.questionIds],
  );

  /* ---------- Keyboard shortcuts ---------- */

  // Shortcuts listen on the document so they also work after a click on question text (focus on
  // the page body); keys typed in fields, the calculator, menus and dialogs are left alone.
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target instanceof HTMLElement ? event.target : null;
    if (!target || (target !== document.body && !rootRef.current?.contains(target))) return;
    if (target.closest("input, textarea, select, [contenteditable='true'], .mqcalc, [role='dialog'], [role='menu']")) return;
    if (document.querySelector("[role='dialog']:not(.mqcalc), [role='menu']")) return;
    if (!questions) return;
    const question = questions[currentRef.current];
    if (!question) return;
    const key = event.key;
    const letters = question.options.map((o) => o.id.toUpperCase());
    const upper = key.length === 1 ? key.toUpperCase() : key;
    let handled = true;
    if (letters.includes(upper) && letters.indexOf(upper) >= 0 && "ABCDEF".includes(upper)) onSelect(question.id, question.options[letters.indexOf(upper)]!.id);
    else if (/^[1-6]$/.test(key) && question.options[Number(key) - 1]) onSelect(question.id, question.options[Number(key) - 1]!.id);
    else if (key === "Enter" && practice && !review && target.tagName !== "BUTTON" && target.tagName !== "A") void onCheck(question.id);
    else if (upper === "N") step(1);
    else if (upper === "P") step(-1);
    else if (upper === "U") goNextUnanswered();
    else if (upper === "M" && !review) onFlag(question.id);
    else if (upper === "S") onSave(question);
    else if (upper === "V") setMcqPrefs({ layout: layout === "focus" ? "continuous" : "focus" });
    else if (key === "?") setShortcutsOpen(true);
    else if (key === "Escape" && calcOpen) setCalcOpen(false);
    else handled = false;
    if (handled) event.preventDefault();
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event);
    document.addEventListener("keydown", listener);
    return () => document.removeEventListener("keydown", listener);
  }, []);

  /* ---------- Full screen ---------- */

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    else void rootRef.current?.requestFullscreen?.().catch(() => {});
  };

  /* ---------- Panel resizing ---------- */

  const resizeFrom = useRef<{ x: number; width: number } | null>(null);
  const onResizeKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 48 : 16;
    if (event.key === "ArrowLeft") setMcqPrefs({ panelWidth: prefs.panelWidth + step });
    else if (event.key === "ArrowRight") setMcqPrefs({ panelWidth: prefs.panelWidth - step });
    else if (event.key === "Home") setMcqPrefs({ panelWidth: PANEL_MAX });
    else if (event.key === "End") setMcqPrefs({ panelWidth: PANEL_MIN });
    else return;
    event.preventDefault();
  };

  /* ---------- Rendering ---------- */

  // In review both modes show the time used, matching the timer's spoken label.
  const timerText =
    review && attempt.result
      ? formatClock(attempt.result.timeMs)
      : attempt.mode === "exam"
        ? remaining !== null
          ? formatClock(remaining)
          : "—"
        : formatClock(elapsed);
  const timerLabel =
    attempt.mode === "exam"
      ? review
        ? `Time used ${spokenDuration(attempt.result?.timeMs ?? elapsed)}`
        : `Time left ${spokenDuration(remaining ?? 0)}`
      : `${paused ? "Paused at" : "Time"} ${spokenDuration(review && attempt.result ? attempt.result.timeMs : elapsed)}`;
  const lowTime = attempt.mode === "exam" && !review && remaining !== null && remaining <= 300_000;
  const showTimer = attempt.mode === "exam" || prefs.showTimer || review;
  const navOpen = wide ? prefs.navOpen : false;
  const identifier = meta?.identifier ?? attempt.title;
  const subtitle = [modeLabel(attempt.mode), meta ? `${meta.subjectName} ${meta.code}` : `${sourceLabel(attempt.source)} · ${ctx.subjectLabel}`].join(" · ");

  const linksById = useMemo(() => new Map((questions ?? []).map((question) => [question.id, linksFor(question)])), [questions, linksFor]);

  /* ---------- Study assistant (1B.7) ---------- */

  // Never during an exam in progress: no session, so no launcher, entry points or panel.
  const examLive = attempt.mode === "exam" && !review;
  const assistUi = useAssistantUi();
  const [assistQ, setAssistQ] = useState<string | null>(null);
  const assistSessionFor = (questionId: string | null) => {
    if (examLive || !questions || !questionId) return null;
    const index = questions.findIndex((entry) => entry.id === questionId);
    const question = questions[index];
    if (!question) return null;
    const links = linksById.get(question.id)!;
    const check = attempt.checked[question.id];
    const chosen = attempt.answers[question.id] ?? null;
    const answerShown = review || attempt.revealed.includes(question.id) || Boolean(practice && check?.lastCorrect && chosen === check.last);
    const built = mcqAssistantSession({
      subjectKey: ctx.subjectKey,
      question,
      number: index + 1,
      setLabel: identifier,
      resourceId: attempt.paperId ?? attempt.id,
      answerShown,
      key: keysAllowed ? (keys?.get(question.id) ?? null) : null,
      chosen,
      topicTitle: links.topicName ?? "this topic",
      links: { note: links.notesHref ?? undefined, questions: links.practiseHref ?? undefined, flashcards: links.flashcardsHref ?? undefined },
      video: links.video ? { title: links.video.video.title, href: links.video.href } : null,
    });
    if (!practice || answerShown) return built;
    // "Go to Flash Reveal": focus moves to the question's button; the student decides, the assistant never reveals.
    const findReveal = () => {
      go(index, { focus: false });
      requestAnimationFrame(() => document.querySelector<HTMLElement>(`#q-${index + 1} .mq-reveal`)?.focus());
    };
    return { ...built, controls: { "reveal-answer": { label: "Go to Flash Reveal (no mark)", run: findReveal } } };
  };
  const assistant = assistSessionFor(assistQ && attempt.questionIds.includes(assistQ) ? assistQ : currentId);
  const canAssist = !examLive && Boolean(questions);
  // The assistant and a side panel share the right-hand side: one at a time.
  const assistShown = canAssist && assistUi.open;
  // Cards are memoised, so they get one stable handler that reads the latest builder.
  const assistFor = useRef(assistSessionFor);
  useLayoutEffect(() => {
    assistFor.current = assistSessionFor;
  });
  const onAssist = useCallback((questionId: string, action: "hint" | "explain-mistake") => {
    setAssistQ(questionId);
    // The assistant takes the right-hand side: a side panel steps aside while it is open.
    const next = assistFor.current(questionId);
    if (next) openAssistant(next.context.key, { action, text: ACTIONS[action].label });
  }, []);
  // Props shared by every card; each card's own slice of the attempt is compared in QuestionCard.
  const shared = {
    total,
    attempt,
    locked,
    review,
    inkBase,
    settings,
    editNoteId,
    canShowInPaper: hasDocs && Boolean(meta),
    scrollable: prefs.zoom > 1,
    onEditNote: setEditNoteId,
    onActivate,
    onSelect,
    onClear,
    onStrike,
    onFlag,
    onSave,
    onCheck,
    onReveal,
    onTryAgain,
    onNote,
    onRough: toggleRough,
    onShowInPaper,
    onAssist: examLive ? null : onAssist,
  };
  const card = (question: McqQuestion, index: number, withStimulus: boolean) => (
    <QuestionCard
      {...shared}
      question={question}
      index={index}
      stimulus={withStimulus && question.stimulusId ? (stimuli.get(question.stimulusId) ?? null) : null}
      settled={isSettled(attempt, question.id)}
      outcome={attempt.result?.perQuestion[question.id] ?? null}
      keyInfo={keysAllowed ? (keys?.get(question.id) ?? null) : null}
      checking={checking === question.id}
      saved={savedIds.has(question.id)}
      roughOpen={rough.has(question.id)}
      links={linksById.get(question.id)!}
    />
  );

  const navigator = questions ? (
    <Navigator
      questions={questions}
      states={states}
      current={current}
      review={review}
      practice={practice}
      onGo={(index) => {
        setNavDrawer(false);
        go(index, { focus: true });
      }}
      onNextUnanswered={() => {
        setNavDrawer(false);
        goNextUnanswered();
      }}
      onNextIncorrect={() => {
        setNavDrawer(false);
        nextIncorrect();
      }}
    />
  ) : null;

  const answerSheet = questions ? (
    <AnswerSheet
      questions={questions}
      attempt={attempt}
      states={states}
      current={current}
      canAnswer={canAnswer}
      onSelect={onSelect}
      onClear={onClear}
      onGo={(index) => {
        setSideDrawer(null);
        go(index, { focus: true });
      }}
      onSubmit={review ? null : () => setSubmitOpen(true)}
    />
  ) : null;

  const help = (
    <div className="mqhelp">
      <h3>How this works</h3>
      <ul>
        <li>Choose an answer by clicking its letter or its text, or press A–{(questions?.[current]?.options.at(-1)?.id ?? "D").toUpperCase()}.</li>
        <li>{meta?.conditions.join(". ") ?? "One mark per question. No marks taken away for wrong answers"}.</li>
        {practice ? (
          <li>Check an answer to see if it&rsquo;s right. The first check decides the mark; Flash Reveal shows the answer but scores no mark.</li>
        ) : (
          <li>Answers, marks and explanations appear after you submit. The countdown keeps running if you leave the page.</li>
        )}
        <li>In the one-at-a-time view, swipe or drag the card left for the next question and right for the previous one.</li>
        <li>Annotations and rough work stay with each question at any zoom or window size.</li>
      </ul>
      {review || practice ? (
        questions?.[current] ? (
          <p className="mqhelp__links">
            {linksFor(questions[current]).notesHref ? (
              <Link href={linksFor(questions[current]).notesHref!}>Revision notes: {linksFor(questions[current]).topicName}</Link>
            ) : null}
          </p>
        ) : null
      ) : (
        <p className="mqhelp__note">Study help, notes and the assistant are hidden during an exam.</p>
      )}
      <button type="button" className="btn btn--sm btn--neutral" onClick={() => setShortcutsOpen(true)}>
        <Keyboard width={16} height={16} strokeWidth={2} aria-hidden="true" />
        Keyboard shortcuts
      </button>
    </div>
  );

  const documentView =
    hasDocs && meta ? <DocumentPanel docs={docs} current={docs.some((d) => d.kind === docKind) ? docKind : "qp"} onCurrentChange={setDocKind} request={paneRequest} /> : null;

  const panelTabs: readonly { id: McqPanel; label: string }[] = [
    { id: "sheet", label: "Answer sheet" },
    ...(hasDocs ? [{ id: "document" as const, label: "Paper" }] : []),
    { id: "help", label: "Help" },
  ];
  const panelBody = (which: McqPanel) => (which === "sheet" ? answerSheet : which === "document" ? documentView : help);

  const timer = showTimer ? (
    <div className="mqw-timer" data-low={lowTime ? "" : undefined} data-paused={paused ? "" : undefined} role="timer" aria-label={timerLabel}>
      <Timer width={16} height={16} strokeWidth={2} aria-hidden="true" />
      <span aria-hidden="true">{timerText}</span>
      {paused ? <span className="mqw-timer__tag" aria-hidden="true">Paused</span> : null}
    </div>
  ) : null;

  const moreMenu = (
    <Menu
      trigger={
        <button type="button" className="ws-hbtn mqw-more" aria-label="More options" title="More options">
          <MoreHorizontal width={18} height={18} strokeWidth={2} aria-hidden="true" />
        </button>
      }
    >
      {!wide ? (
        <>
          <MenuLabel>View</MenuLabel>
          <MenuCheckboxItem checked={layout === "focus"} onCheckedChange={(on) => setMcqPrefs({ layout: on ? "focus" : "continuous" })}>
            One question at a time
          </MenuCheckboxItem>
          <MenuCheckboxItem checked={annotate} onCheckedChange={setAnnotate}>
            Annotate questions
          </MenuCheckboxItem>
          <MenuItem onClick={() => setZoom(1)} disabled={zoomIndex >= ZOOM_STEPS.length - 1} closeOnClick={false}>
            <Plus width={18} height={18} strokeWidth={2} aria-hidden="true" />
            Zoom in ({Math.round(prefs.zoom * 100)}%)
          </MenuItem>
          <MenuItem onClick={() => setZoom(-1)} disabled={zoomIndex <= 0} closeOnClick={false}>
            <Minus width={18} height={18} strokeWidth={2} aria-hidden="true" />
            Zoom out
          </MenuItem>
          {hasDocs ? (
            <MenuItem onClick={() => openPanel("document")}>
              <FileText width={18} height={18} strokeWidth={2} aria-hidden="true" />
              Open the question paper
            </MenuItem>
          ) : null}
          <MenuItem onClick={() => openPanel("help")}>
            <Wrench width={18} height={18} strokeWidth={2} aria-hidden="true" />
            Help
          </MenuItem>
          <MenuSeparator />
        </>
      ) : null}
      {ctx.calculator ? (
        <MenuItem onClick={() => setCalcOpen((open) => !open)}>
          <CalculatorIcon width={18} height={18} strokeWidth={2} aria-hidden="true" />
          {calcOpen ? "Close calculator" : "Calculator"}
        </MenuItem>
      ) : null}
      {practice && !review ? (
        <>
          <MenuItem onClick={() => update((a) => (paused ? resume(a, Date.now()) : pause(a, Date.now())))}>
            {paused ? <Play width={18} height={18} strokeWidth={2} aria-hidden="true" /> : <Pause width={18} height={18} strokeWidth={2} aria-hidden="true" />}
            {paused ? "Resume timer" : "Pause timer"}
          </MenuItem>
          <MenuCheckboxItem checked={prefs.showTimer} onCheckedChange={(on) => setMcqPrefs({ showTimer: on })}>
            Show timer
          </MenuCheckboxItem>
        </>
      ) : null}
      {!review ? (
        <MenuCheckboxItem checked={prefs.autoAdvance} onCheckedChange={(on) => setMcqPrefs({ autoAdvance: on })}>
          Move on after answering (one-at-a-time view)
        </MenuCheckboxItem>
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
      <MenuLabel>{saveStatusText(saveStatus)}</MenuLabel>
    </Menu>
  );

  let body: ReactNode;
  if (content.status === "loading") {
    body = (
      <div className="mqw-loading" role="status">
        <Skeleton className="mqw-skel" />
        <span className="sr-only">Loading questions</span>
      </div>
    );
  } else if (content.status === "error") {
    body = (
      <div className="state mq-state mqw-state" role="alert">
        <p className="state__title">The questions didn&rsquo;t load</p>
        <p>Your answers are safe in this tab. Check your connection and try again.</p>
        <div className="ph__ctas">
          <button type="button" className="btn btn--md btn--outline" onClick={() => setContentTry((n) => n + 1)}>
            Try again
          </button>
        </div>
      </div>
    );
  } else if (layout === "focus") {
    const question = content.questions[current]!;
    body = (
      <div className="mqw-focus mqw-item" data-index={current}>
        <SwipeDeck ref={deckRef} index={current} total={total} disabled={annotate} reducedMotion={reducedMotion} onNavigate={(direction) => go(current + direction, { focus: true })}>
          {card(question, current, true)}
        </SwipeDeck>
        {/* On smaller screens the dock carries Previous and Next, so the pager keeps only the place and the last step. */}
        <nav className="mqw-pager" aria-label="Question navigation" data-compact={wide ? undefined : ""}>
          {wide ? (
            <button type="button" className="btn btn--md btn--neutral" onClick={() => step(-1)} disabled={current === 0}>
              <ChevronLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
              Previous
            </button>
          ) : null}
          <span className="mqw-pager__pos">
            {current + 1} / {total}
            {wide || current >= total - 1 ? null : <span className="mqw-pager__hint"> · Swipe the card for the next question</span>}
          </span>
          {current < total - 1 ? (
            wide ? (
              <button type="button" className="btn btn--md btn--primary" onClick={() => step(1)}>
                Next
                <ChevronRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
              </button>
            ) : null
          ) : review ? (
            <Link href={resultsHref} className="btn btn--md btn--primary">
              Results
            </Link>
          ) : (
            <button type="button" className="btn btn--md btn--primary" onClick={() => setSubmitOpen(true)}>
              Review and submit
            </button>
          )}
        </nav>
      </div>
    );
  } else {
    body = (
      <ol className="mqw-list">
        {content.questions.map((question, index) => {
          const previous = content.questions[index - 1];
          const firstOfGroup = Boolean(question.stimulusId && previous?.stimulusId !== question.stimulusId);
          return (
            <li key={question.id} className="mqw-item" data-index={index} data-current={index === current ? "" : undefined}>
              {card(question, index, firstOfGroup)}
            </li>
          );
        })}
        <li className="mqw-end">
          {review ? (
            <Link href={resultsHref} className="btn btn--md btn--primary">
              Back to results
            </Link>
          ) : (
            <>
              <p>
                {answered} of {total} answered.
              </p>
              <button type="button" className="btn btn--md btn--primary" onClick={() => setSubmitOpen(true)}>
                Review and submit
              </button>
            </>
          )}
        </li>
      </ol>
    );
  }

  return (
    <div
      ref={rootRef}
      className="ws mqw"
      data-layout={layout}
      data-annotate={annotate ? "" : undefined}
      data-pages={darkPages ? "dark" : "light"}
      data-review={review ? "" : undefined}
      data-expanded={expanded && wide && panel ? "" : undefined}
    >
      <header className="ws-head mqw-head">
        <Link href={back} className="ws-back mqw-back" aria-label={returnLabel(back)}>
          <ArrowLeft width={20} height={20} strokeWidth={2} aria-hidden="true" />
          <span className="ws-back__text">Back</span>
        </Link>
        {wide ? (
          <button
            type="button"
            className="ws-ibtn ws-ibtn--line"
            aria-pressed={navOpen}
            aria-label={navOpen ? "Hide the question navigator" : "Show the question navigator"}
            title={navOpen ? "Hide navigator" : "Show navigator"}
            onClick={() => setMcqPrefs({ navOpen: !prefs.navOpen })}
          >
            {navOpen ? <PanelLeftClose width={18} height={18} strokeWidth={2} aria-hidden="true" /> : <PanelLeftOpen width={18} height={18} strokeWidth={2} aria-hidden="true" />}
          </button>
        ) : null}
        <div className="ws-head__title mqw-title">
          <h1 id={titleId} tabIndex={-1}>
            {identifier}
            <HeadTag>{review ? "Review" : modeLabel(attempt.mode)}</HeadTag>
          </h1>
          <p>{subtitle} · Synthetic sample</p>
        </div>
        <p className="mqw-count" aria-label={`${answered} of ${total} answered`}>
          <span aria-hidden="true">
            {answered}/{total}
          </span>
        </p>
        {timer}
        <div className="ws-head__actions mqw-actions">
          {wide ? (
            <>
              <div className="ws-switch mqw-view" role="radiogroup" aria-label="View">
                <ViewOption active={layout === "continuous"} onSelect={() => setMcqPrefs({ layout: "continuous" })} icon={<Rows3 width={16} height={16} strokeWidth={2} aria-hidden="true" />} label="All questions" />
                <ViewOption active={layout === "focus"} onSelect={() => setMcqPrefs({ layout: "focus" })} icon={<Square width={16} height={16} strokeWidth={2} aria-hidden="true" />} label="One at a time" />
              </div>
              <button type="button" className="ws-hbtn" aria-pressed={annotate} onClick={() => setAnnotate((on) => !on)} title="Draw and highlight on the questions">
                <PenLine width={18} height={18} strokeWidth={2} aria-hidden="true" />
                <span>Annotate</span>
              </button>
              <div className="mqw-zoom" role="group" aria-label="Question zoom">
                <button type="button" className="ws-ibtn" aria-label="Zoom out" title="Zoom out" disabled={zoomIndex <= 0} onClick={() => setZoom(-1)}>
                  <Minus width={16} height={16} strokeWidth={2} aria-hidden="true" />
                </button>
                <span className="mqw-zoom__v" aria-live="polite">
                  {Math.round(prefs.zoom * 100)}%
                </span>
                <button type="button" className="ws-ibtn" aria-label="Zoom in" title="Zoom in" disabled={zoomIndex >= ZOOM_STEPS.length - 1} onClick={() => setZoom(1)}>
                  <Plus width={16} height={16} strokeWidth={2} aria-hidden="true" />
                </button>
              </div>
              {ctx.calculator ? (
                <button type="button" className="ws-ibtn ws-ibtn--line" aria-pressed={calcOpen} aria-label="Calculator" title="Calculator" onClick={() => setCalcOpen((open) => !open)}>
                  <CalculatorIcon width={18} height={18} strokeWidth={2} aria-hidden="true" />
                </button>
              ) : null}
              <button
                type="button"
                className="ws-ibtn ws-ibtn--line"
                aria-pressed={Boolean(panel) && !assistShown}
                aria-label={panel ? "Hide the side panel" : "Show the side panel"}
                title={panel ? "Hide side panel" : "Show side panel"}
                onClick={() => {
                  if (assistShown) {
                    assistantUi.close();
                    setMcqPrefs({ panel: prefs.panel ?? "sheet" });
                  } else setMcqPrefs({ panel: prefs.panel ? null : "sheet" });
                }}
              >
                {panel ? <PanelRightClose width={18} height={18} strokeWidth={2} aria-hidden="true" /> : <PanelRightOpen width={18} height={18} strokeWidth={2} aria-hidden="true" />}
              </button>
            </>
          ) : null}
          {canAssist ? <AssistantLauncher small label="Assistant" className="mqw-asst" /> : null}
          {moreMenu}
          {review ? (
            <Link href={resultsHref} className="btn btn--sm btn--primary mqw-submit">
              <ClipboardCheck width={16} height={16} strokeWidth={2} aria-hidden="true" />
              <span>Results</span>
            </Link>
          ) : (
            <button type="button" className="btn btn--sm btn--primary mqw-submit" onClick={() => setSubmitOpen(true)} disabled={locked && attempt.mode === "exam"}>
              <Send width={16} height={16} strokeWidth={2} aria-hidden="true" />
              <span>Submit</span>
            </button>
          )}
        </div>
      </header>

      {annotate ? (
        <AnnotationToolbar
          settings={ink}
          onSettingsChange={setInk}
          docKey={currentInkKey}
          docLabel={`Question ${current + 1}`}
          state={currentInk}
          onAddNote={addNote}
        />
      ) : null}

      {toast ? (
        <div className="mqw-toast" aria-hidden="true">
          <Timer width={16} height={16} strokeWidth={2} />
          {toast}
        </div>
      ) : null}
      {advance ? (
        <div className="mqw-advance" role="status">
          <span>Next question in {advance.left} s</span>
          <button type="button" className="mq-textbtn" onClick={cancelAdvance}>
            Stay here
          </button>
          <button type="button" className="mq-textbtn" onClick={() => advanceTo(advance.target)}>
            Go now
          </button>
        </div>
      ) : null}
      {review ? (
        <p className="mqw-banner">
          Reviewing a submitted attempt: {attempt.result ? `${attempt.result.marks}/${attempt.result.maxMarks} marks` : ""}. Answers can&rsquo;t be changed.
        </p>
      ) : null}

      <div className="ws-body mqw-body">
        {navOpen ? (
          <nav className="mqw-nav" aria-label="Questions">
            {navigator}
          </nav>
        ) : null}
        <main ref={mainRef} className="mqw-main" style={scaleStyle} aria-labelledby={titleId} data-layout={layout} data-scrolling={prefs.zoom > 1 ? "" : undefined}>
          {body}
          <p className="mqw-foot">{saveStatusText(saveStatus)} · Original sample questions, not a real paper</p>
        </main>
        {wide && panel && !assistShown ? (
          <aside className="mqw-side" style={{ width: expanded ? undefined : prefs.panelWidth }} aria-label="Side panel">
            <div
              className="mqw-resize"
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize the side panel"
              aria-valuemin={PANEL_MIN}
              aria-valuemax={PANEL_MAX}
              aria-valuenow={prefs.panelWidth}
              tabIndex={0}
              onKeyDown={onResizeKey}
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId);
                resizeFrom.current = { x: event.clientX, width: prefs.panelWidth };
              }}
              onPointerMove={(event) => {
                if (!resizeFrom.current) return;
                setMcqPrefs({ panelWidth: resizeFrom.current.width + (resizeFrom.current.x - event.clientX) });
              }}
              onPointerUp={() => (resizeFrom.current = null)}
              onPointerCancel={() => (resizeFrom.current = null)}
            />
            <PanelTabs tabs={panelTabs} active={panel} onSelect={(id) => setMcqPrefs({ panel: id })} expanded={expanded} onExpand={() => setExpanded((on) => !on)} onClose={() => setMcqPrefs({ panel: null })} />
            <div className="mqw-side__body" role="tabpanel" aria-label={panelTabs.find((tab) => tab.id === panel)?.label}>
              {panelBody(panel)}
            </div>
          </aside>
        ) : null}
        {calcOpen && ctx.calculator ? <Calculator onClose={() => setCalcOpen(false)} /> : null}
      </div>

      {!wide ? (
        <nav className="mqw-dock" aria-label="Workspace">
          {layout === "focus" ? (
            <button type="button" className="mqw-dock__btn" onClick={() => step(-1)} disabled={current === 0} aria-label="Previous question">
              <ChevronLeft width={20} height={20} strokeWidth={2} aria-hidden="true" />
            </button>
          ) : null}
          <button type="button" className="mqw-dock__btn mqw-dock__btn--wide" onClick={() => setNavDrawer(true)} aria-haspopup="dialog">
            <ListOrdered width={18} height={18} strokeWidth={2} aria-hidden="true" />
            <span>Questions</span>
          </button>
          <button type="button" className="mqw-dock__btn mqw-dock__btn--wide" onClick={() => openPanel("sheet")} aria-haspopup="dialog" aria-label="Answer sheet">
            <ListChecks width={18} height={18} strokeWidth={2} aria-hidden="true" />
            <span className="mqw-dock__long">Answer sheet</span>
            <span className="mqw-dock__short">Answers</span>
          </button>
          {layout === "focus" ? (
            <button type="button" className="mqw-dock__btn" onClick={() => step(1)} disabled={current >= total - 1} aria-label="Next question">
              <ChevronRight width={20} height={20} strokeWidth={2} aria-hidden="true" />
            </button>
          ) : null}
        </nav>
      ) : null}

      <ModalDialog open={navDrawer && !wide} onOpenChange={setNavDrawer} title="Questions" placement="drawer-left" className="mqw-drawer">
        <div className="mqw-drawer__body">{navigator}</div>
      </ModalDialog>
      <ModalDialog
        open={Boolean(sideDrawer) && !wide}
        onOpenChange={(open) => !open && setSideDrawer(null)}
        title={sideDrawer === "help" ? "Help" : sideDrawer === "document" ? "Question paper" : "Answer sheet"}
        placement="drawer-right"
        className="mqw-drawer"
      >
        <div className="mqw-drawer__body">{sideDrawer ? panelBody(sideDrawer) : null}</div>
      </ModalDialog>
      <ModalDialog open={docSheet && phone} onOpenChange={setDocSheet} title="Question paper" placement="sheet" className="mqw-docsheet">
        <div className="mqw-docsheet__head">
          <button type="button" className="ws-back" onClick={() => setDocSheet(false)}>
            <ArrowLeft width={20} height={20} strokeWidth={2} aria-hidden="true" />
            <span>Back to questions</span>
          </button>
        </div>
        <div className="mqw-docsheet__body">{docSheet ? documentView : null}</div>
      </ModalDialog>

      <SubmitDialog
        open={submitOpen && !review}
        onOpenChange={(open) => {
          setSubmitOpen(open);
          if (!open && submitState === "error") setSubmitState("idle");
        }}
        summary={summary}
        state={submitState}
        onSubmit={() => void submit("manual")}
        onGoTo={(number) => {
          setSubmitOpen(false);
          go(number - 1, { focus: true });
        }}
      />
      <TimeUpDialog
        open={timeUp !== null}
        state={timeUp ?? "marking"}
        resultsHref={resultsHref}
        onRetry={() => void submit("time")}
      />
      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
      <AssistantHost session={assistant} />

      <div className="sr-only" aria-live="polite">
        {announcement.assertive ? "" : <span key={announcement.n}>{announcement.text}</span>}
      </div>
      <div className="sr-only" aria-live="assertive">
        {announcement.assertive ? <span key={announcement.n}>{announcement.text}</span> : ""}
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

function PanelTabs({
  tabs,
  active,
  onSelect,
  expanded,
  onExpand,
  onClose,
}: {
  tabs: readonly { id: McqPanel; label: string }[];
  active: McqPanel;
  onSelect: (id: McqPanel) => void;
  expanded: boolean;
  onExpand: () => void;
  onClose: () => void;
}) {
  return (
    <div className="mqw-side__head">
      <div className="mqw-tabs" role="tablist" aria-label="Side panel">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={tab.id === active}
            tabIndex={tab.id === active ? 0 : -1}
            className="mqw-tab"
            onClick={() => onSelect(tab.id)}
            onKeyDown={(event) => {
              const index = tabs.findIndex((t) => t.id === tab.id);
              const delta = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
              if (!delta) return;
              event.preventDefault();
              const next = tabs[(index + delta + tabs.length) % tabs.length]!;
              onSelect(next.id);
              requestAnimationFrame(() => (event.currentTarget.parentElement?.querySelector<HTMLElement>(`[aria-selected="true"]`))?.focus());
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <button type="button" className="ws-ibtn" aria-pressed={expanded} aria-label={expanded ? "Narrow the side panel" : "Widen the side panel"} title={expanded ? "Narrow" : "Widen"} onClick={onExpand}>
        {expanded ? <Minimize2 width={16} height={16} strokeWidth={2} aria-hidden="true" /> : <Maximize2 width={16} height={16} strokeWidth={2} aria-hidden="true" />}
      </button>
      <button type="button" className="ws-ibtn" aria-label="Close the side panel" title="Close" onClick={onClose}>
        <PanelRightClose width={16} height={16} strokeWidth={2} aria-hidden="true" />
      </button>
    </div>
  );
}
