"use client";

import { useMedia } from "@/components/mcq/solver/use-solver-env";
import type { ToolSettings } from "@/components/workspace/annotations/annotation-layer";
import { annotationStore } from "@/components/workspace/annotations/store";
import { HeadTag } from "@/components/workspace/head-tag";
import { SAMPLE_STUDENT_CONTEXT } from "@/data/learner";
import { INTERACTIVE_PAPERS, loadPaperScheme } from "@/data/papers/interactive/catalog";
import { fieldKey, workingKey, type InteractivePaper, type PaperPart, type PaperScheme } from "@/data/papers/interactive/model";
import { aiMarkingAccess, samplePlanHolding, type AiMarkingProductRef, type ProductEntitlement } from "@/lib/access/ai-marking-access";
import { useProductEntitlements } from "@/lib/account/owned-items";
import type { PartAnswer } from "@/lib/learning/records";
import { useLearnerSession } from "@/lib/learner-state";
import { useStudyOwner } from "@/lib/owner";
import {
  aiMarkingService,
  answerKey,
  hasAnswerText,
  inlineText,
  loadPurchaseScenario,
  partAnswerText,
  requestAiMarking,
  useAiPurchaseScenario,
  type AiPurchaseScenario,
} from "@/lib/papers/ai-marking";
import {
  attemptTotals,
  awardPoints,
  checkPart,
  createPaperAttempt,
  finishAttempt,
  hasWork,
  newPaperAttemptId,
  reopenPartMarks,
  savePartMarks,
  setAnswer,
  setInked,
  type PaperAttempt,
} from "@/lib/papers/attempt";
import { paperAttemptsStore, putPaperAttempt, startPaperAttempt, usePaperAttempts } from "@/lib/papers/store";
import { routes } from "@/lib/routes";
import { useHydrated } from "@/lib/tab-store";
import type { SolvedPaperGap, SolvedQuestionCrop } from "@/lib/yearly-solved-papers/model";
import type { SolvedPaperSolutionMap } from "@/lib/yearly-solved-papers/to-interactive";
import { ModalDialog, Skeleton } from "@papacambridge/ui";
import { Menu, MenuItem, MenuLabel, MenuLinkItem, MenuSeparator } from "@papacambridge/ui/menu";
import { AlertTriangle, ArrowLeft, BookOpen, ChevronDown, FileText, Flag, History, ListOrdered, MoreHorizontal, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { AiPreviewMenuItems, aiPreviewStore, type AiEntry, type AiGate } from "./ai-marking";
import { aiButtonId, PaperQuestionView, partDomId, partHeadingId, type AiContext, type PaperActions, type SchemeState } from "./paper-question";
import { PartNavigator } from "./part-navigator";

/*
 * Answering a retyped past paper online (option B prototype). The full-window workspace shares the
 * reader's and the mock workspace's header and navigator patterns: Back, the paper's name, the
 * student's running total, the original PDF one click away, More options and the theme. The paper
 * itself is a printed-page layout from 721px (question numbers in the margin, marks on the right)
 * and one plain column on phones, with an answer box under every part either way.
 *
 * Attempts are kept on this device (`lib/papers/store.ts`) and resume after the browser closes.
 * Until the student first answers, the page holds an unsaved draft, so a visit alone stores nothing.
 *
 * AI marking (owner brief, 14 Dec 2026): who may use it comes from `aiMarkingAccess`; its results are
 * held here in memory for this visit only, keyed by attempt and part, never written to the attempt,
 * the running total or progress (keeping them is a retention decision not yet made).
 */

export interface AnswerContext {
  readonly subjectLabel: string;
  /** "May June 2025 · Paper 42". */
  readonly paperLabel: string;
  readonly readerHref: string;
  readonly backHref: string;
  readonly backLabel: string;
  /** Where "See My progress" goes. */
  readonly progressHref: string;
  /** Products whose purchase includes AI marking for this paper (owner brief §4, 14 Dec 2026), from the server. */
  readonly aiMarkingProducts?: readonly AiMarkingProductRef[];
  /** True when rendering an actual supplied paper (`subjects/` JSON) rather than a synthetic sample. */
  readonly isActualPaper?: boolean;
  /** Optional link to the read-only Yearly Solved Past Paper view for this exact paper. */
  readonly solvedPaperHref?: string | null;
}

const dateText = (ms: number) => new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

function useReducedMotion() {
  return useMedia("(prefers-reduced-motion: reduce)");
}

export function PaperAnswerWorkspace({
  paper,
  ctx,
  attemptParam,
  partParam,
  solvedSolutions,
  solvedScheme,
  gaps = [],
  referencePages = [],
}: {
  paper: InteractivePaper;
  ctx: AnswerContext;
  attemptParam: string | null;
  partParam: string | null;
  /** Actual supplied worked solutions (`subjects/` JSON) revealed on Check. */
  solvedSolutions?: SolvedPaperSolutionMap;
  /** Pre-built scheme matching `solvedSolutions`, avoiding a dynamic client import of the maths sample scheme. */
  solvedScheme?: PaperScheme;
  /** Source content notes/gaps from the supplied JSON, if any. */
  gaps?: readonly SolvedPaperGap[];
  /** Front-matter reference pages (Data & Formulae, Case Studies, Appendices) from PDF. */
  referencePages?: readonly SolvedQuestionCrop[];
}) {
  const hydrated = useHydrated();
  const { owner } = useStudyOwner();
  const router = useRouter();
  const wide = useMedia("(min-width: 1061px)");
  const phone = useMedia("(max-width: 720px)");
  const reduced = useReducedMotion();
  const titleId = useId();
  const all = usePaperAttempts(owner);
  const mine = useMemo(() => all.filter((attempt) => attempt.paper.id === paper.id), [all, paper.id]);
  const [seed] = useState(() => ({ id: newPaperAttemptId(), at: Date.now() }));
  const draft = useMemo(() => createPaperAttempt(paper, owner, seed.at, seed.id), [paper, owner, seed]);
  const [viewId, setViewId] = useState<string | null>(attemptParam);
  const viewed = viewId ? (mine.find((attempt) => attempt.id === viewId) ?? null) : null;
  const open = mine.find((attempt) => attempt.status === "open") ?? null;
  const attempt: PaperAttempt = viewed ?? open ?? draft;
  const stored = attempt !== draft;
  const earlier = mine.filter((entry) => entry.status === "finished" && entry.id !== attempt.id);

  const [schemeResult, setSchemeResult] = useState<SchemeState | null>(null);
  const [schemeWanted, setSchemeWanted] = useState(false);
  const [tool, setTool] = useState<ToolSettings["tool"]>(null);
  const [navOpen, setNavOpen] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [restartOpen, setRestartOpen] = useState(false);
  const [resumeDismissed, setResumeDismissed] = useState(Boolean(partParam));
  const mainRef = useRef<HTMLElement>(null);
  const settings: ToolSettings = { tool, color: "blue", width: 1 };
  const totals = attemptTotals(attempt);
  const lastPart = attempt.parts[attempt.parts.length - 1]?.id ?? "";

  /* ---------- AI marking: who may use it ---------- */

  const learner = useLearnerSession();
  // The listed paper this is (year, paper, variant): what a purchase must cover.
  const paperRef = INTERACTIVE_PAPERS.find((entry) => entry.id === paper.id) ?? null;
  // The student's purchases: My Library's, or a reviewer's sample purchases for this page (PC_FIXTURES only).
  const libraryPurchases = useProductEntitlements();
  const scenario = useAiPurchaseScenario();
  const [scenarioPurchases, setScenarioPurchases] = useState<{ readonly id: AiPurchaseScenario; readonly list: readonly ProductEntitlement[] } | null>(null);
  useEffect(() => {
    if (scenario === "library") return;
    let live = true;
    loadPurchaseScenario(scenario).then(
      (list) => live && setScenarioPurchases({ id: scenario, list }),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [scenario]);
  const purchases = scenario === "library" ? libraryPurchases : scenarioPurchases?.id === scenario ? scenarioPurchases.list : null;
  const access = aiMarkingAccess(
    learner.status === "loading" || purchases === null
      ? null
      : learner.status === "signed-out"
        ? { signedIn: false, entitlements: [], plan: null }
        : { signedIn: true, entitlements: purchases, plan: samplePlanHolding(learner.session.accessState, learner.session.profile, SAMPLE_STUDENT_CONTEXT) },
    paperRef,
  );
  const gate: AiGate =
    aiMarkingService() === "unavailable"
      ? { kind: "unavailable" }
      : access.status === "checking"
        ? { kind: "checking" }
        : access.status === "open"
          ? { kind: "open", via: access.via }
          : { kind: "locked", reason: access.reason, product: access.product };

  /* ---------- Saving ---------- */

  const commit = useCallback(
    (change: (current: PaperAttempt) => PaperAttempt) => {
      const current = paperAttemptsStore.read().find((entry) => entry.id === attempt.id) ?? attempt;
      const next = change(current);
      if (next !== current) putPaperAttempt(next);
    },
    [attempt],
  );

  // The mark scheme loads on the first Check, or at once when a resumed attempt has checked parts.
  const schemeNeeded = !solvedScheme && (schemeWanted || attempt.checked.length > 0);
  useEffect(() => {
    if (!schemeNeeded || schemeResult) return;
    let live = true;
    loadPaperScheme(paper.id).then(
      (loaded: PaperScheme | null) => live && setSchemeResult(loaded ? { status: "ready", scheme: loaded } : { status: "error" }),
      () => live && setSchemeResult({ status: "error" }),
    );
    return () => {
      live = false;
    };
  }, [schemeNeeded, schemeResult, paper.id]);
  const scheme: SchemeState = solvedScheme
    ? { status: "ready", scheme: solvedScheme }
    : (schemeResult ?? { status: schemeNeeded ? "loading" : "idle" });
  const loadScheme = () => {
    setSchemeWanted(true);
    setSchemeResult(null);
  };

  /* ---------- AI marking: results, apart from the attempt ---------- */

  const [aiEntries, setAiEntries] = useState<Readonly<Record<string, AiEntry>>>({});
  const aiToken = useRef(0);
  // Another account, another set of results: nothing carries over when the demo account changes.
  const [aiOwner, setAiOwner] = useState(owner);
  if (aiOwner !== owner) {
    setAiOwner(owner);
    setAiEntries({});
  }
  const aiKey = (attemptId: string, partId: string) => `${attemptId}#${partId}`;
  const aiFor: Record<string, AiEntry> = {};
  for (const [key, entry] of Object.entries(aiEntries)) if (key.startsWith(`${attempt.id}#`)) aiFor[key.slice(attempt.id.length + 1)] = entry;

  const runAiMarking = async (part: PaperPart) => {
    // The freshest answer: a box that just lost focus has written its last keystrokes to the store.
    const current = paperAttemptsStore.read().find((entry) => entry.id === attempt.id) ?? attempt;
    const key = aiKey(current.id, part.id);
    const answer = partAnswerText(part, current);
    if (!hasAnswerText(answer)) {
      setAiEntries((prev) => ({ ...prev, [key]: { status: "note" } }));
      return;
    }
    const snapshot = answerKey(answer);
    const token = ++aiToken.current;
    setAiEntries((prev) => ({ ...prev, [key]: { status: "marking", snapshot, token } }));
    // Only the latest request for a part may settle it.
    const settle = (entry: AiEntry) =>
      setAiEntries((prev) => {
        const now = prev[key];
        return now?.status === "marking" && now.token === token ? { ...prev, [key]: entry } : prev;
      });
    let loaded: PaperScheme | null = scheme.status === "ready" ? scheme.scheme : null;
    if (!loaded) {
      loaded = await loadPaperScheme(paper.id).catch(() => null);
      const ready = loaded;
      if (ready) setSchemeResult((prev) => prev ?? { status: "ready", scheme: ready });
    }
    if (!loaded) return settle({ status: "error", snapshot, cause: "scheme" });
    const partScheme = loaded.parts.find((entry) => entry.partId === part.id) ?? null;
    try {
      const result = await requestAiMarking(
        { paperId: paper.id, paperVersion: paper.version, schemeVersion: loaded.version, partId: part.id, answer },
        partScheme,
        aiPreviewStore.get(),
      );
      settle({ status: "done", snapshot, result });
    } catch {
      settle({ status: "error", snapshot, cause: "service" });
    }
  };

  const aiContext: AiContext = {
    gate,
    entries: aiFor,
    products: ctx.aiMarkingProducts?.length
      ? ctx.aiMarkingProducts.map((product) => ({ label: `See ${product.title}`, href: routes.product(product.slug) }))
      : [{ label: "Browse products", href: routes.products() }],
    signInHref: routes.signIn(typeof window === "undefined" ? null : window.location.pathname + window.location.search),
    paperLabel: ctx.paperLabel,
  };

  /* ---------- Moving around ---------- */

  const scrollToPart = (partId: string, smooth: boolean) => {
    // Let a closing drawer give focus back first, then move to the part.
    requestAnimationFrame(() => {
      document.getElementById(partDomId(partId))?.scrollIntoView({ block: "start", behavior: smooth ? "smooth" : "auto" });
      document.getElementById(partHeadingId(partId))?.focus({ preventScroll: true });
    });
  };
  const goTo = (partId: string) => {
    setNavOpen(false);
    scrollToPart(partId, !reduced);
  };

  // A link to a part (from My progress or the mistakes list) opens there.
  const jumped = useRef(false);
  const linked = hydrated && partParam && attempt.parts.some((part) => part.id === partParam) ? partParam : null;
  useEffect(() => {
    if (!linked || jumped.current) return;
    jumped.current = true;
    scrollToPart(linked, false);
  }, [linked]);

  const actions: PaperActions = {
    answer: (key: string, answer: PartAnswer) => commit((current) => setAnswer(current, key, answer, Date.now())),
    check: (partId) => {
      if (scheme.status === "error") setSchemeResult(null);
      setSchemeWanted(true);
      const sol = solvedSolutions?.[partId];
      commit((current) => {
        const now = Date.now();
        let next = checkPart(current, partId, now);
        // Multiple-choice parts from supplied JSON auto-score immediately when checked.
        if (sol?.correctChoice) {
          const chosen = next.answers[partId]?.choice ?? null;
          next = savePartMarks(next, partId, chosen === sol.correctChoice ? sol.marks : 0, now);
        }
        return next;
      });
    },
    award: (partId, ids) => commit((current) => awardPoints(current, partId, ids, Date.now())),
    save: (partId, score) => commit((current) => savePartMarks(current, partId, score, Date.now())),
    reopen: (partId) => commit((current) => reopenPartMarks(current, partId, Date.now())),
    ink: (questionId, has) => commit((current) => setInked(current, questionId, has, Date.now())),
    loadScheme,
    next: (partId) => {
      const index = attempt.parts.findIndex((part) => part.id === partId);
      const next = attempt.parts[index + 1];
      if (next) goTo(next.id);
    },
    setTool,
    aiPress: (part) => {
      if (gate.kind === "checking") return;
      if (gate.kind !== "open") {
        // Closed or not available yet: the note under the action opens and closes.
        const key = aiKey(attempt.id, part.id);
        setAiEntries((prev) => {
          const next = { ...prev };
          if (next[key]?.status === "note") delete next[key];
          else next[key] = { status: "note" };
          return next;
        });
        return;
      }
      void runAiMarking(part);
    },
    aiUsePrepared: (part, prepared) => {
      if (process.env.PC_FIXTURES !== "1") return;
      const now = Date.now();
      for (const field of part.fields) {
        const key = fieldKey(part, field);
        const text = prepared.fields[key] ?? "";
        const option = field.response === "choice" ? field.options?.find((entry) => inlineText(entry.content) === text) : undefined;
        commit((current) => setAnswer(current, key, field.response === "choice" ? (option ? { choice: option.id } : { text: "" }) : { text }, now));
      }
      if (part.working) commit((current) => setAnswer(current, workingKey(part), { text: prepared.working }, now));
      // The list closes once the answer changes; keep focus on the action that marks it.
      requestAnimationFrame(() => document.getElementById(aiButtonId(part.id))?.focus());
    },
  };

  // Pending drawing strokes are written when the page is hidden or closed.
  useEffect(() => {
    const flush = () => annotationStore.flush();
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", flush);
    };
  }, []);

  /* ---------- Attempts ---------- */

  const openAttempt = (id: string | null) => {
    setViewId(id);
    router.replace(window.location.pathname + (id ? `?attempt=${encodeURIComponent(id)}` : ""), { scroll: false });
    mainRef.current?.scrollTo({ top: 0 });
  };

  const restart = () => {
    setRestartOpen(false);
    setTool(null);
    startPaperAttempt(paper, owner);
    setResumeDismissed(true);
    openAttempt(null);
    requestAnimationFrame(() => document.getElementById(titleId)?.focus());
  };

  const finish = () => {
    setFinishOpen(false);
    setTool(null);
    commit((current) => finishAttempt(current, Date.now()));
    requestAnimationFrame(() => document.getElementById(`${titleId}-done`)?.focus());
  };

  const saveBlocked = hydrated && paperAttemptsStore.isBlocked();
  const saveText = saveBlocked
    ? "Not saved: this browser blocks storage, so your answers last only while this page is open"
    : stored
      ? "Saved on this device"
      : "Nothing saved yet: your answers save on this device as you type";
  const lastRef = attempt.last ? attempt.parts.find((part) => part.id === attempt.last) : null;
  // "Welcome back" is for an attempt that already had saved answers when the page opened. The first
  // answer of a fresh attempt saves it too, and must not bring the banner in while the student types
  // (QA-08), so the attempt is noted once, on the first render that can read this device's storage.
  const [resumable, setResumable] = useState<string | null | undefined>(undefined);
  if (hydrated && resumable === undefined) setResumable(stored && hasWork(attempt) ? attempt.id : null);
  const showResume = hydrated && !resumeDismissed && attempt.status === "open" && resumable === attempt.id && lastRef;

  /* ---------- Pieces ---------- */

  const totalLabel = `Your marks so far: ${totals.earned} of ${totals.total}. ${totals.marked} of ${totals.parts} parts marked.`;
  const navigator = (
    <PartNavigator paper={paper} attempt={attempt} totals={totals} onGo={goTo} />
  );

  const moreMenu = (
    <Menu
      trigger={
        <button type="button" className="ws-hbtn pa-more" aria-label="More options" title="More options">
          <MoreHorizontal width={18} height={18} strokeWidth={2} aria-hidden="true" />
        </button>
      }
    >
      {phone ? (
        <MenuLinkItem href={ctx.readerHref}>
          <FileText width={18} height={18} strokeWidth={2} aria-hidden="true" />
          <span>Open the original PDF</span>
        </MenuLinkItem>
      ) : null}
      {ctx.solvedPaperHref ? (
        <MenuLinkItem href={ctx.solvedPaperHref}>
          <BookOpen width={18} height={18} strokeWidth={2} aria-hidden="true" />
          <span>View full solved paper</span>
        </MenuLinkItem>
      ) : null}
      {attempt.status === "open" && hasWork(attempt) ? (
        <MenuItem onClick={() => setFinishOpen(true)}>
          <Flag width={18} height={18} strokeWidth={2} aria-hidden="true" />
          Finish this attempt
        </MenuItem>
      ) : null}
      <MenuItem onClick={() => (hasWork(attempt) || attempt.status === "finished" ? setRestartOpen(true) : restart())}>
        <RotateCcw width={18} height={18} strokeWidth={2} aria-hidden="true" />
        Start again
      </MenuItem>
      {earlier.length || (viewed && open && viewed.id !== open.id) ? <MenuSeparator /> : null}
      {viewed && open && viewed.id !== open.id ? (
        <MenuItem onClick={() => openAttempt(null)}>
          <History width={18} height={18} strokeWidth={2} aria-hidden="true" />
          Back to your current attempt
        </MenuItem>
      ) : null}
      {earlier.length ? <MenuLabel>Earlier attempts</MenuLabel> : null}
      {earlier.slice(0, 5).map((entry) => {
        const t = attemptTotals(entry);
        return (
          <MenuItem key={entry.id} onClick={() => openAttempt(entry.id)}>
            <History width={18} height={18} strokeWidth={2} aria-hidden="true" />
            {dateText(entry.finishedAt ?? entry.updatedAt)} · {t.earned} of {t.total}
          </MenuItem>
        );
      })}
      {process.env.PC_FIXTURES === "1" ? <AiPreviewMenuItems /> : null}
      <MenuSeparator />
      <MenuLabel>{saveText}</MenuLabel>
    </Menu>
  );

  // While saved answers are read, the body already has the workspace's shape: the parts column where
  // it will be (1061px and wider, by CSS, since `wide` is not known yet) and the answer column at its
  // own width, so nothing moves or widens when the answers arrive (QA-45).
  if (!hydrated) {
    return (
      <div className="ws pa" aria-busy="true">
        <header className="ws-head pa-head">
          <Link href={ctx.backHref} className="ws-back" aria-label={`Back to ${ctx.backLabel}`}>
            <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
            <span className="ws-back__text">Back</span>
          </Link>
          <div className="ws-head__title">
            <h1>{paper.title}</h1>
            <p>{ctx.isActualPaper ? `${ctx.subjectLabel} · ${ctx.paperLabel}` : `${ctx.subjectLabel} · Synthetic sample`}</p>
          </div>
        </header>
        <div className="ws-body pa-body">
          <div className="pa-nav pa-loading__nav" aria-hidden="true">
            <Skeleton className="pa-loading__line" />
            <Skeleton className="pa-loading__part" />
            <Skeleton className="pa-loading__part" />
            <Skeleton className="pa-loading__part" />
          </div>
          <div className="pa-main">
            <div className="pa-col pa-loading" role="status">
              <span className="sr-only">Loading your answers…</span>
              <Skeleton className="pa-loading__line" />
              <Skeleton className="pa-loading__page" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={ctx.isActualPaper ? "ws pa sp" : "ws pa"} data-wide={wide ? "" : undefined} data-drawing={tool ? "" : undefined}>
      <header className="ws-head pa-head">
        <Link href={ctx.backHref} className="ws-back" aria-label={`Back to ${ctx.backLabel}`}>
          <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
          <span className="ws-back__text">Back</span>
        </Link>
        {!wide ? (
          <button type="button" className="ws-ibtn ws-ibtn--line" aria-label="Parts of the paper" title="Parts" onClick={() => setNavOpen(true)}>
            <ListOrdered width={18} height={18} strokeWidth={2} aria-hidden="true" />
          </button>
        ) : null}
        <div className="ws-head__title">
          <h1 id={titleId} tabIndex={-1}>
            {paper.title}
            <HeadTag>{attempt.status === "finished" ? "Finished" : "Answer online"}</HeadTag>
          </h1>
          <p>
            {ctx.subjectLabel} · {ctx.paperLabel}
            {ctx.isActualPaper ? "" : " · Synthetic sample"}
          </p>
        </div>
        <p className="pa-total pc-tabular" aria-label={totalLabel} title={totalLabel}>
          <span aria-hidden="true">
            <b>{totals.earned}</b>
            <span className="pa-total__of">/{totals.total}</span>
            <span className="pa-total__k"> marks</span>
          </span>
        </p>
        <div className="ws-head__actions">
          {!phone && ctx.solvedPaperHref ? (
            <Link className="ws-hbtn pa-pdf" href={ctx.solvedPaperHref}>
              <BookOpen width={18} height={18} strokeWidth={2} aria-hidden="true" />
              <span className="pa-pdf__text">Solved paper</span>
            </Link>
          ) : null}
          {!phone ? (
            <a className="ws-hbtn pa-pdf" href={ctx.readerHref} target="_blank" rel="noopener">
              <FileText width={18} height={18} strokeWidth={2} aria-hidden="true" />
              <span className="pa-pdf__text">Original PDF</span>
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          ) : null}
          {moreMenu}
        </div>
      </header>

      <div className="ws-body pa-body">
        {wide ? (
          <nav className="pa-nav" aria-label="Parts of the paper">
            {navigator}
          </nav>
        ) : null}
        <main ref={mainRef} className="pa-main" aria-labelledby={titleId}>
          <div className="pa-col">
            {showResume && lastRef ? (
              <div className="pa-banner" role="status">
                <p>Welcome back. Your answers are saved on this device.</p>
                <div className="pa-banner__acts">
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    onClick={() => {
                      setResumeDismissed(true);
                      goTo(lastRef.id);
                    }}
                  >
                    Resume at {lastRef.name}
                  </button>
                  <button type="button" className="btn btn--neutral btn--sm" onClick={() => setResumeDismissed(true)}>
                    Stay at the top
                  </button>
                </div>
              </div>
            ) : null}

            {attempt.status === "finished" ? (
              <section className="pa-done" aria-labelledby={`${titleId}-done`}>
                <h2 id={`${titleId}-done`} tabIndex={-1}>
                  Finished on {dateText(attempt.finishedAt ?? attempt.updatedAt)}
                </h2>
                <p>
                  {totals.marked
                    ? `Your marks: ${totals.earned} of ${totals.markedMax} in the ${totals.marked} part${totals.marked === 1 ? "" : "s"} you marked (${totals.total} marks in the paper). Your own marking, not an examiner's.`
                    : "You haven't marked any parts of this attempt yet."}
                  {totals.marked < totals.parts ? " Your answers are locked; you can still check and mark the parts below." : ""}
                </p>
                <div className="pa-done__acts">
                  <button type="button" className="btn btn--primary btn--sm" onClick={() => setRestartOpen(true)}>
                    <RotateCcw width={16} height={16} strokeWidth={2} aria-hidden="true" />
                    Start again
                  </button>
                  {open && open.id !== attempt.id ? (
                    <button type="button" className="btn btn--neutral btn--sm" onClick={() => openAttempt(null)}>
                      Back to your current attempt
                    </button>
                  ) : null}
                  <Link className="btn btn--neutral btn--sm" href={ctx.progressHref}>
                    See My progress
                  </Link>
                </div>
              </section>
            ) : null}

            <section className="pa-cover" aria-label="About this paper">
              <p className="pa-cover__kicker">
                {ctx.subjectLabel} · {ctx.paperLabel}
              </p>
              <p className="pa-cover__facts">
                <span>{paper.totalMarks} marks</span>
                <span>{paper.timeNote}, untimed here</span>
                <span>{paper.calculatorNote}</span>
              </p>
              <ul className="pa-cover__list">
                {paper.instructions.map((line) => (
                  <li key={line}>{line}</li>
                ))}
                {!ctx.isActualPaper ? (
                  <>
                    <li>
                      Check a part to see its mark scheme, then tick the points your answer earns. Checking locks that part&rsquo;s answer, so your marks
                      match what you wrote. Your marks are your own.
                    </li>
                    <li>
                      {gate.kind === "unavailable"
                        ? "AI marking isn’t available yet."
                        : "With a product that includes this paper, AI Mark Answer gives an AI estimate against the same mark scheme: it comes with the purchase, with nothing else to buy or switch on. It never ticks points or changes your own marks, and you can edit your answer and mark it again."}
                    </li>
                  </>
                ) : null}
              </ul>
              {ctx.isActualPaper ? (
                <p className="pa-cover__note">Syllabus: {paper.syllabusVersion}</p>
              ) : (
                <p className="pa-cover__note">
                  A synthetic sample paper written by PapaCambridge and retyped for answering online. It has not been proofread yet.
                </p>
              )}
            </section>

            {referencePages.length > 0 ? (
              <details className="sp-ref">
                <summary className="sp-ref__sum">
                  <span>
                    Reference material · Data, Formulae &amp; Insert ({referencePages.length}{" "}
                    {referencePages.length === 1 ? "page" : "pages"})
                  </span>
                  <ChevronDown width={18} height={18} strokeWidth={2} aria-hidden="true" />
                </summary>
                <div className="sp-ref__body">
                  {referencePages.map((ref, idx) => (
                    <div key={ref.src} className="sp-qimg">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={ref.src}
                        width={ref.width}
                        height={ref.height}
                        alt={`Reference material page ${idx + 1}`}
                        loading="lazy"
                        decoding="async"
                      />
                    </div>
                  ))}
                </div>
              </details>
            ) : null}

            {gaps.length > 0 ? (
              <section className="sp-gap" aria-label="Source content notice">
                <p className="sp-gap__head">
                  <AlertTriangle width={16} height={16} strokeWidth={2} aria-hidden="true" />
                  <span>Source content note</span>
                </p>
                <ul className="sp-gap__list">
                  {gaps.map((gap, idx) => (
                    <li key={idx}>{gap.description}</li>
                  ))}
                </ul>
              </section>
            ) : null}

            <div className="pa-paper">
              {paper.questions.map((question) => (
                <PaperQuestionView
                  key={question.id}
                  question={question}
                  attempt={attempt}
                  scheme={scheme}
                  settings={settings}
                  actions={actions}
                  ai={ctx.isActualPaper ? undefined : aiContext}
                  solvedSolutions={solvedSolutions}
                  lastPartId={lastPart}
                />
              ))}
            </div>

            {attempt.status === "open" ? (
              <section className="pa-end" aria-labelledby={`${titleId}-end`}>
                <h2 id={`${titleId}-end`}>End of the paper</h2>
                <p>
                  {totals.answered} of {totals.parts} parts answered · {totals.marked} marked · your marks so far: {totals.earned} of {totals.total}.
                </p>
                <div className="pa-end__acts">
                  {hasWork(attempt) ? (
                    <button type="button" className="btn btn--primary btn--md" onClick={() => setFinishOpen(true)}>
                      Finish this attempt
                    </button>
                  ) : null}
                  {hasWork(attempt) ? (
                    <button type="button" className="btn btn--neutral btn--md" onClick={() => setRestartOpen(true)}>
                      Start again
                    </button>
                  ) : null}
                </div>
              </section>
            ) : null}
            <p className="pa-foot">{saveText}.</p>
          </div>
        </main>
      </div>

      <ModalDialog open={navOpen && !wide} onOpenChange={setNavOpen} title="Parts of the paper" placement="drawer-left" className="pa-drawer">
        <div className="pa-drawer__body">{navigator}</div>
      </ModalDialog>

      <ModalDialog
        open={finishOpen}
        onOpenChange={setFinishOpen}
        title="Finish this attempt?"
        description="Your answers lock as they are. You can still check and mark parts afterwards, and start again whenever you like."
      >
        <div className="mq-dlg">
          <p className="mqsum__note">
            {totals.answered} of {totals.parts} parts answered, {totals.marked} marked: {totals.earned} of {totals.total} marks so far (your own marking).
            {totals.parts - totals.answered ? ` ${totals.parts - totals.answered} part${totals.parts - totals.answered === 1 ? "" : "s"} not answered will show as unanswered in My progress.` : ""}
          </p>
          <div className="mq-dlg__acts">
            <button type="button" className="btn btn--md btn--neutral" onClick={() => setFinishOpen(false)}>
              Keep answering
            </button>
            <button type="button" className="btn btn--md btn--primary" onClick={finish}>
              Finish attempt
            </button>
          </div>
        </div>
      </ModalDialog>

      <ModalDialog
        open={restartOpen}
        onOpenChange={setRestartOpen}
        title="Start this paper again?"
        description="A new, empty attempt opens. This attempt is kept with its answers and marks, and stays in My progress."
      >
        <div className="mq-dlg">
          <div className="mq-dlg__acts">
            <button type="button" className="btn btn--md btn--neutral" onClick={() => setRestartOpen(false)}>
              Cancel
            </button>
            <button type="button" className="btn btn--md btn--primary" onClick={restart}>
              Start again
            </button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
