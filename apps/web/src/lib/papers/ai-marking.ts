import type { Inline, PartScheme } from "@/data/learning/model";
import { fieldKey, workingKey, type PaperPart } from "@/data/papers/interactive/model";
import { countsTowardProgress, normaliseAnswer, partLimit, type MarkingOutcome } from "@/lib/assistant/marking/feedback";
import { aiMarkingOffered, type ProductEntitlement } from "@/lib/access/ai-marking-access";
import { createTabStore, useTabStore } from "@/lib/tab-store";
import type { PaperAttempt } from "./attempt";

/*
 * AI marking for Answer Online (owner brief, 14 Dec 2026): one part's written answer marked against
 * that part's typed mark scheme, point by point, as an ESTIMATE. It follows the 1B.7 conventions
 * (`lib/assistant/marking/`): marked only against the scheme's own points, every result checked
 * before it is shown, and kept apart from the student's own marks, the answer key and progress. It
 * adds what a past paper needs: answers in several boxes plus working, and a point that is partly
 * achieved (fewer marks than the point is worth, 0 for a one-mark point).
 *
 * The prototype has no AI. In the fixture environment (PC_FIXTURES=1) a sample marker returns
 * results written in advance for a few prepared answers and says so; every other answer is "mark it
 * yourself", never an invented mark. In an ordinary build there is no marker at all: the action says
 * AI marking isn't available yet. A real marker runs on the server (BLUEPRINT §3) and returns the
 * same `AiMarkingResult`, which must pass `checkAiResult` before anything is shown.
 */

/** What every result is called on screen (the 1B.7 wording). */
export const AI_ESTIMATE_LABEL = "AI estimate — check the mark scheme";

export type AiPointStatus = "achieved" | "partial" | "not-achieved";

export const AI_POINT_TEXT: Readonly<Record<AiPointStatus, string>> = {
  achieved: "Achieved",
  partial: "Partially achieved",
  "not-achieved": "Not achieved",
};

/** One marking point of the part's scheme, as the marker judged it. */
export interface AiPointResult {
  /** A point id from the part's mark scheme: never a point the scheme doesn't have. */
  readonly pointId: string;
  readonly status: AiPointStatus;
  /** Marks this point earns: all of its marks when achieved, fewer when partly achieved, 0 when not achieved. */
  readonly awarded: number;
  /** Why the marks were or weren't given. */
  readonly reason: readonly Inline[];
  /** Words quoted from the answer that support any mark given (required when `awarded` > 0). */
  readonly evidence?: string;
}

export interface AiFeedback {
  /** What the answer did correctly. */
  readonly correct: readonly (readonly Inline[])[];
  /** What was incorrect or incomplete. */
  readonly wrong: readonly (readonly Inline[])[];
  /** How to improve. */
  readonly improve: readonly (readonly Inline[])[];
}

/** The answer to one part, in words: every box (a choice as its option's text) and the working. */
export interface PartAnswerText {
  /** Box key ("1a", "8b.reason") → text. */
  readonly fields: Readonly<Record<string, string>>;
  readonly working: string;
}

/**
 * The smallest request a future marking service needs: which paper, scheme version and part, and
 * that one answer. Never the student's name, email, account id, other answers or history.
 */
export interface AiMarkingRequest {
  readonly paperId: string;
  readonly paperVersion: string;
  readonly schemeVersion: string;
  readonly partId: string;
  readonly answer: PartAnswerText;
}

export type AiResultOrigin =
  /** Written in advance for a prepared answer (fixture environment only). */
  | "sample"
  /** From a reviewed marking service (none exists). */
  | "service";

export type AiMarkingResult =
  | {
      readonly kind: "estimate";
      readonly origin: AiResultOrigin;
      readonly partId: string;
      readonly schemeVersion: string;
      /** The part's marks, from the mark scheme. */
      readonly max: number;
      /** Marks from the points, capped at the part's limit. */
      readonly estimate: number;
      readonly points: readonly AiPointResult[];
      readonly summary: readonly Inline[];
      readonly feedback: AiFeedback;
    }
  | {
      /** The answer can't be marked reliably: the student marks it themselves. No estimate exists. */
      readonly kind: "manual";
      readonly origin: AiResultOrigin;
      readonly partId: string;
      readonly reason: "not-prepared" | "unreliable" | "failed-checks";
      readonly message: readonly Inline[];
    }
  | {
      /** The part has no mark scheme to mark against: nothing is estimated, nothing invented. */
      readonly kind: "no-scheme";
      readonly partId: string;
    };

/* ---------- The answer ---------- */

/** Text pieces of inline content (an option's "No"). */
export const inlineText = (content: readonly Inline[] | undefined) => (content ?? []).map((piece) => (typeof piece === "string" ? piece : "")).join("");

/** The part's answer from the attempt, choices as their option's text ("No"). */
export function partAnswerText(part: PaperPart, attempt: Pick<PaperAttempt, "answers">): PartAnswerText {
  const fields: Record<string, string> = {};
  for (const field of part.fields) {
    const key = fieldKey(part, field);
    const answer = attempt.answers[key];
    if (field.response === "choice") {
      const option = field.options?.find((entry) => entry.id === answer?.choice);
      fields[key] = option ? inlineText(option.content) : "";
    } else fields[key] = answer?.text ?? "";
  }
  return { fields, working: part.working ? (attempt.answers[workingKey(part)]?.text ?? "") : "" };
}

export function hasAnswerText(answer: PartAnswerText): boolean {
  return Object.values(answer.fields).some((text) => text.trim().length > 0);
}

/** How answers are compared and evidence is found: case, spacing, minus and times signs don't matter. */
export function canonical(text: string): string {
  return normaliseAnswer(text.replace(/[−–]/g, "-").replace(/×/g, "x").replace(/÷/g, "/"));
}

/** One string per answer, so a changed answer is noticed and its old estimate cleared. */
export function answerKey(answer: PartAnswerText): string {
  const fields = Object.keys(answer.fields)
    .sort()
    .map((key) => `${key}=${canonical(answer.fields[key] ?? "")}`);
  return JSON.stringify([fields, canonical(answer.working)]);
}

/* ---------- The estimate ---------- */

/**
 * Marks from the points: each point earns at most its own marks (never below 0), and the total is
 * capped at the part's limit (its marks, or "any n from"). Partly achieved points count what they earn.
 */
export function aiEstimate(scheme: Pick<PartScheme, "max" | "anyOf" | "points">, points: readonly Pick<AiPointResult, "pointId" | "awarded">[]): { raw: number; score: number; capped: boolean } {
  let raw = 0;
  for (const point of points) {
    const schemePoint = scheme.points.find((entry) => entry.id === point.pointId);
    if (!schemePoint) continue;
    raw += Math.max(0, Math.min(schemePoint.marks, Math.floor(point.awarded)));
  }
  const limit = partLimit(scheme);
  return { raw, score: Math.min(raw, limit), capped: raw > limit };
}

/**
 * Checks an estimate against the part's mark scheme and the answer it marked: one result for every
 * point of the scheme and no other; marks that match each status; no mark without words from the
 * answer to support it; the scheme's maximum; and a total that is exactly the capped sum. Returns the
 * problems found; an estimate with any is never shown as a mark.
 */
export function aiResultProblems(result: Extract<AiMarkingResult, { kind: "estimate" }>, scheme: PartScheme, request: AiMarkingRequest): string[] {
  const problems: string[] = [];
  if (result.partId !== scheme.partId || request.partId !== scheme.partId) problems.push("part does not match the scheme");
  if (result.schemeVersion !== request.schemeVersion) problems.push("marked against another scheme version");
  if (result.max !== scheme.max) problems.push("maximum differs from the scheme");
  const answerText = canonical([...Object.values(request.answer.fields), request.answer.working].join(" \n "));
  const seen = new Set<string>();
  for (const point of result.points) {
    const schemePoint = scheme.points.find((entry) => entry.id === point.pointId);
    if (!schemePoint) {
      problems.push(`point ${point.pointId} is not in the scheme`);
      continue;
    }
    if (seen.has(point.pointId)) problems.push(`point ${point.pointId} appears twice`);
    seen.add(point.pointId);
    if (!Number.isInteger(point.awarded) || point.awarded < 0) problems.push(`point ${point.pointId} has invalid marks`);
    if (point.status === "achieved" && point.awarded !== schemePoint.marks) problems.push(`point ${point.pointId} is achieved without its marks`);
    if (point.status === "partial" && point.awarded >= schemePoint.marks) problems.push(`point ${point.pointId} is partial with all its marks`);
    if (point.status === "not-achieved" && point.awarded !== 0) problems.push(`point ${point.pointId} is not achieved but has marks`);
    if (point.awarded > 0 && !(point.evidence && answerText.includes(canonical(point.evidence)))) problems.push(`point ${point.pointId} has marks without evidence from the answer`);
  }
  for (const schemePoint of scheme.points) if (!seen.has(schemePoint.id)) problems.push(`point ${schemePoint.id} has no result`);
  if (result.estimate !== aiEstimate(scheme, result.points).score) problems.push("estimate is not the capped total of the points");
  return problems;
}

/**
 * The one gate every result passes: a part without scheme points has nothing to mark against, and an
 * estimate that fails its checks becomes "mark it yourself", without a mark.
 */
export function checkAiResult(result: AiMarkingResult, scheme: PartScheme | null, request: AiMarkingRequest): AiMarkingResult {
  if (!scheme || scheme.points.length === 0) return { kind: "no-scheme", partId: request.partId };
  if (result.kind !== "estimate") return result;
  if (!aiResultProblems(result, scheme, request).length) return result;
  return {
    kind: "manual",
    origin: result.origin,
    partId: request.partId,
    reason: "failed-checks",
    message: ["This estimate didn’t pass its checks against the mark scheme, so it isn’t shown. Mark this part yourself with the mark scheme."],
  };
}

/** Point counts for the summary line and the screen-reader announcement. */
export function pointCounts(points: readonly AiPointResult[]): Record<AiPointStatus, number> {
  const counts: Record<AiPointStatus, number> = { achieved: 0, partial: 0, "not-achieved": 0 };
  for (const point of points) counts[point.status] += 1;
  return counts;
}

/**
 * An estimate as a marking outcome (source "ai-estimate"), for any report that lists marks by source.
 * `countsTowardProgress` rejects it: AI estimates never feed progress, results or the planner
 * without a separately approved product decision.
 */
export function aiOutcome(result: AiMarkingResult, questionId: string): MarkingOutcome | null {
  if (result.kind !== "estimate") return null;
  return { source: "ai-estimate", questionId, partId: result.partId, score: result.estimate, max: result.max, answerVersion: null };
}

export { countsTowardProgress };

/* ---------- The marker ---------- */

/** What can mark answers here: sample results in the fixture environment, nothing anywhere else. */
export type AiMarkingService = "samples" | "unavailable";

export function aiMarkingService(): AiMarkingService {
  return aiMarkingOffered() ? "samples" : "unavailable";
}

/**
 * Reviewer-only previews of a real service's states (PC_FIXTURES=1, "Preview states (dev only)"):
 * a slow reply to see the processing state, a failed one, and a part whose mark scheme is missing.
 */
export type AiMarkingPreview = "normal" | "slow" | "fail" | "no-scheme";

export const AI_MARKING_PREVIEWS: ReadonlyArray<{ readonly value: AiMarkingPreview; readonly label: string }> =
  process.env.PC_FIXTURES === "1"
    ? [
        { value: "normal", label: "Mark at once" },
        { value: "slow", label: "Slow marking (processing state)" },
        { value: "fail", label: "Failed marking (error, Try again)" },
        { value: "no-scheme", label: "Mark scheme unavailable" },
      ]
    : [];

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Marks one part. Fixture environment: the prepared sample results (loaded only when asked for).
 * Anywhere else this is never called (the action says AI marking isn't available) and it refuses.
 */
export async function requestAiMarking(request: AiMarkingRequest, scheme: PartScheme | null, preview: AiMarkingPreview = "normal"): Promise<AiMarkingResult> {
  // The literal guard lets an ordinary build drop the sample results entirely (check:fixtures-bundle).
  if (process.env.PC_FIXTURES === "1") {
    if (preview === "slow") await pause(2500);
    if (preview === "fail") throw new Error("Sample marking failure (reviewer preview).");
    const partScheme = preview === "no-scheme" ? null : scheme;
    if (!partScheme || partScheme.points.length === 0) return { kind: "no-scheme", partId: request.partId };
    const { markPrepared } = await import("./ai-marking-fixtures");
    return checkAiResult(markPrepared(request), partScheme, request);
  }
  throw new Error("AI marking isn't available in this version.");
}

/** A prepared answer the sample marker knows, as reviewers see it (fixture environment only). */
export interface PreparedAnswerView {
  readonly id: string;
  readonly label: string;
  readonly fields: Readonly<Record<string, string>>;
  readonly working: string;
}

/**
 * The prepared answers for a part and the parts that have any, so reviewers can try the sample
 * results. Empty outside the fixture environment.
 */
export async function loadPreparedAnswers(partId: string): Promise<{ readonly answers: readonly PreparedAnswerView[]; readonly parts: readonly string[] }> {
  if (process.env.PC_FIXTURES === "1") {
    const { preparedAnswersFor, PREPARED_PARTS } = await import("./ai-marking-fixtures");
    return { answers: preparedAnswersFor(partId).map(({ id, label, fields, working }) => ({ id, label, fields, working })), parts: PREPARED_PARTS };
  }
  return { answers: [], parts: [] };
}

/* ---------- Sample purchases (reviewers, PC_FIXTURES only) ---------- */

/**
 * Which synthetic purchases Answer Online's AI marking uses (owner brief §4, 14 Dec 2026), so
 * reviewers can see every entitlement state on the one sample paper. "library": the sample
 * student's purchases as My Library shows them; the others replace them on this page only.
 */
export type AiPurchaseScenario =
  | "library"
  | "none"
  | "other-paper"
  | "other-subject"
  | "two-products"
  | "expired"
  | "refunded"
  | "cancelled"
  | "revoked";

const PURCHASE_SCENARIO_IDS: readonly AiPurchaseScenario[] = [
  "library",
  "none",
  "other-paper",
  "other-subject",
  "two-products",
  "expired",
  "refunded",
  "cancelled",
  "revoked",
];

export const AI_PURCHASE_SCENARIOS: ReadonlyArray<{ readonly value: AiPurchaseScenario; readonly label: string }> =
  process.env.PC_FIXTURES === "1"
    ? [
        { value: "library", label: "As in My Library (Mathematics 0580 Solved, Papers 2 and 4)" },
        { value: "none", label: "No purchases" },
        { value: "other-paper", label: "Bought Paper 2 only (Mathematics 0580 Compiled Past Papers)" },
        { value: "other-subject", label: "Bought another subject only (Accounting 9706)" },
        { value: "two-products", label: "Bought two products (Accounting 9706 and Mathematics 0580)" },
        { value: "expired", label: "Purchase’s access ended" },
        { value: "refunded", label: "Purchase refunded" },
        { value: "cancelled", label: "Purchase cancelled" },
        { value: "revoked", label: "Access revoked" },
      ]
    : [];

export const AI_MARKING_FIXTURES_KEY = "pc_ai_marking_fixtures_v1";

function parsePurchaseScenario(raw: string): AiPurchaseScenario {
  // Outside the fixture environment the switch is ignored: nobody can give themselves purchases.
  if (process.env.PC_FIXTURES !== "1" || !raw) return "library";
  try {
    const value = (JSON.parse(raw) as { purchases?: unknown } | null)?.purchases;
    return PURCHASE_SCENARIO_IDS.includes(value as AiPurchaseScenario) ? (value as AiPurchaseScenario) : "library";
  } catch {
    return "library";
  }
}

export const aiPurchaseScenarioStore = createTabStore<AiPurchaseScenario>(AI_MARKING_FIXTURES_KEY, parsePurchaseScenario, (value) =>
  value === "library" ? null : JSON.stringify({ purchases: value }),
);

export function useAiPurchaseScenario(): AiPurchaseScenario {
  return useTabStore(aiPurchaseScenarioStore, parsePurchaseScenario);
}

/** A scenario's synthetic purchases, loaded only when asked for (empty outside the fixture environment). */
export async function loadPurchaseScenario(scenario: Exclude<AiPurchaseScenario, "library">): Promise<readonly ProductEntitlement[]> {
  if (process.env.PC_FIXTURES === "1") {
    const { PURCHASE_SCENARIOS } = await import("./ai-marking-fixtures");
    return PURCHASE_SCENARIOS[scenario];
  }
  return [];
}
