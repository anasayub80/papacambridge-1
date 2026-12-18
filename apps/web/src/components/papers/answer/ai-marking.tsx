"use client";

import { InlineRun } from "@/components/mcq/solver/content";
import type { Inline, PartScheme } from "@/data/learning/model";
import type { AiMarkingLock, AiMarkingProductRef, AiMarkingVia } from "@/lib/access/ai-marking-access";
import {
  AI_ESTIMATE_LABEL,
  AI_MARKING_PREVIEWS,
  AI_POINT_TEXT,
  AI_PURCHASE_SCENARIOS,
  aiPurchaseScenarioStore,
  loadPreparedAnswers,
  pointCounts,
  useAiPurchaseScenario,
  type AiMarkingPreview,
  type AiMarkingResult,
  type AiPointResult,
  type PreparedAnswerView,
} from "@/lib/papers/ai-marking";
import { Skeleton } from "@papacambridge/ui";
import { MenuLabel, MenuRadioGroup, MenuSeparator } from "@papacambridge/ui/menu";
import { CircleCheck, CircleDot, CircleX, Lock, Sparkles } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";

/*
 * AI Mark Answer in Answer Online (owner brief, 14 Dec 2026). The action sits in each part's foot
 * beside Check answer; its result opens where the mark scheme opens, above the student's own
 * marking, so it reads as part of the same panel. The estimate is labelled as an AI estimate, never
 * an official or examiner's mark, and is held apart from the attempt: it never ticks a point, saves
 * a mark, changes the running total or reaches progress. Changing the answer clears it.
 *
 * Who may use it comes from `aiMarkingAccess` (one rule, display only): an eligible product the
 * student bought that covers this paper (owner brief §4, 14 Dec 2026). Closed states and "not
 * available yet" open a short note under the action, never a pop-up, and self-marking stays.
 */

/** What the action can do here. */
export type AiGate =
  | { readonly kind: "checking" }
  /** No marking service in this build (every ordinary build today). */
  | { readonly kind: "unavailable" }
  /** What opens it: the purchases (or, once approved, the plan) that include this paper. */
  | { readonly kind: "open"; readonly via: readonly AiMarkingVia[] }
  /** Why not, and the purchase concerned (one that doesn't cover the paper, or that ended). */
  | { readonly kind: "locked"; readonly reason: AiMarkingLock; readonly product: AiMarkingProductRef | null };

/** "Mathematics 0580 Yearly Solved Past Papers" or, once approved, "the Pro plan". */
export function viaText(via: readonly AiMarkingVia[]): string {
  const names = via.map((entry) => (entry.kind === "product" ? entry.title : `the ${entry.name} plan`));
  return names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** One part's AI marking, kept by the workspace in memory only (never with the attempt). */
export type AiEntry =
  /** The note under the action (closed, not available, or no answer yet). */
  | { readonly status: "note" }
  | { readonly status: "marking"; readonly snapshot: string; readonly token: number }
  | { readonly status: "done"; readonly snapshot: string; readonly result: AiMarkingResult }
  | { readonly status: "error"; readonly snapshot: string; readonly cause: "scheme" | "service" };

/** The entry as the part shows it: a result for an answer that has since changed is "cleared". */
export type AiView = AiEntry | { readonly status: "cleared" } | null;

export function aiView(entry: AiEntry | null, snapshot: string, gate: AiGate, answered: boolean): AiView {
  if (!entry) return null;
  if (entry.status === "note") return gate.kind === "open" && answered ? null : entry;
  // A plan that ended (or a sign-out) during the visit takes earlier results away too.
  if (gate.kind !== "open") return null;
  if (entry.status === "marking") return entry;
  return entry.snapshot === snapshot ? entry : { status: "cleared" };
}

/** What the part's live region says (polite), so the processing state and result are announced. */
export function aiAnnouncement(view: AiView, name: string): string {
  if (!view || view.status === "note") return "";
  const lower = name.charAt(0).toLowerCase() + name.slice(1);
  if (view.status === "marking") return `Marking your answer to ${lower} against the mark scheme…`;
  if (view.status === "cleared") return `Your answer to ${lower} changed, so its AI estimate was cleared.`;
  if (view.status === "error") return `AI marking didn’t finish for ${lower}. Your answer is saved.`;
  const result = view.result;
  if (result.kind === "no-scheme") return `${name} has no mark scheme to mark against, so no estimate was made.`;
  if (result.kind === "manual") return `${name} wasn’t given an AI estimate. Mark it yourself with the mark scheme.`;
  const counts = pointCounts(result.points);
  const parts = [`${counts.achieved} achieved`, counts.partial ? `${counts.partial} partially achieved` : "", `${counts["not-achieved"]} not achieved`].filter(Boolean);
  return `AI estimate for ${lower}: ${result.estimate} of ${result.max} marks. Marking points: ${parts.join(", ")}. An estimate, not an official mark.`;
}

/* ---------- Reviewer previews (PC_FIXTURES only) ---------- */

let preview: AiMarkingPreview = "normal";
const previewListeners = new Set<() => void>();
export const aiPreviewStore = {
  get: (): AiMarkingPreview => (process.env.PC_FIXTURES === "1" ? preview : "normal"),
  set(next: AiMarkingPreview) {
    preview = next;
    previewListeners.forEach((listener) => listener());
  },
  subscribe(listener: () => void) {
    previewListeners.add(listener);
    return () => previewListeners.delete(listener);
  },
};

export function useAiPreview(): AiMarkingPreview {
  return useSyncExternalStore(aiPreviewStore.subscribe, aiPreviewStore.get, () => "normal");
}

/** Items for the workspace's More options menu: how the next AI marking behaves (reviewers only). */
export function AiPreviewMenuItems() {
  const value = useAiPreview();
  const purchases = useAiPurchaseScenario();
  if (process.env.PC_FIXTURES !== "1") return null;
  return (
    <>
      <MenuSeparator />
      <MenuLabel>Preview states (dev only)</MenuLabel>
      <MenuRadioGroup label="Next AI marking" value={value} onValueChange={(next) => aiPreviewStore.set(next)} options={AI_MARKING_PREVIEWS} />
      <MenuRadioGroup
        label="Sample purchases (AI marking, this page)"
        value={purchases}
        onValueChange={(next) => aiPurchaseScenarioStore.write(next)}
        options={AI_PURCHASE_SCENARIOS}
      />
    </>
  );
}

/* ---------- The action ---------- */

export function AiMarkButton({
  id,
  gate,
  view,
  name,
  panelId,
  onPress,
}: {
  id: string;
  gate: AiGate;
  view: AiView;
  /** "question 1(a)". */
  name: string;
  panelId: string;
  onPress: () => void;
}) {
  const busy = view?.status === "marking";
  const closed = gate.kind === "locked" || gate.kind === "unavailable";
  const noteOpen = view?.status === "note";
  return (
    <button
      id={id}
      type="button"
      className={`btn btn--sm pa-aibtn ${closed ? "btn--neutral" : "btn--outline"}`}
      data-busy={busy ? "" : undefined}
      aria-disabled={busy || gate.kind === "checking" || undefined}
      // Closed and "not available yet" open a note under the action, like a disclosure.
      aria-expanded={closed || noteOpen ? noteOpen : undefined}
      aria-controls={closed || noteOpen ? panelId : undefined}
      onClick={() => {
        if (busy || gate.kind === "checking") return;
        onPress();
      }}
    >
      {busy ? (
        <span className="pa-aibtn__spin" aria-hidden="true" />
      ) : closed ? (
        <Lock width={16} height={16} strokeWidth={2} aria-hidden="true" />
      ) : (
        <Sparkles width={16} height={16} strokeWidth={2} aria-hidden="true" />
      )}
      AI Mark Answer
      <span className="sr-only">
        {" "}
        for {name}
        {gate.kind === "unavailable" ? ", not available yet" : gate.kind === "locked" ? ", locked" : busy ? ", marking" : ""}
      </span>
    </button>
  );
}

/* ---------- The panel ---------- */

const POINT_ICON = { achieved: CircleCheck, partial: CircleDot, "not-achieved": CircleX } as const;

function PointRow({ point, scheme }: { point: AiPointResult; scheme: PartScheme | null }) {
  const Icon = POINT_ICON[point.status];
  const schemePoint = scheme?.points.find((entry) => entry.id === point.pointId);
  const worth = schemePoint?.marks ?? point.awarded;
  return (
    <li className="pa-ai__pt" data-status={point.status}>
      <Icon className="pa-ai__pt-ic" width={18} height={18} strokeWidth={2.2} aria-hidden="true" />
      <div className="pa-ai__pt-body">
        <p className="pa-ai__pt-h">
          <span className="pa-ai__pt-c">{schemePoint ? <InlineRun content={schemePoint.c} /> : point.pointId}</span>
          <span className="pa-ai__pt-s pc-tabular">
            {AI_POINT_TEXT[point.status]} · {point.awarded} of {worth} mark{worth === 1 ? "" : "s"}
          </span>
        </p>
        <p className="pa-ai__pt-r">
          <InlineRun content={point.reason} />
        </p>
        {point.evidence ? (
          <p className="pa-ai__pt-q">
            <span className="sr-only">From your answer: </span>&ldquo;{point.evidence}&rdquo;
          </p>
        ) : null}
      </div>
    </li>
  );
}

function FeedbackList({ title, items }: { title: string; items: readonly (readonly Inline[])[] }) {
  if (!items.length) return null;
  return (
    <div className="pa-ai__fb">
      <p className="pa-ai__k">{title}</p>
      <ul>
        {items.map((item, index) => (
          <li key={index}>
            <InlineRun content={item} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Reviewers only: the answers the sample marker knows for this part, to put in the boxes. */
function PreparedAnswers({ partId, editable, onUse, intro }: { partId: string; editable: boolean; onUse: (answer: PreparedAnswerView) => void; intro: ReactNode }) {
  const [loaded, setLoaded] = useState<{ answers: readonly PreparedAnswerView[]; parts: readonly string[] } | null>(null);
  useEffect(() => {
    if (process.env.PC_FIXTURES !== "1") return;
    let live = true;
    loadPreparedAnswers(partId).then((value) => live && setLoaded(value), () => {});
    return () => {
      live = false;
    };
  }, [partId]);
  if (process.env.PC_FIXTURES !== "1" || !loaded) return null;
  return (
    <details className="pa-ai__prep">
      <summary>Prepared answers (prototype)</summary>
      <p>{intro}</p>
      {loaded.answers.length ? (
        <ul>
          {loaded.answers.map((answer) => (
            <li key={answer.id}>
              <p className="pa-ai__prep-h">{answer.label}</p>
              <p className="pa-ai__prep-a">
                {answer.working ? (
                  <>
                    <span className="pa-ai__k">Working</span> {answer.working}
                    <br />
                  </>
                ) : null}
                <span className="pa-ai__k">Answer</span> {Object.values(answer.fields).filter(Boolean).join(" · ") || "(no reason written)"}
              </p>
              {editable ? (
                <button type="button" className="btn btn--neutral btn--sm" onClick={() => onUse(answer)}>
                  Use this answer<span className="sr-only">: {answer.label}</span>
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p>None for this part. Prepared answers exist for {loaded.parts.map(partLabel).join(", ")}.</p>
      )}
      {loaded.answers.length && editable ? <p className="pa-ai__fine">Using one replaces what&rsquo;s in this part&rsquo;s boxes.</p> : null}
    </details>
  );
}

/** A closed note's title and text: why AI marking is off for this paper, by the purchase's state. */
export function lockText(gate: Extract<AiGate, { kind: "locked" }>, paperLabel: string): { title: string; body: string } {
  const title = gate.product?.title ?? "the product";
  const follows = "AI marking follows your access to the product that includes this paper. Your answers and your own marks stay as they are.";
  switch (gate.reason) {
    case "guest":
      return {
        title: "Sign in to use AI marking",
        body: "AI marking comes with the products that include this paper: once a purchase is confirmed it’s on for the paper, with nothing else to buy or switch on. Checking and marking it yourself stays free.",
      };
    case "not-bought":
      return {
        title: "AI marking comes with products that include this paper",
        body: `Buy a product that includes ${paperLabel} and AI marking turns on for it as soon as the purchase is confirmed: nothing else to buy or switch on. Checking and marking it yourself stays free.`,
      };
    case "not-covered":
      return {
        title: `Your ${title} doesn’t include this paper`,
        body: `AI marking works on the papers your purchases include, and this one is ${paperLabel}. Checking and marking it yourself stays free.`,
      };
    case "expired":
      return { title: `Your access to ${title} has ended, so AI marking is off for this paper`, body: follows };
    case "refunded":
      return { title: `Your ${title} purchase was refunded, so AI marking is off for this paper`, body: follows };
    case "cancelled":
      return { title: `Your ${title} purchase was cancelled, so AI marking is off for this paper`, body: follows };
    case "revoked":
      return { title: `Your access to ${title} was withdrawn, so AI marking is off for this paper`, body: follows };
  }
}

/** "1a" → "1(a)", "7" → "7". */
const partLabel = (id: string) => id.replace(/^(\d+)([a-z]+)$/, "$1($2)");

export function AiMarkingPanel({
  id,
  gate,
  view,
  name,
  headingLevel,
  scheme,
  editable,
  checked,
  partId,
  products,
  signInHref,
  paperLabel,
  inked,
  onRetry,
  onSelfMark,
  onUsePrepared,
}: {
  id: string;
  gate: AiGate;
  view: AiView;
  name: string;
  headingLevel: 3 | 4;
  scheme: PartScheme | null;
  /** The answer can still change (not checked, attempt open). */
  editable: boolean;
  checked: boolean;
  partId: string;
  /** The products whose purchase includes AI marking for this paper (links for a closed note). */
  products: readonly { readonly label: string; readonly href: string }[];
  signInHref: string;
  /** "May/June 2025 · Paper 4 · Variant 2". */
  paperLabel: string;
  /** The question's figure has a drawing (drawings are never marked). */
  inked: boolean;
  onRetry: () => void;
  onSelfMark: () => void;
  onUsePrepared: (answer: PreparedAnswerView) => void;
}) {
  if (!view) return null;
  const Heading = headingLevel === 3 ? "h3" : "h4";
  const selfMark = !checked ? (
    <button type="button" className="btn btn--neutral btn--sm" onClick={onSelfMark}>
      Mark it yourself<span className="sr-only"> for {name}</span>
    </button>
  ) : null;

  /* Closed, not available yet, or nothing to mark: a short note under the action. */
  if (view.status === "note") {
    let title: string;
    let body: ReactNode;
    let acts: ReactNode = null;
    if (gate.kind === "unavailable") {
      title = "AI marking isn’t available yet";
      body =
        "When it is, buying a product that includes this paper will turn it on for the paper, with an estimated mark and feedback against the mark scheme. For now, check your answer against the mark scheme and mark it yourself.";
    } else if (gate.kind === "locked") {
      ({ title, body } = lockText(gate, paperLabel));
      acts = (
        <>
          {gate.reason === "guest" ? (
            <Link className="btn btn--primary btn--sm" href={signInHref}>
              Sign in
            </Link>
          ) : null}
          {products.map((product, index) => (
            <Link key={product.href} className={`btn btn--sm ${index === 0 && gate.reason !== "guest" ? "btn--primary" : "btn--outline"}`} href={product.href}>
              {product.label}
            </Link>
          ))}
        </>
      );
    } else {
      title = "Write your answer first";
      body = `AI marking marks what’s in this part’s answer boxes. Write your answer, then select AI Mark Answer.${
        gate.kind === "open" && gate.via.length ? ` It’s included with ${viaText(gate.via)}.` : ""
      }`;
    }
    return (
      <section id={id} className="pa-ai pa-ai--note" aria-label={`AI marking for ${name}`}>
        <p className="pa-ai__h">{title}</p>
        <p className="pa-ai__p">{body}</p>
        {acts || selfMark ? (
          <div className="pa-ai__acts">
            {acts}
            {selfMark}
          </div>
        ) : null}
        {gate.kind === "open" ? (
          <PreparedAnswers partId={partId} editable={editable} onUse={onUsePrepared} intro="The sample marker only knows these answers. Use one, then select AI Mark Answer." />
        ) : null}
      </section>
    );
  }

  if (view.status === "cleared") {
    return (
      <section id={id} className="pa-ai pa-ai--note" aria-label={`AI marking for ${name}`}>
        <p className="pa-ai__p">You changed your answer, so its AI estimate was cleared. Select AI Mark Answer to mark the new answer.</p>
      </section>
    );
  }

  const sample = view.status === "done" && view.result.kind !== "no-scheme" && view.result.origin === "sample";
  const included = gate.kind === "open" ? viaText(gate.via) : "";
  const head = (
    <div className="pa-ai__head">
      <div>
        <Heading className="pa-ai__title">AI marking</Heading>
        {included ? <p className="pa-ai__via">Included with {included}</p> : null}
      </div>
      {sample ? (
        <p className="pa-ai__label">
          <span className="tag tag--amber">Sample result</span>
          <span>Written in advance, not AI</span>
        </p>
      ) : null}
    </div>
  );

  if (view.status === "marking") {
    return (
      <section id={id} className="pa-ai" aria-label={`AI marking for ${name}`} aria-busy="true">
        {head}
        <p className="pa-ai__busy">
          <span className="pa-aibtn__spin" aria-hidden="true" />
          Marking your answer against the mark scheme…
        </p>
        <div className="pa-ai__skel" aria-hidden="true">
          <Skeleton className="pa-ai__skel-line" />
          <Skeleton className="pa-ai__skel-line" />
          <Skeleton className="pa-ai__skel-line pa-ai__skel-line--short" />
        </div>
      </section>
    );
  }

  if (view.status === "error") {
    return (
      <section id={id} className="pa-ai" aria-label={`AI marking for ${name}`} data-kind="error">
        {head}
        <p className="pa-ai__h">{view.cause === "scheme" ? "The mark scheme didn’t load, so your answer wasn’t marked" : "AI marking didn’t finish"}</p>
        <p className="pa-ai__p">Your answer is saved and nothing was marked. Try again, or mark it yourself.</p>
        <div className="pa-ai__acts">
          <button type="button" className="btn btn--primary btn--sm" onClick={onRetry}>
            Try again
          </button>
          {selfMark}
        </div>
      </section>
    );
  }

  const result = view.result;
  if (result.kind === "no-scheme") {
    return (
      <section id={id} className="pa-ai" aria-label={`AI marking for ${name}`} data-kind="no-scheme">
        {head}
        <p className="pa-ai__h">No mark scheme to mark against</p>
        <p className="pa-ai__p">
          AI marking only marks against this part&rsquo;s approved mark scheme, and there isn&rsquo;t one here, so no estimate was made and nothing was invented.
          Mark it yourself against the official mark scheme where you have it.
        </p>
      </section>
    );
  }

  if (result.kind === "manual") {
    return (
      <section id={id} className="pa-ai" aria-label={`AI marking for ${name}`} data-kind="manual">
        {head}
        <p className="pa-ai__h">{result.reason === "unreliable" ? "This answer can’t be marked reliably" : "Mark this answer yourself"}</p>
        <p className="pa-ai__p">
          <InlineRun content={result.message} />
        </p>
        <p className="pa-ai__fine">No estimate was made, so no marks were given.</p>
        {selfMark ? <div className="pa-ai__acts">{selfMark}</div> : null}
        {result.reason === "not-prepared" ? (
          <PreparedAnswers partId={partId} editable={editable} onUse={onUsePrepared} intro="The sample marker only knows these answers. Use one, then select AI Mark Answer again." />
        ) : null}
      </section>
    );
  }

  const counts = pointCounts(result.points);
  return (
    <section id={id} className="pa-ai" aria-label={`AI marking for ${name}`} data-kind="estimate">
      {head}
      <div className="pa-ai__score">
        <p className="pa-ai__num pc-tabular">
          <span className="sr-only">AI estimated result: </span>
          {result.estimate} / {result.max}
          <span className="pa-ai__num-k"> marks</span>
        </p>
        <p className="pa-ai__est">
          <b>{AI_ESTIMATE_LABEL}</b>
          <span>
            {counts.achieved} achieved{counts.partial ? ` · ${counts.partial} partially achieved` : ""} · {counts["not-achieved"]} not achieved. Not an official or examiner&rsquo;s mark.
          </span>
        </p>
      </div>
      <p className="pa-ai__p">
        <InlineRun content={result.summary} />
      </p>
      <section aria-label="Marking points">
        <p className="pa-ai__k">Marking points</p>
        <ul className="pa-ai__pts">
          {result.points.map((point) => (
            <PointRow key={point.pointId} point={point} scheme={scheme} />
          ))}
        </ul>
      </section>
      <FeedbackList title="What you did well" items={result.feedback.correct} />
      <FeedbackList title="What was incorrect or missing" items={result.feedback.wrong} />
      <FeedbackList title="How to improve" items={result.feedback.improve} />
      <p className="pa-ai__fine">
        Estimated against PapaCambridge&rsquo;s typed sample mark scheme. It doesn&rsquo;t tick any points, change your own marks, your total or your progress.
        {editable ? " Change your answer and select AI Mark Answer to mark it again." : ""}
        {inked ? " Drawings on the figure aren’t marked." : ""}
      </p>
      {selfMark ? <div className="pa-ai__acts">{selfMark}</div> : null}
    </section>
  );
}
