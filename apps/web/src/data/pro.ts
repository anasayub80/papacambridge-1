/*
 * PapaCambridge Pro presentation (Phase 1A.6, revised in 1B.2): the Free and Pro comparison, the
 * feature explanations, the questions and the return-to-study helpers. The packages, dates and
 * access states live in `pro-sessions.ts`; which feature is Free or Pro lives in
 * `learner-access.ts`, so this page, the learner portal and the homepage always say the same thing.
 *
 * Confirmed (PRODUCT §2): Pro is a one-time exam-session pass with a visible last day, no automatic
 * renewal, and the four core benefits in PRO_BENEFITS; the MCQ solver, public past papers and the
 * PDF workspace stay free. Nothing here grants, checks or blocks anything.
 */

import { routes } from "@/lib/routes";
import {
  FEATURE_RULES,
  getBenefit,
  PRO_BENEFITS,
  type FeatureKey,
  type ProBenefitId,
  type ToolRule,
} from "./learner-access";

/* ---------- Free and Pro comparison (derived from FEATURE_RULES) ---------- */

export type CellStatus = "available" | "included" | "excluded" | "proposed" | "undecided" | "separate";

export interface CompareCell {
  readonly status: CellStatus;
  /** Short qualifier under the status, e.g. "Planned · 1B.6". */
  readonly note?: string;
}

export interface CompareRow {
  readonly id: FeatureKey;
  readonly label: string;
  readonly free: CompareCell;
  readonly pro: CompareCell;
}

export interface CompareGroup {
  readonly title: string;
  readonly rows: readonly CompareRow[];
}

export const CELL_LABELS: Readonly<Record<CellStatus, string>> = {
  available: "Available now",
  included: "Included",
  excluded: "Not included",
  proposed: "Proposed",
  undecided: "Not decided",
  separate: "Sold separately",
};

function plannedNote(rule: ToolRule): string | undefined {
  return rule.built === true ? undefined : `Planned · ${rule.built.phase}`;
}

/**
 * A feature's Free and Pro cells, from its rule. Anything open today stays "Available now" for
 * everyone; an owner-confirmed Pro feature is "Not included" in Free and "Included" in Pro with its
 * planned phase; proposals and open questions say so.
 */
export function compareCells(id: FeatureKey): { free: CompareCell; pro: CompareCell } {
  const rule = FEATURE_RULES[id];
  const planned = plannedNote(rule);
  const built = rule.built === true;
  switch (rule.tier) {
    case "free": {
      const free: CompareCell = built
        ? { status: "available", ...(id === "annotations" ? { note: "Kept in this tab" } : {}) }
        : { status: rule.basis === "owner" ? "included" : "proposed", note: planned };
      const pro: CompareCell =
        id === "annotations"
          ? { status: "undecided", note: "Saving to an account" }
          : built
            ? { status: "available" }
            : { status: "included", note: planned };
      return { free, pro };
    }
    case "pro":
      return {
        free: { status: "excluded", ...(id === "crash-courses" ? { note: "Course previews stay open" } : {}) },
        pro: { status: "included", note: planned ?? rule.note },
      };
    case "undecided":
      return built
        ? { free: { status: "available", note: "Free and Pro split not decided" }, pro: { status: "included" } }
        : { free: { status: "undecided", note: planned }, pro: { status: "undecided", note: planned } };
    case "separate":
      return {
        free: { status: "separate" },
        pro: rule.basis === "owner" ? { status: "excluded", note: "Sold separately" } : { status: "undecided", note: "Inclusion not decided" },
      };
  }
}

const row = (id: FeatureKey, label: string): CompareRow => ({ id, label, ...compareCells(id) });

/**
 * The comparison's rows, by group. Change a rule in FEATURE_RULES and the table, its phone layout,
 * the feature dialogs and the learner workspaces follow.
 */
export const COMPARISON: readonly CompareGroup[] = [
  {
    title: "Pro benefits",
    rows: [
      row("solving-videos", "Past-paper solving videos"),
      row("revision-videos", "Topic videos beside the revision notes"),
      row("crash-courses", "Crash courses"),
      row("study-assistant", "AI study tools: explanations, hints and answer checking"),
      row("topic-questions", "Interactive topical past-paper questions, with mark schemes and worked answers"),
    ],
  },
  {
    title: "Free for everyone",
    rows: [
      row("past-papers", "Yearly past papers, mark schemes and reports"),
      row("reader", "Reader with split view, find, zoom and full screen"),
      row("annotations", "Pen, highlighter and notes on papers"),
      row("mcq-solver", "MCQ solver for full multiple-choice papers"),
      row("topical-papers", "Topical past papers: browse papers by topic"),
      row("revision-notes", "Written revision notes"),
    ],
  },
  {
    title: "Other study tools",
    rows: [
      row("flashcards", "Flashcards"),
      row("mock-exams", "Mock exams and custom tests"),
      row("strengths", "Strengths, weaknesses and progress"),
      row("study-planner", "Study planner"),
    ],
  },
  {
    title: "Bought separately",
    rows: [
      row("course-previews", "Course previews"),
      row("full-courses", "Full video courses"),
      row("study-packs", "Products, including topical past-paper products"),
    ],
  },
];

/** The comparison row for a feature, so a dialog states the same rule as the table. */
export function featureRule(id: FeatureKey): CompareRow | null {
  for (const group of COMPARISON) for (const entry of group.rows) if (entry.id === id) return entry;
  return null;
}

/* ---------- What a benefit or feature is (benefit explorer and the information dialog) ---------- */

export interface FeatureDetail {
  readonly title: string;
  readonly body: string;
  /** Where to try the sample, when the prototype has one. */
  readonly sample?: { readonly href: string; readonly label: string };
}

const SAMPLE_PAPER = ["caie", "igcse", "mathematics-0580", "2025-mj-42"] as const;
const SAMPLE_SUBJECT = ["caie", "igcse", "mathematics-0580"] as const;
const SAMPLE_NOTE = ["caie", "igcse", "physics-0625", "motion"] as const;

/** Free features shown beside the Pro benefits, so it is clear what stays free. */
export const FREE_DETAILS: Readonly<Partial<Record<FeatureKey, FeatureDetail>>> = {
  "past-papers": {
    title: "Past papers and the reader",
    body: "Yearly question papers and mark schemes in the reader, side by side in split view, with notes on the page.",
    sample: { href: routes.paper(...SAMPLE_PAPER, { view: "split" }), label: "Open a sample in split view" },
  },
  "revision-notes": {
    title: "Written revision notes",
    body: "Topic-by-topic notes. The sample notes open today stay open; which written notes become Pro is not decided.",
    // A written sample note (Phase 1B.4): there is no list of a subject's notes to open.
    sample: { href: routes.note(...SAMPLE_NOTE), label: "Open a sample note" },
  },
  "mcq-solver": {
    title: "MCQ solver",
    body: "Answer full multiple-choice papers online in practice or exam mode, as a guest or signed in, then review every answer and practise your mistakes. Free for everyone, with no daily limit.",
    sample: { href: routes.mcq(), label: "Open multiple-choice practice" },
  },
  "topical-papers": {
    title: "Topical past papers",
    body: "Browse past-paper questions grouped by topic and open the paper they come from. Free today and staying free.",
    sample: { href: routes.topical(...SAMPLE_SUBJECT), label: "Browse sample topics" },
  },
};

/** Where each Pro benefit's prototype sample lives, when one exists. */
const BENEFIT_SAMPLES: Readonly<Partial<Record<ProBenefitId, { href: string; label: string }>>> = {
  // The courses this benefit named have no category since the owner's three (17 Dec 2026): every course.
  "notes-and-crash-courses": { href: routes.courses(), label: "Browse sample courses" },
  "ai-study-tools": { href: routes.paper(...SAMPLE_PAPER), label: "See the assistant prototype in the reader" },
};

/** What the information dialog shows: a benefit (all its tools) or one feature. */
export type InfoTarget = { readonly benefit: ProBenefitId } | { readonly feature: FeatureKey };

export interface InfoContent extends FeatureDetail {
  /** "PapaCambridge Pro benefit" or "Free for everyone". */
  readonly kind: "pro" | "free";
  readonly rows: readonly CompareRow[];
  /** What is still open, in words. */
  readonly open?: string;
}

export function infoContent(target: InfoTarget): InfoContent | null {
  if ("benefit" in target) {
    const benefit = getBenefit(target.benefit);
    const rows = benefit.tools.map((id) => featureRule(id)).filter((entry): entry is CompareRow => entry !== null);
    const sample = BENEFIT_SAMPLES[benefit.id];
    return { kind: "pro", title: benefit.title, body: benefit.summary, rows, ...(sample ? { sample } : {}), ...(benefit.open ? { open: benefit.open } : {}) };
  }
  const detail = FREE_DETAILS[target.feature];
  const entry = featureRule(target.feature);
  if (!detail || !entry) return null;
  return { kind: "free", ...detail, rows: [entry] };
}

/* ---------- Questions ---------- */

/** Only answers PRODUCT.md settles; the open ones say they are open. */
export const PRO_FAQ: ReadonlyArray<{ id: string; q: string; a: string }> = [
  {
    id: "renew",
    q: "Does Pro renew automatically?",
    a: "No. Pro is a one-time payment for an exam-session pass. It ends on the date shown for that session and never renews or charges you again by itself.",
  },
  {
    id: "end",
    q: "When does my Pro access end?",
    a: "On the date set for the session you choose, such as 30 June 2027 in these samples, and that last day is included. Buying earlier or later doesn't change it: nothing is counted in months from the day you pay.",
  },
  {
    id: "start",
    q: "When does my access start?",
    a: "The proposal is that it starts when your payment is confirmed. This is not decided yet.",
  },
  {
    id: "another",
    q: "Can I buy another session?",
    a: "Yes, only when you choose to. A later session gives access until that session's own date; it never adds time to the pass you have. Whether you can buy one while a pass is still running, and how overlaps, upgrades and refunds work, is not decided.",
  },
  {
    id: "after",
    q: "What happens when my pass ends?",
    a: "Pro features are no longer included and you're back on Free. Your subjects, study history, free resources and anything you bought separately all stay.",
  },
  {
    id: "include",
    q: "What does Pro include?",
    a: "Four core benefits: past-paper solving videos, notes and crash courses, AI study tools and topical past-paper questions. They are being built in later phases, so none is available yet. Board coverage, which written notes and crash courses are included, and AI limits are not decided.",
  },
  {
    id: "free",
    q: "Do I need Pro for past papers or the MCQ solver?",
    a: "No. Yearly past papers, the reader and the MCQ solver are free, for guests too. The topical past papers you can browse today stay free; the interactive topical questions are Pro.",
  },
  {
    id: "price",
    q: "How much does Pro cost?",
    a: "Not decided yet. The sessions on this page are samples, and no price or currency is set.",
  },
  {
    id: "assistant",
    q: "Is the study assistant real AI?",
    a: "No. The assistant in the reader is a design prototype with replies written in advance. Nothing you type is sent anywhere. AI study tools come later, only with reviewed safeguards for students.",
  },
  {
    id: "refund",
    q: "Can I get a refund?",
    a: "The refund rules are not decided yet.",
  },
];

/* ---------- The /pro page's URL ---------- */

// The link helpers live in `lib/pro-links.ts` so the cart (loaded on every page) doesn't carry
// the comparison and FAQ copy; they are re-exported here for the Pro page modules.
export { returnLabel, safeReturnPath } from "@/lib/pro-links";

/** The benefits in display order, re-exported for the page modules. */
export { PRO_BENEFITS };
