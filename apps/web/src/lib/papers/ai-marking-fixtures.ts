import type { PartScheme } from "@/data/learning/model";
import { MATHS_SAMPLE_SCHEME } from "@/data/papers/interactive/maths-sample-scheme";
import type { ProductEntitlement } from "@/lib/access/ai-marking-access";
import { canonical, type AiFeedback, type AiMarkingRequest, type AiMarkingResult, type AiPointResult, type AiPurchaseScenario } from "./ai-marking";

/*
 * Synthetic AI marking fixture: results written in advance for prepared answers, not produced by AI.
 *
 * Loaded only with PC_FIXTURES=1, when a student first asks for AI marking (`requestAiMarking`), so
 * an ordinary build has none of it (`pnpm check:fixtures-bundle`). Each prepared answer belongs to
 * one part of PapaCambridge's synthetic sample mathematics paper and is judged against that part's
 * typed sample mark scheme (`maths-sample-scheme.ts`), point by point, by its id: nothing outside
 * the scheme is invented. The sample marker recognises only these exact answers (case, spacing and
 * the ×, ÷ and minus signs aside). Any other answer gets "mark it yourself", never a mark borrowed
 * from a prepared one, because a fixture cannot judge real answers. 10(b) has one answer written to
 * show the honest "can't mark this reliably" result, and a bracketed version that can be marked, so
 * editing and marking again can be reviewed.
 */
export const AI_MARKING_FIXTURE_MARKER = "Synthetic AI marking fixture: results written in advance for prepared answers, not produced by AI.";

export interface PreparedAnswer {
  /** "1a/improper". */
  readonly id: string;
  readonly partId: string;
  /** "Prepared answer B · 1 of 2". */
  readonly label: string;
  /** Box key → text; a choice by its option's text ("No"). */
  readonly fields: Readonly<Record<string, string>>;
  readonly working: string;
  readonly sample: typeof AI_MARKING_FIXTURE_MARKER;
  readonly result:
    | { readonly kind: "estimate"; readonly points: readonly AiPointResult[]; readonly summary: string; readonly feedback: AiFeedback }
    | { readonly kind: "unreliable"; readonly message: string };
}

const yes = (pointId: string, awarded: number, reason: string, evidence: string): AiPointResult => ({ pointId, status: "achieved", awarded, reason: [reason], evidence });
const part = (pointId: string, reason: string, evidence?: string): AiPointResult => ({ pointId, status: "partial", awarded: 0, reason: [reason], ...(evidence ? { evidence } : {}) });
const no = (pointId: string, reason: string): AiPointResult => ({ pointId, status: "not-achieved", awarded: 0, reason: [reason] });
const lines = (...items: string[]) => items.map((item) => [item]);

export const PREPARED_ANSWERS: readonly PreparedAnswer[] = [
  /* ---------- 1(a): 3/4 + 2/5 as a mixed number (2 marks: M1, A1) ---------- */
  {
    id: "1a/full",
    partId: "1a",
    label: "Prepared answer A · full marks",
    fields: { "1a": "1 3/20" },
    working: "15/20 + 8/20 = 23/20",
    sample: AI_MARKING_FIXTURE_MARKER,
    result: {
      kind: "estimate",
      points: [
        yes("m1", 1, "Both fractions are written over 20 and added, which is the method the point describes.", "15/20 + 8/20"),
        yes("a1", 1, "1 3/20 is the scheme's answer, written as a mixed number.", "1 3/20"),
      ],
      summary: "Both marking points: the method and the answer in the form the question asks for.",
      feedback: {
        correct: lines("You used a common denominator of 20 and added the numerators correctly.", "You gave the answer as a mixed number, as the question asks."),
        wrong: [],
        improve: lines("Nothing to add for the marks. Keep writing the common-denominator step: it earns the method mark even if the answer slips."),
      },
    },
  },
  {
    id: "1a/improper",
    partId: "1a",
    label: "Prepared answer B · 1 of 2",
    fields: { "1a": "23/20" },
    working: "15/20 + 8/20 = 23/20",
    sample: AI_MARKING_FIXTURE_MARKER,
    result: {
      kind: "estimate",
      points: [
        yes("m1", 1, "Both fractions are written over 20 and added, which is the method the point describes.", "15/20 + 8/20"),
        no("a1", "23/20 has the right value, but it isn't a mixed number. The point is for 1 3/20 as a mixed number, so the accuracy mark isn't given."),
      ],
      summary: "1 of the 2 marking points: the method is right, but the answer isn't in the form the question asks for.",
      feedback: {
        correct: lines("Your method is right: a common denominator of 20, then adding the numerators."),
        wrong: lines("The final answer, 23/20, is an improper fraction. The question asks for a mixed number."),
        improve: lines("Read the last sentence of the question again before you move on: 23/20 = 1 3/20."),
      },
    },
  },

  /* ---------- 5(a): estimate of the mean from grouped data (4 marks: M1, M1, M1, A1) ---------- */
  {
    id: "5a/full",
    partId: "5a",
    label: "Prepared answer A · full marks",
    fields: { "5a": "12.1" },
    working: "Midpoints 2.5, 7.5, 12.5, 17.5, 25. 10 + 67.5 + 150 + 122.5 + 75 = 425. 425 ÷ 35 = 12.14",
    sample: AI_MARKING_FIXTURE_MARKER,
    result: {
      kind: "estimate",
      points: [
        yes("m1", 1, "All five midpoints are right, including 25 for the wider last group.", "2.5, 7.5, 12.5, 17.5, 25"),
        yes("m2", 1, "The products add up to 425, the scheme's Σfx.", "10 + 67.5 + 150 + 122.5 + 75 = 425"),
        yes("m3", 1, "The total is divided by 35, the number of people.", "425 ÷ 35"),
        yes("a1", 1, "12.1 is the scheme's answer (12.14… rounded).", "12.1"),
      ],
      summary: "All four marking points: midpoints, total, dividing by 35 and the answer.",
      feedback: {
        correct: lines("You used the midpoint of every group, including 25 for 20 < t ≤ 30.", "You set out the products and the total, so every method mark is visible."),
        wrong: [],
        improve: lines("Nothing to add for the marks. Keep writing the midpoints down: they carry the first method mark."),
      },
    },
  },
  {
    id: "5a/partial",
    partId: "5a",
    label: "Prepared answer B · 1 of 4",
    fields: { "5a": "11.9" },
    working: "2.5 × 4 + 7.5 × 9 + 12.5 × 12 + 17.5 × 7 + 22.5 × 3 = 417.5. 417.5 ÷ 35 = 11.93",
    sample: AI_MARKING_FIXTURE_MARKER,
    result: {
      kind: "estimate",
      points: [
        part("m1", "Four of the five midpoints are right, but the last group, 20 < t ≤ 30, has midpoint 25, not 22.5. The point needs all five, so it earns no mark.", "22.5 × 3"),
        no("m2", "Your total, 417.5, comes from the wrong midpoint. The point is for Σfx = 425."),
        yes("m3", 1, "You divided your total by 35, the number of people.", "417.5 ÷ 35"),
        no("a1", "11.9 isn't the scheme's 12.1, because of the midpoint above."),
      ],
      summary: "1 of 4 marks: dividing by 35 is right, but one wrong midpoint changed the total and the answer.",
      feedback: {
        correct: lines("You multiplied each midpoint by its frequency and divided by the total frequency, 35."),
        wrong: lines("The last group is wider than the others: 20 < t ≤ 30 has midpoint 25, not 22.5.", "So the total (417.5) and the answer (11.9) are both off."),
        improve: lines("Work each midpoint out as (lower bound + upper bound) ÷ 2 instead of adding 5 each time.", "Check that the groups are all the same width before you follow a pattern."),
      },
    },
  },

  /* ---------- 8(b): is 101 a term of 4n + 3? (1 mark: B1, with a reason) ---------- */
  {
    id: "8b/reason",
    partId: "8b",
    label: "Prepared answer A · full marks",
    fields: { "8b.choice": "No", "8b.reason": "4n + 3 = 101 gives n = 24.5, which is not a whole number" },
    working: "",
    sample: AI_MARKING_FIXTURE_MARKER,
    result: {
      kind: "estimate",
      points: [yes("b1", 1, "No, with the scheme's reason: solving 4n + 3 = 101 gives a value of n that isn't a whole number.", "n = 24.5")],
      summary: "The marking point: the right answer with a reason.",
      feedback: {
        correct: lines("You chose No and showed why: n = 24.5 isn't a whole number, so 101 isn't a term."),
        wrong: [],
        improve: lines("Nothing to add for the mark."),
      },
    },
  },
  {
    id: "8b/alternative",
    partId: "8b",
    label: "Prepared answer B · another accepted reason",
    fields: { "8b.choice": "No", "8b.reason": "101 - 3 = 98, and 98 is not a multiple of 4" },
    working: "",
    sample: AI_MARKING_FIXTURE_MARKER,
    result: {
      kind: "estimate",
      points: [yes("b1", 1, "The scheme accepts this reason: 98 is not a multiple of 4.", "98 is not a multiple of 4")],
      summary: "The marking point, with one of the reasons the scheme accepts.",
      feedback: {
        correct: lines("You chose No and gave an accepted reason: every term is 3 more than a multiple of 4, and 98 isn't a multiple of 4."),
        wrong: [],
        improve: lines("Nothing to add for the mark."),
      },
    },
  },
  {
    id: "8b/no-reason",
    partId: "8b",
    label: "Prepared answer C · no reason",
    fields: { "8b.choice": "No", "8b.reason": "" },
    working: "",
    sample: AI_MARKING_FIXTURE_MARKER,
    result: {
      kind: "estimate",
      points: [no("b1", "No is right, but the scheme doesn't accept No without a reason.")],
      summary: "No marks yet: the answer is right, but the question asks for a reason and there isn't one.",
      feedback: {
        correct: lines("You chose the right answer: 101 isn't a term of the sequence."),
        wrong: lines("There's no reason, and the scheme gives the mark only for No with a reason."),
        improve: lines("Solve 4n + 3 = 101 and say why the value of n shows 101 isn't a term."),
      },
    },
  },

  /* ---------- 10(b): make r the subject of A = 4πr² (2 marks: M1, A1) ---------- */
  {
    id: "10b/ambiguous",
    partId: "10b",
    label: "Prepared answer A · can't be marked reliably",
    fields: { "10b": "√A ÷ 4π" },
    working: "r² = A ÷ 4π",
    sample: AI_MARKING_FIXTURE_MARKER,
    result: {
      kind: "unreliable",
      message:
        "Your answer can be read as √A ÷ 4π (the root of A only) or as √(A ÷ 4π) (the root of everything), and those earn different marks. The marker can't tell which you meant, so it made no estimate. Mark it yourself with the mark scheme, or add brackets and mark it again.",
    },
  },
  {
    id: "10b/brackets",
    partId: "10b",
    label: "Prepared answer B · with brackets",
    fields: { "10b": "√(A ÷ 4π)" },
    working: "r² = A ÷ 4π",
    sample: AI_MARKING_FIXTURE_MARKER,
    result: {
      kind: "estimate",
      points: [
        yes("m1", 1, "Dividing both sides by 4π gives r² on its own, the point's first step.", "r² = A ÷ 4π"),
        yes("a1", 1, "The square root covers the whole of A ÷ 4π, as the scheme's answer does.", "√(A ÷ 4π)"),
      ],
      summary: "Both marking points: r² on its own, then the square root of the whole expression.",
      feedback: {
        correct: lines("You divided by 4π first, then took the square root of the whole right-hand side."),
        wrong: [],
        improve: lines("Keep the brackets: without them the root covers only A, which is a different expression."),
      },
    },
  },

  /* ---------- 11(a): reverse percentage (3 marks: M1, M1, A1) ---------- */
  {
    id: "11a/accepted",
    partId: "11a",
    label: "Prepared answer A · an accepted form",
    fields: { "11a": "30" },
    working: "33.60 ÷ 1.12 = 30",
    sample: AI_MARKING_FIXTURE_MARKER,
    result: {
      kind: "estimate",
      points: [
        yes("m1", 1, "Dividing by 1.12 treats $33.60 as 112% of the price before the rise.", "÷ 1.12"),
        yes("m2", 1, "33.60 ÷ 1.12 is the calculation the point describes.", "33.60 ÷ 1.12"),
        yes("a1", 1, "The scheme accepts $30 for $30.00, and the $ is printed on the answer line.", "30"),
      ],
      summary: "All three marking points, with an answer form the scheme accepts.",
      feedback: {
        correct: lines("You divided by 1.12 instead of taking 12% off $33.60, which is the usual mistake here.", "30 is accepted for $30.00."),
        wrong: [],
        improve: lines("For money, writing $30.00 is safest when a question doesn't say how to round."),
      },
    },
  },
];

/** The prepared answers for one part (shown to reviewers so the sample results can be tried). */
export function preparedAnswersFor(partId: string): readonly PreparedAnswer[] {
  return PREPARED_ANSWERS.filter((entry) => entry.partId === partId);
}

/** Parts with prepared answers, in paper order. */
export const PREPARED_PARTS: readonly string[] = [...new Set(PREPARED_ANSWERS.map((entry) => entry.partId))];

function matches(entry: PreparedAnswer, request: AiMarkingRequest): boolean {
  if (entry.partId !== request.partId || canonical(entry.working) !== canonical(request.answer.working)) return false;
  const keys = new Set([...Object.keys(entry.fields), ...Object.keys(request.answer.fields)]);
  return [...keys].every((key) => canonical(entry.fields[key] ?? "") === canonical(request.answer.fields[key] ?? ""));
}

const schemeFor = (partId: string): PartScheme | null => MATHS_SAMPLE_SCHEME.parts.find((entry) => entry.partId === partId) ?? null;

/**
 * The sample marker: the prepared result for a prepared answer, else "mark it yourself". Never a
 * mark for an answer it doesn't know. The result still passes `checkAiResult` before it is shown.
 */
export function markPrepared(request: AiMarkingRequest): AiMarkingResult {
  const scheme = request.paperId === MATHS_SAMPLE_SCHEME.paperId ? schemeFor(request.partId) : null;
  const entry = scheme ? PREPARED_ANSWERS.find((candidate) => matches(candidate, request)) : undefined;
  if (!scheme || !entry) {
    return {
      kind: "manual",
      origin: "sample",
      partId: request.partId,
      reason: "not-prepared",
      message: [
        "This prototype has no AI: it has sample results written in advance for a few prepared answers only, so it can’t mark your answer reliably. Mark it yourself with the mark scheme.",
      ],
    };
  }
  if (entry.result.kind === "unreliable") return { kind: "manual", origin: "sample", partId: request.partId, reason: "unreliable", message: [entry.result.message] };
  const raw = entry.result.points.reduce((sum, point) => sum + point.awarded, 0);
  return {
    kind: "estimate",
    origin: "sample",
    partId: request.partId,
    schemeVersion: MATHS_SAMPLE_SCHEME.version,
    max: scheme.max,
    estimate: Math.min(raw, Math.min(scheme.max, scheme.anyOf ?? scheme.max)),
    points: entry.result.points,
    summary: [entry.result.summary],
    feedback: entry.result.feedback,
  };
}

/* ---------- Sample purchases (owner brief §4, 14 Dec 2026) ---------- */

/**
 * Synthetic purchases for reviewing AI marking's entitlement states on the one sample paper
 * (Mathematics 0580 May/June 2025 Paper 4 Variant 2). Each is a variation of the fixture product
 * configurations (`variationId`), and its coverage is what `variationCoverage` reads from that
 * variation (tested). The refunded, cancelled and revoked states assume access is withdrawn: the
 * real refund and cancellation rules are the owner's open decision.
 */
export interface SamplePurchase extends ProductEntitlement {
  /** The purchased variation (SKU) in the fixture configuration. */
  readonly variationId: string;
  readonly sample: typeof AI_MARKING_FIXTURE_MARKER;
}

const LATEST_FIVE = { from: 2022, to: 2026 } as const;

const purchase = (fields: Omit<SamplePurchase, "sample" | "state">, state: ProductEntitlement["state"] = "active"): SamplePurchase => ({
  ...fields,
  state,
  sample: AI_MARKING_FIXTURE_MARKER,
});

const MATHS_SOLVED_P4 = {
  productSlug: "caie-igcse-mathematics-0580-yearly-solved-papers",
  variationId: "0580-sol-yearly-y5-p4-all-pkg-basic",
  title: "Mathematics 0580 Yearly Solved Past Papers",
  type: "yearly-solved-papers",
  subjectKey: "caie/igcse/mathematics-0580",
  coverage: { papers: [4], variants: "all", years: LATEST_FIVE },
} as const;

const MATHS_YEARLY_P2 = {
  productSlug: "caie-igcse-mathematics-0580-compiled-past-papers",
  variationId: "0580-yr-y5-p2-all",
  title: "Mathematics 0580 Compiled Past Papers",
  type: "compiled-past-papers",
  subjectKey: "caie/igcse/mathematics-0580",
  coverage: { papers: [2], variants: "all", years: LATEST_FIVE },
} as const;

const MATHS_YEARLY_P4 = { ...MATHS_YEARLY_P2, variationId: "0580-yr-y5-p4-all", coverage: { papers: [4], variants: "all", years: LATEST_FIVE } } as const;

const ACCOUNTING_YEARLY_P4 = {
  productSlug: "caie-as-a-level-accounting-9706-compiled-past-papers",
  variationId: "9706-yr-y5-p4-all",
  title: "Accounting 9706 Compiled Past Papers",
  type: "compiled-past-papers",
  subjectKey: "caie/as-a-level/accounting-9706",
  coverage: { papers: [4], variants: "all", years: LATEST_FIVE },
} as const;

export const PURCHASE_SCENARIOS: Readonly<Record<Exclude<AiPurchaseScenario, "library">, readonly SamplePurchase[]>> = {
  none: [],
  "other-paper": [purchase(MATHS_YEARLY_P2)],
  "other-subject": [purchase(ACCOUNTING_YEARLY_P4)],
  "two-products": [purchase(ACCOUNTING_YEARLY_P4), purchase(MATHS_YEARLY_P4)],
  expired: [purchase(MATHS_SOLVED_P4, "expired")],
  refunded: [purchase(MATHS_SOLVED_P4, "refunded")],
  cancelled: [purchase(MATHS_SOLVED_P4, "cancelled")],
  revoked: [purchase(MATHS_SOLVED_P4, "revoked")],
};
