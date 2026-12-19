"use client";

import "@/app/content.css";
import "@/app/mcq/mcq.css";
import "@/app/mcq/[board]/[qualification]/[subject]/solve/solver.css";
import "@/app/learn/learning.css";
import "@/app/boards/[board]/[qualification]/[subject]/past-papers/[item]/answer/answer.css";
import "@/app/features/demos/paper-answer.css";
import { useMedia } from "@/components/mcq/solver/use-solver-env";
import type { AiEntry, AiGate } from "@/components/papers/answer/ai-marking";
import { PaperQuestionView, partDomId, partHeadingId, type AiContext, type PaperActions, type SchemeState } from "@/components/papers/answer/paper-question";
import { PartNavigator } from "@/components/papers/answer/part-navigator";
import { NO_SAMPLE_RESULT, type SampleAiResult } from "@/data/features/mark-my-answers-demo";
import type { PaperAnswerDemoBase } from "@/data/features/paper-answer-demo";
import { loadInteractivePaper, loadPaperScheme } from "@/data/papers/interactive/catalog";
import { fieldKey, paperMarks, partsOf, workingKey, type InteractivePaper, type PaperPart, type PaperScheme } from "@/data/papers/interactive/model";
import type { PartScheme } from "@/data/learning/model";
import type { PartAnswer } from "@/lib/learning/records";
import {
  aiEstimate,
  answerKey,
  checkAiResult,
  hasAnswerText,
  inlineText,
  partAnswerText,
  type AiMarkingRequest,
  type AiMarkingResult,
} from "@/lib/papers/ai-marking";
import { attemptTotals, awardPoints, checkPart, createPaperAttempt, reopenPartMarks, savePartMarks, setAnswer, type PaperAttempt } from "@/lib/papers/attempt";
import { Skeleton } from "@papacambridge/ui";
import { ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

/*
 * The answer workspace on a feature page (Write Papers Online and Mark My Answers; owner brief,
 * 19 Dec 2026, Phase 5). It is the workspace's own question view (answer boxes and working space with
 * their typing tools, Check, the typed mark scheme with its tick boxes and Save my marks, and, on Mark
 * My Answers, AI Mark Answer and its panel) and its part navigator with the running total, on the first
 * questions of the synthetic sample paper. Differences, all on purpose: the attempt lives in this
 * component only (never the attempts store or the annotation store: nothing is saved, resumed or
 * counted in progress), one question shows at a time with Previous and Next, questions with a figure
 * to draw on are left out (drawings are kept on the device), and there is no cover, finish or
 * earlier attempts. AI Mark Answer appears only where the page brings sample results written in
 * advance for its sample answers, which the panel labels as such.
 */

/** "guest": the demo's attempt belongs to nobody and is never stored. */
const OWNER = "guest";
/** AI Mark Answer on the Mark My Answers demo: open, included with nothing in particular. */
const AI_OPEN: AiGate = { kind: "open", via: [] };
const NO_ANSWERS: Readonly<Record<string, PartAnswer>> = {};

type Load = { status: "loading" } | { status: "error" } | { status: "ready"; paper: InteractivePaper };

/** A fresh attempt, with the page's sample answers already written in (Mark My Answers). */
function newAttempt(paper: InteractivePaper, answers: Readonly<Record<string, PartAnswer>>): PaperAttempt {
  const now = Date.now();
  let attempt = createPaperAttempt(paper, OWNER, now);
  for (const [key, answer] of Object.entries(answers)) attempt = setAnswer(attempt, key, answer, now);
  return { ...attempt, last: null };
}

/**
 * AI Mark Answer's result here: the page's sample result for its own sample answer, checked against the
 * mark scheme like any result; any other answer is marked by the student ("mark it yourself").
 */
function sampleResult(
  part: PaperPart,
  scheme: PartScheme | null,
  request: AiMarkingRequest,
  samples: readonly SampleAiResult[],
  answers: Readonly<Record<string, PartAnswer>>,
): AiMarkingResult {
  if (!scheme || scheme.points.length === 0) return { kind: "no-scheme", partId: part.id };
  const sample = samples.find((entry) => entry.partId === part.id);
  if (!sample || answerKey(partAnswerText(part, { answers })) !== answerKey(request.answer)) {
    // "failed-checks" reads "Mark this answer yourself" and, unlike "not-prepared", lists no
    // reviewer-only prepared answers the demo couldn't mark.
    return { kind: "manual", origin: "sample", partId: part.id, reason: "failed-checks", message: NO_SAMPLE_RESULT };
  }
  return checkAiResult(
    {
      kind: "estimate",
      origin: "sample",
      partId: part.id,
      schemeVersion: request.schemeVersion,
      max: scheme.max,
      estimate: aiEstimate(scheme, sample.points).score,
      points: sample.points,
      summary: sample.summary,
      feedback: sample.feedback,
    },
    scheme,
    request,
  );
}

export function PaperAnswerDemo({
  setup,
  mode,
  answers = NO_ANSWERS,
  samples,
}: {
  setup: PaperAnswerDemoBase;
  /** What the bar says the student is doing: "Answer online" or "Mark your answers". */
  mode: string;
  /** Answers already written in when the demo starts (Mark My Answers). */
  answers?: Readonly<Record<string, PartAnswer>>;
  /** Sample AI results for those answers; left out, there is no AI Mark Answer (Write Papers Online). */
  samples?: readonly SampleAiResult[];
}) {
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [attempt, setAttempt] = useState<PaperAttempt | null>(null);
  const [current, setCurrent] = useState(0);
  const [retry, setRetry] = useState(0);
  const [schemeResult, setSchemeResult] = useState<SchemeState | null>(null);
  const [schemeWanted, setSchemeWanted] = useState(false);
  const [aiEntries, setAiEntries] = useState<Readonly<Record<string, AiEntry>>>({});
  const aiToken = useRef(0);
  const attemptRef = useRef<PaperAttempt | null>(null);
  const reveal = useRef<{ partId: string | null } | null>(null);
  const [revealTick, setRevealTick] = useState(0);
  const mainRef = useRef<HTMLDivElement>(null);
  const reduced = useMedia("(prefers-reduced-motion: reduce)");

  useEffect(() => {
    let live = true;
    loadInteractivePaper(setup.subjectKey, setup.item).then(
      (full) => {
        if (!live) return;
        if (!full) return setLoad({ status: "error" });
        const questions = full.questions.filter((question) => !question.drawOn).slice(0, setup.questions);
        const paper: InteractivePaper = { ...full, questions, totalMarks: paperMarks({ questions }) };
        setLoad({ status: "ready", paper });
        setAttempt(newAttempt(paper, answers));
      },
      () => live && setLoad({ status: "error" }),
    );
    return () => {
      live = false;
    };
  }, [setup, answers, retry]);

  // AI Mark Answer reads the latest answer (a box that just lost focus has committed its last keystrokes).
  useLayoutEffect(() => {
    attemptRef.current = attempt;
  });

  // The mark scheme loads on the first Check, as in the workspace.
  const schemeNeeded = schemeWanted || Boolean(attempt?.checked.length);
  useEffect(() => {
    if (!schemeNeeded || schemeResult) return;
    let live = true;
    loadPaperScheme(setup.paperId).then(
      (loaded: PaperScheme | null) => live && setSchemeResult(loaded ? { status: "ready", scheme: loaded } : { status: "error" }),
      () => live && setSchemeResult({ status: "error" }),
    );
    return () => {
      live = false;
    };
  }, [schemeNeeded, schemeResult, setup.paperId]);
  const scheme: SchemeState = schemeResult ?? { status: schemeNeeded ? "loading" : "idle" };

  // After moving to a part (navigator, Next part) or another question, bring it into view.
  useEffect(() => {
    const target = reveal.current;
    if (!target) return;
    reveal.current = null;
    const el = target.partId ? document.getElementById(partDomId(target.partId)) : mainRef.current;
    if (!el) return;
    if (target.partId) document.getElementById(partHeadingId(target.partId))?.focus({ preventScroll: true });
    const top = el.getBoundingClientRect().top;
    const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header")) || 0;
    if (top < header || top > window.innerHeight - 160) el.scrollIntoView({ block: "start", behavior: reduced ? "auto" : "smooth" });
  }, [revealTick, reduced]);

  const update = useCallback((change: (current: PaperAttempt) => PaperAttempt) => setAttempt((now) => (now ? change(now) : now)), []);

  const paper = load.status === "ready" ? load.paper : null;

  const show = (index: number, partId: string | null) => {
    reveal.current = { partId };
    setCurrent(index);
    setRevealTick((n) => n + 1);
  };
  const goToPart = (partId: string) => {
    if (!paper) return;
    const index = paper.questions.findIndex((question) => question.parts.some((part) => part.id === partId));
    if (index >= 0) show(index, partId);
  };

  const runAi = async (part: PaperPart) => {
    const now = attemptRef.current;
    if (!now || !paper || !samples) return;
    const answer = partAnswerText(part, now);
    if (!hasAnswerText(answer)) {
      setAiEntries((prev) => {
        const next = { ...prev };
        if (next[part.id]?.status === "note") delete next[part.id];
        else next[part.id] = { status: "note" };
        return next;
      });
      return;
    }
    const snapshot = answerKey(answer);
    const token = ++aiToken.current;
    setAiEntries((prev) => ({ ...prev, [part.id]: { status: "marking", snapshot, token } }));
    // Only the latest request for a part may settle it (Start again drops every request).
    const settle = (entry: AiEntry) =>
      setAiEntries((prev) => {
        const pending = prev[part.id];
        return pending?.status === "marking" && pending.token === token ? { ...prev, [part.id]: entry } : prev;
      });
    let loaded: PaperScheme | null = scheme.status === "ready" ? scheme.scheme : null;
    if (!loaded) {
      loaded = await loadPaperScheme(setup.paperId).catch(() => null);
      const ready = loaded;
      if (ready) setSchemeResult((prev) => prev ?? { status: "ready", scheme: ready });
    }
    if (!loaded) return settle({ status: "error", snapshot, cause: "scheme" });
    const request: AiMarkingRequest = { paperId: paper.id, paperVersion: paper.version, schemeVersion: loaded.version, partId: part.id, answer };
    const partScheme = loaded.parts.find((entry) => entry.partId === part.id) ?? null;
    settle({ status: "done", snapshot, result: sampleResult(part, partScheme, request, samples, answers) });
  };

  const actions: PaperActions = {
    answer: (key, answer) => update((now) => setAnswer(now, key, answer, Date.now())),
    check: (partId) => {
      if (scheme.status === "error") setSchemeResult(null);
      setSchemeWanted(true);
      update((now) => checkPart(now, partId, Date.now()));
    },
    award: (partId, ids) => update((now) => awardPoints(now, partId, ids, Date.now())),
    save: (partId, score) => update((now) => savePartMarks(now, partId, score, Date.now())),
    reopen: (partId) => update((now) => reopenPartMarks(now, partId, Date.now())),
    // No question here has a figure to draw on.
    ink: () => {},
    setTool: () => {},
    loadScheme: () => {
      setSchemeWanted(true);
      setSchemeResult(null);
    },
    next: (partId) => {
      if (!paper) return;
      const parts = partsOf(paper);
      const next = parts[parts.findIndex((entry) => entry.part.id === partId) + 1];
      if (next) goToPart(next.part.id);
    },
    aiPress: (part) => void runAi(part),
    // Reviewers only (PC_FIXTURES), as in the workspace: a prepared answer goes in the part's boxes.
    aiUsePrepared: (part, prepared) => {
      if (process.env.PC_FIXTURES !== "1") return;
      const now = Date.now();
      for (const field of part.fields) {
        const key = fieldKey(part, field);
        const text = prepared.fields[key] ?? "";
        const option = field.response === "choice" ? field.options?.find((entry) => inlineText(entry.content) === text) : undefined;
        update((attemptNow) => setAnswer(attemptNow, key, field.response === "choice" ? (option ? { choice: option.id } : { text: "" }) : { text }, now));
      }
      if (part.working) update((attemptNow) => setAnswer(attemptNow, workingKey(part), { text: prepared.working }, now));
    },
  };

  const reset = () => {
    if (!paper) return;
    aiToken.current += 1;
    setAiEntries({});
    setAttempt(newAttempt(paper, answers));
    show(0, null);
  };

  if (load.status === "error") {
    return (
      <div className="fl-demo__state" role="alert">
        <p>The sample paper didn’t load.</p>
        <button type="button" className="btn btn--sm btn--outline" onClick={() => setRetry((n) => n + 1)}>
          Try again
        </button>
      </div>
    );
  }

  if (!paper || !attempt) {
    return (
      <div className="fl-demo__loading" aria-busy="true">
        <span className="sr-only">Loading the sample paper</span>
        <Skeleton className="fl-demo__skel" />
      </div>
    );
  }

  const index = Math.min(current, paper.questions.length - 1);
  const question = paper.questions[index]!;
  const total = paper.questions.length;
  const parts = partsOf(paper);
  const ai: AiContext | undefined = samples
    ? { gate: AI_OPEN, entries: aiEntries, products: [], signInHref: "", paperLabel: `${setup.title} · ${setup.detail}` }
    : undefined;

  return (
    <div className="fl-ans pa">
      <div className="fl-mcq__bar">
        <p className="fl-mcq__title">
          <span>{setup.title}</span>
          <small>
            {setup.detail} · {mode}
          </small>
        </p>
        <span className="tag tag--amber">Synthetic sample</span>
        <button type="button" className="btn btn--sm btn--neutral fl-mcq__reset" onClick={reset}>
          <RotateCcw width={16} height={16} strokeWidth={2} aria-hidden="true" />
          Start again
        </button>
      </div>
      <div className="fl-ans__body">
        <aside className="fl-ans__nav" aria-label="Parts of the paper">
          <PartNavigator paper={paper} attempt={attempt} totals={attemptTotals(attempt)} onGo={goToPart} />
        </aside>
        <div className="fl-ans__main" ref={mainRef}>
          <div className="fl-ans__col">
            <div className="pa-paper">
              <PaperQuestionView
                key={question.id}
                question={question}
                attempt={attempt}
                scheme={scheme}
                settings={{ tool: null, color: "blue", width: 1 }}
                actions={actions}
                ai={ai}
                lastPartId={parts[parts.length - 1]?.part.id ?? ""}
              />
            </div>
            <div className="fl-ans__pager">
              <button type="button" className="btn btn--sm btn--neutral" disabled={index === 0} onClick={() => show(index - 1, null)}>
                <ChevronLeft width={16} height={16} strokeWidth={2} aria-hidden="true" />
                Previous<span className="sr-only"> question</span>
              </button>
              <span className="fl-ans__place" aria-live="polite">
                Question {question.number}
                <span className="fl-ans__of">
                  {" "}
                  · {index + 1} of {total}
                </span>
              </span>
              <button type="button" className="btn btn--sm btn--neutral" disabled={index === total - 1} onClick={() => show(index + 1, null)}>
                Next<span className="sr-only"> question</span>
                <ChevronRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
