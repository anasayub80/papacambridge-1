import type { BoardSlug } from "./boards";
import { getAllSubjects, getSubject, type Subject, type SubjectGroupId } from "./curriculum";

/**
 * Synthetic past-paper fixtures for the Phase 1A.3 prototype.
 *
 * Papers are generated from each board's exam structure (sessions, components, variants, tiers and
 * which documents exist at which level), never from a CAIE template applied to every board. The
 * years, sessions, components and document availability are sample data for UI review: they do
 * not describe real papers, coverage or content rights. Every document opens a locally generated
 * synthetic sample PDF (`public/samples/papers`), which is the same file for every paper of a
 * subject type.
 */

export type DocKind = "qp" | "ms" | "in" | "er" | "gt";
export const DOC_KINDS: readonly DocKind[] = ["qp", "ms", "in", "er", "gt"];

export function isDocKind(value: unknown): value is DocKind {
  return typeof value === "string" && (DOC_KINDS as readonly string[]).includes(value);
}

export interface ExamSession {
  readonly id: string;
  readonly label: string;
  /** Fragment used in paper identifiers, e.g. "M/J" or "Jun". */
  readonly code: string;
  readonly month: number;
  /** Tokens a student may type for this session (search). */
  readonly aliases: readonly string[];
}

/** Where a document sits: one paper, one subject's series, or every subject in the series. */
export type DocScope = "paper" | "series" | "qualification";

export interface BoardPaperRules {
  readonly sessionTerm: string;
  readonly componentTerm: string;
  /** Only boards that publish variants of the same paper (time-zone versions). */
  readonly variantTerm?: string;
  readonly docs: Readonly<Record<DocKind, { readonly label: string; readonly short: string }>>;
  readonly examinerReport: "paper" | "series";
  readonly thresholds: "series" | "qualification";
}

const S = (id: string, label: string, code: string, month: number, aliases: string[]): ExamSession => ({
  id,
  label,
  code,
  month,
  aliases,
});

const CAIE_FM = S("fm", "February March", "F/M", 3, ["fm", "m", "feb", "february", "march", "mar"]);
const CAIE_MJ = S("mj", "May June", "M/J", 6, ["mj", "s", "summer", "may", "june", "jun"]);
const CAIE_ON = S("on", "October November", "O/N", 11, ["on", "w", "winter", "oct", "october", "nov", "november"]);
const JAN = S("jan", "January", "Jan", 1, ["jan", "january"]);
const JUN = S("jun", "June", "Jun", 6, ["jun", "june", "summer", "s"]);
const MAY_JUN = S("jun", "May June", "Jun", 6, ["jun", "june", "may", "mj", "summer", "s"]);
const OCT = S("oct", "October", "Oct", 10, ["oct", "october"]);
const NOV = S("nov", "November", "Nov", 11, ["nov", "november", "w", "winter"]);
const SUMMER = S("sum", "Summer", "Sum", 6, ["summer", "sum", "june", "jun"]);
const SQA_MAY = S("may", "May", "May", 5, ["may", "diet"]);

const UK_DOCS = {
  qp: { label: "Question paper", short: "QP" },
  ms: { label: "Mark scheme", short: "MS" },
  in: { label: "Insert", short: "Insert" },
  er: { label: "Examiner report", short: "Report" },
  gt: { label: "Grade boundaries", short: "Boundaries" },
} as const;

const RULES: Readonly<Record<BoardSlug, BoardPaperRules>> = {
  caie: {
    sessionTerm: "Series",
    componentTerm: "Paper",
    variantTerm: "Variant",
    docs: {
      qp: { label: "Question paper", short: "QP" },
      ms: { label: "Mark scheme", short: "MS" },
      in: { label: "Insert", short: "Insert" },
      er: { label: "Examiner report", short: "Report" },
      gt: { label: "Grade thresholds", short: "Thresholds" },
    },
    examinerReport: "series",
    thresholds: "series",
  },
  edexcel: { sessionTerm: "Series", componentTerm: "Paper", docs: UK_DOCS, examinerReport: "paper", thresholds: "qualification" },
  aqa: { sessionTerm: "Series", componentTerm: "Paper", docs: UK_DOCS, examinerReport: "paper", thresholds: "qualification" },
  ocr: { sessionTerm: "Series", componentTerm: "Component", docs: UK_DOCS, examinerReport: "paper", thresholds: "qualification" },
  // No past papers in the IB fixtures; rules kept so every board resolves.
  ib: { sessionTerm: "Session", componentTerm: "Paper", docs: UK_DOCS, examinerReport: "series", thresholds: "series" },
  wjec: { sessionTerm: "Series", componentTerm: "Unit", docs: UK_DOCS, examinerReport: "series", thresholds: "qualification" },
  ccea: { sessionTerm: "Series", componentTerm: "Unit", docs: UK_DOCS, examinerReport: "series", thresholds: "qualification" },
  sqa: {
    sessionTerm: "Diet",
    componentTerm: "Paper",
    docs: {
      qp: { label: "Question paper", short: "QP" },
      ms: { label: "Marking instructions", short: "MI" },
      in: { label: "Insert", short: "Insert" },
      er: { label: "Course report", short: "Report" },
      gt: { label: "Grade boundaries", short: "Boundaries" },
    },
    examinerReport: "series",
    thresholds: "series",
  },
};

export function getPaperRules(board: BoardSlug): BoardPaperRules {
  return RULES[board];
}

// ---------------------------------------------------------------------------
// Exam structures (compact). `code` is the component in identifiers; `paper` is the filter value.
// ---------------------------------------------------------------------------

interface PaperTemplate {
  readonly paper: string;
  readonly code?: string;
  readonly title?: string;
  readonly tier?: string;
  readonly insert?: boolean;
}

interface QualificationPlan {
  readonly sessions: readonly ExamSession[];
  /** Variants per session id (CAIE only). */
  readonly variants?: Readonly<Record<string, readonly number[]>>;
  /** Sessions that only some groups sit (e.g. November resits for maths and English). */
  readonly limitedSessions?: { readonly ids: readonly string[]; readonly groups: readonly SubjectGroupId[] };
  readonly componentTerm?: string;
  readonly papers: Partial<Record<SubjectGroupId, readonly PaperTemplate[]>> & {
    readonly default: readonly PaperTemplate[];
  };
  /** Tiered subjects in a group use these instead. */
  readonly tiered?: Partial<Record<SubjectGroupId, readonly PaperTemplate[]>> & {
    readonly default?: readonly PaperTemplate[];
  };
  /** Per subject code. */
  readonly bySubject?: Readonly<Record<string, readonly PaperTemplate[]>>;
}

const P = (paper: string, title?: string, extra: Partial<PaperTemplate> = {}): PaperTemplate => ({
  paper,
  ...(title ? { title } : {}),
  ...extra,
});
const T = (paper: string, code: string, tier: string, title?: string): PaperTemplate => ({
  paper,
  code,
  tier,
  ...(title ? { title } : {}),
});
const numbered = (count: number, pad = false) =>
  Array.from({ length: count }, (_, i) => P(pad ? String(i + 1).padStart(2, "0") : String(i + 1)));

const FH_TWO = [T("1", "1F", "Foundation"), T("2", "2F", "Foundation"), T("1", "1H", "Higher"), T("2", "2H", "Higher")];
const FH_THREE = [
  T("1", "1F", "Foundation", "Non-calculator"),
  T("2", "2F", "Foundation", "Calculator"),
  T("3", "3F", "Foundation", "Calculator"),
  T("1", "1H", "Higher", "Non-calculator"),
  T("2", "2H", "Higher", "Calculator"),
  T("3", "3H", "Higher", "Calculator"),
];

const PLANS: Readonly<Record<string, QualificationPlan>> = {
  "caie/igcse": {
    sessions: [CAIE_FM, CAIE_MJ, CAIE_ON],
    variants: { fm: [2], mj: [1, 2, 3], on: [1, 2, 3] },
    papers: {
      default: [P("1"), P("2")],
      languages: [P("1", "Reading", { insert: true }), P("2", "Writing")],
      humanities: [P("1"), P("2", undefined, { insert: true })],
    },
    tiered: {
      mathematics: [
        P("1", "Non-calculator", { tier: "Core" }),
        P("2", "Non-calculator", { tier: "Extended" }),
        P("3", "Calculator", { tier: "Core" }),
        P("4", "Calculator", { tier: "Extended" }),
      ],
      sciences: [
        P("1", "Multiple choice", { tier: "Core" }),
        P("2", "Multiple choice", { tier: "Extended" }),
        P("3", "Theory", { tier: "Core" }),
        P("4", "Theory", { tier: "Extended" }),
        P("5", "Practical test"),
        P("6", "Alternative to practical"),
      ],
    },
  },
  "caie/o-level": {
    sessions: [CAIE_MJ, CAIE_ON],
    variants: { mj: [1, 2], on: [1, 2] },
    papers: { default: [P("1"), P("2")] },
  },
  "caie/as-a-level": {
    sessions: [CAIE_FM, CAIE_MJ, CAIE_ON],
    variants: { fm: [2], mj: [1, 2, 3], on: [1, 2, 3] },
    papers: {
      default: [P("1"), P("2"), P("3"), P("4")],
      mathematics: [
        P("1", "Pure Mathematics 1"),
        P("3", "Pure Mathematics 3"),
        P("4", "Mechanics"),
        P("5", "Probability & Statistics 1"),
        P("6", "Probability & Statistics 2"),
      ],
      sciences: [
        P("1", "Multiple choice"),
        P("2", "AS structured questions"),
        P("3", "Advanced practical skills"),
        P("4", "A Level structured questions"),
        P("5", "Planning, analysis and evaluation"),
      ],
    },
    bySubject: {
      "9231": [P("1", "Further Pure Mathematics 1"), P("2", "Further Pure Mathematics 2"), P("3", "Further Mechanics"), P("4", "Further Probability & Statistics")],
    },
  },
  "caie/pre-u": {
    sessions: [CAIE_MJ],
    papers: { default: [P("1"), P("2"), P("3")] },
  },
  "edexcel/gcse": {
    sessions: [JUN, NOV],
    limitedSessions: { ids: ["nov"], groups: ["mathematics", "languages"] },
    papers: { default: [P("1"), P("2")] },
    tiered: { mathematics: FH_THREE, default: FH_TWO },
  },
  "edexcel/international-gcse": {
    sessions: [JAN, MAY_JUN],
    papers: { default: [P("1"), P("2")] },
    tiered: { default: FH_TWO },
    bySubject: {
      "4BI1": [P("1", undefined, { code: "1B" }), P("2", undefined, { code: "2B" })],
      "4CH1": [P("1", undefined, { code: "1C" }), P("2", undefined, { code: "2C" })],
      "4PH1": [P("1", undefined, { code: "1P" }), P("2", undefined, { code: "2P" })],
      "4EA1": [P("1", "Non-fiction texts", { insert: true }), P("2", "Poetry and prose")],
    },
  },
  "edexcel/a-level": {
    sessions: [JUN],
    papers: { default: [P("1"), P("2"), P("3")] },
  },
  "edexcel/international-a-level": {
    sessions: [JAN, JUN, OCT],
    componentTerm: "Unit",
    papers: { default: [P("1"), P("2"), P("3"), P("4")] },
  },
  "aqa/gcse": {
    sessions: [JUN, NOV],
    limitedSessions: { ids: ["nov"], groups: ["mathematics", "languages"] },
    papers: {
      default: [P("1"), P("2")],
      languages: [P("1", undefined, { insert: true }), P("2", undefined, { insert: true })],
    },
    tiered: { mathematics: FH_THREE, default: FH_TWO },
  },
  "aqa/as-a-level": {
    sessions: [JUN],
    papers: { default: [P("1"), P("2"), P("3")] },
  },
  "ocr/gcse": {
    sessions: [JUN, NOV],
    limitedSessions: { ids: ["nov"], groups: ["mathematics", "languages"] },
    papers: { default: numbered(2, true) },
    tiered: {
      mathematics: [
        T("01", "01", "Foundation"),
        T("02", "02", "Foundation"),
        T("03", "03", "Foundation"),
        T("04", "04", "Higher"),
        T("05", "05", "Higher"),
        T("06", "06", "Higher"),
      ],
      default: [T("01", "01", "Foundation"), T("02", "02", "Foundation"), T("03", "03", "Higher"), T("04", "04", "Higher")],
    },
  },
  "ocr/as-a-level": {
    sessions: [JUN],
    papers: { default: numbered(3, true) },
  },
  "wjec/gcse": {
    sessions: [SUMMER, NOV],
    limitedSessions: { ids: ["nov"], groups: ["mathematics", "languages"] },
    papers: { default: [P("1"), P("2")] },
  },
  "wjec/as-a-level": {
    sessions: [SUMMER],
    papers: { default: numbered(4) },
  },
  "ccea/gcse": {
    sessions: [SUMMER],
    papers: { default: [P("1"), P("2")] },
  },
  "ccea/as-a-level": {
    sessions: [SUMMER],
    papers: { default: numbered(4) },
  },
  "sqa/national-5": {
    sessions: [SQA_MAY],
    papers: { default: [P("1"), P("2")], mathematics: [P("1", "Non-calculator"), P("2", "Calculator")] },
  },
  "sqa/higher": {
    sessions: [SQA_MAY],
    papers: { default: [P("1"), P("2")], mathematics: [P("1", "Non-calculator"), P("2", "Calculator")] },
  },
  "sqa/advanced-higher": {
    sessions: [SQA_MAY],
    papers: { default: [P("1"), P("2")], mathematics: [P("1", "Non-calculator"), P("2", "Calculator")] },
  },
};

/** Sample years. Sessions after the prototype's reference date are left out (not yet published). */
export const SAMPLE_YEARS: readonly number[] = [2026, 2025, 2024, 2023, 2022];
const LATEST = { year: 2026, month: 9 };

// ---------------------------------------------------------------------------
// Generated collection
// ---------------------------------------------------------------------------

export interface PaperDocument {
  readonly kind: DocKind;
  readonly available: boolean;
  readonly scope: DocScope;
  /** Local synthetic sample, served from /public. */
  readonly file: string;
}

export interface PastPaper {
  readonly slug: string;
  readonly year: number;
  readonly session: ExamSession;
  /** Identifier component, e.g. "42", "1H" or "01". */
  readonly component: string;
  /** Filter value: the paper, component or unit number. */
  readonly paper: string;
  readonly title?: string;
  readonly variant?: number;
  readonly tier?: string;
  /** Only boards whose subjects carry codes, e.g. "0580/42/M/J/25". */
  readonly identifier?: string;
  /** QP, MS and insert, plus the examiner report where the board publishes one per paper. */
  readonly docs: readonly PaperDocument[];
}

export interface SeriesDocument extends PaperDocument {
  readonly slug: string;
}

export interface SeriesGroup {
  readonly key: string;
  readonly year: number;
  readonly session: ExamSession;
  readonly papers: readonly PastPaper[];
  /** Examiner report (where per series) and thresholds. */
  readonly docs: readonly SeriesDocument[];
}

export interface PastPaperCollection {
  readonly subject: Subject;
  readonly rules: BoardPaperRules;
  readonly componentTerm: string;
  readonly groups: readonly SeriesGroup[];
  readonly papers: readonly PastPaper[];
}

type SampleFamily = "maths" | "science" | "general";

function familyFor(subject: Subject): SampleFamily {
  if (subject.group === "mathematics") return "maths";
  if (subject.group === "sciences") return "science";
  return "general";
}

const SAMPLE_BASE = "/samples/papers";

export function sampleFile(kind: DocKind, subject: Subject): string {
  switch (kind) {
    case "qp":
    case "ms":
      return `${SAMPLE_BASE}/sample-${familyFor(subject)}-${kind}.pdf`;
    case "in":
      return `${SAMPLE_BASE}/sample-insert.pdf`;
    case "er":
      return `${SAMPLE_BASE}/sample-examiner-report.pdf`;
    case "gt":
      return `${SAMPLE_BASE}/sample-grade-thresholds.pdf`;
  }
}

/** Small stable hash, so "missing" sample documents are the same on every render. */
function hash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function templatesFor(plan: QualificationPlan, subject: Subject): readonly PaperTemplate[] {
  if (subject.code && plan.bySubject?.[subject.code]) return plan.bySubject[subject.code]!;
  if (subject.tiers && plan.tiered) {
    const tiered = plan.tiered[subject.group] ?? plan.tiered.default;
    if (tiered) return tiered;
  }
  return plan.papers[subject.group] ?? plan.papers.default;
}

export function formatIdentifier(code: string, component: string, session: ExamSession, year: number): string {
  return `${code}/${component}/${session.code}/${String(year).slice(-2)}`;
}

function sessionsFor(plan: QualificationPlan, subject: Subject): ExamSession[] {
  return plan.sessions.filter(
    (session) =>
      !plan.limitedSessions?.ids.includes(session.id) || plan.limitedSessions.groups.includes(subject.group),
  );
}

/** The exam sessions a subject is sat in ("May June" and its month), from the board's sample paper plan (Phase 1B.9 planner). Never dates. */
export function examSessionLabels(subject: Subject): [string, number][] {
  const plan = PLANS[`${subject.boardSlug}/${subject.qualificationSlug}`];
  return plan ? sessionsFor(plan, subject).map((session) => [session.label, session.month]) : [];
}

function buildCollection(subject: Subject): PastPaperCollection | null {
  if (!subject.resources.includes("yearly-papers")) return null;
  const plan = PLANS[`${subject.boardSlug}/${subject.qualificationSlug}`];
  if (!plan) return null;
  const rules = getPaperRules(subject.boardSlug);
  const templates = templatesFor(plan, subject);
  const sessions = sessionsFor(plan, subject);
  const groups: SeriesGroup[] = [];

  for (const year of SAMPLE_YEARS) {
    for (const session of [...sessions].sort((a, b) => b.month - a.month)) {
      if (year > LATEST.year || (year === LATEST.year && session.month > LATEST.month)) continue;
      const key = `${year}-${session.id}`;
      const papers: PastPaper[] = [];
      const variants = plan.variants?.[session.id] ?? [0];

      for (const template of templates) {
        for (const variant of variants) {
          const component = variant ? `${template.paper}${variant}` : (template.code ?? template.paper);
          const slug = `${key}-${component.toLowerCase()}`;
          const seed = hash(`${subject.boardSlug}/${subject.slug}/${slug}`);
          const docs: PaperDocument[] = [
            { kind: "qp", available: true, scope: "paper", file: sampleFile("qp", subject) },
            // About one paper in seventeen has no mark scheme in the sample set (unavailable state).
            { kind: "ms", available: seed % 17 !== 0, scope: "paper", file: sampleFile("ms", subject) },
          ];
          if (template.insert) {
            docs.push({ kind: "in", available: true, scope: "paper", file: sampleFile("in", subject) });
          }
          if (rules.examinerReport === "paper") {
            docs.push({ kind: "er", available: year > 2022, scope: "paper", file: sampleFile("er", subject) });
          }
          papers.push({
            slug,
            year,
            session,
            component,
            paper: template.paper,
            ...(template.title ? { title: template.title } : {}),
            ...(variant ? { variant } : {}),
            ...(template.tier ? { tier: template.tier } : {}),
            ...(subject.code ? { identifier: formatIdentifier(subject.code, component, session, year) } : {}),
            docs,
          });
        }
      }

      const seriesDocs: SeriesDocument[] = [];
      if (rules.examinerReport === "series") {
        seriesDocs.push({
          kind: "er",
          slug: `${key}-er`,
          available: year > 2022,
          scope: "series",
          file: sampleFile("er", subject),
        });
      }
      seriesDocs.push({
        kind: "gt",
        slug: `${key}-gt`,
        available: true,
        scope: rules.thresholds === "qualification" ? "qualification" : "series",
        file: sampleFile("gt", subject),
      });
      groups.push({ key, year, session, papers, docs: seriesDocs });
    }
  }

  return {
    subject,
    rules,
    componentTerm: plan.componentTerm ?? rules.componentTerm,
    groups,
    papers: groups.flatMap((group) => group.papers),
  };
}

const CACHE = new Map<string, PastPaperCollection | null>();

export function getPastPapers(subject: Subject): PastPaperCollection | null {
  const key = `${subject.boardSlug}/${subject.qualificationSlug}/${subject.slug}`;
  if (!CACHE.has(key)) CACHE.set(key, buildCollection(subject));
  return CACHE.get(key) ?? null;
}

export function hasPastPapers(subject: Subject): boolean {
  return subject.resources.includes("yearly-papers") && Boolean(PLANS[`${subject.boardSlug}/${subject.qualificationSlug}`]);
}

export type PastPaperItem =
  | { readonly type: "paper"; readonly paper: PastPaper; readonly group: SeriesGroup }
  | { readonly type: "series"; readonly doc: SeriesDocument; readonly group: SeriesGroup };

/** A paper (`2025-mj-42`) or a series document (`2025-mj-gt`) by its URL slug. */
export function findPastPaperItem(collection: PastPaperCollection, slug: string): PastPaperItem | null {
  for (const group of collection.groups) {
    if (!slug.startsWith(`${group.key}-`)) continue;
    const doc = group.docs.find((d) => d.slug === slug);
    if (doc) return { type: "series", doc, group };
    const paper = group.papers.find((p) => p.slug === slug);
    if (paper) return { type: "paper", paper, group };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Labels
// ---------------------------------------------------------------------------

export function seriesLabel(group: { year: number; session: ExamSession }): string {
  return `${group.session.label} ${group.year}`;
}

/** "Paper 4 · Variant 2" or "Paper 1 · Higher". */
export function paperHeading(collection: PastPaperCollection, paper: PastPaper): string {
  const parts = [`${collection.componentTerm} ${paper.paper}`];
  if (paper.variant && collection.rules.variantTerm) parts.push(`${collection.rules.variantTerm} ${paper.variant}`);
  return parts.join(" · ");
}

/** Tier and title, e.g. "Extended · Calculator". */
export function paperDetail(paper: PastPaper): string {
  return [paper.tier, paper.title].filter(Boolean).join(" · ");
}

export function docLabel(rules: BoardPaperRules, kind: DocKind): string {
  return rules.docs[kind].label;
}

/** "Question papers", "Marking instructions", "Grade boundaries". */
export function pluralDocLabel(label: string): string {
  return label.endsWith("s") ? label : `${label}s`;
}

/** Says who a series document covers, so a report is never mistaken for one paper's. */
export function seriesDocScopeLabel(collection: PastPaperCollection, doc: SeriesDocument, qualificationName: string): string {
  if (doc.scope === "qualification") return `All ${qualificationName} subjects`;
  return `All ${collection.subject.name} papers`;
}

/**
 * The scope to show beside a series document in a list, only when it says something the list
 * doesn't: a report or threshold table for the whole qualification ("All GCSE subjects"). A
 * subject's own series documents sit under their series heading, so repeating "All Mathematics
 * papers" under each one adds a line and no information (owner brief, 14 Dec 2026). Screen readers
 * still get the full scope from `seriesDocScopeLabel`.
 */
export function seriesDocWiderScope(doc: SeriesDocument, qualificationName: string): string | null {
  return doc.scope === "qualification" ? `All ${qualificationName} subjects` : null;
}

// ---------------------------------------------------------------------------
// Filters (URL state)
// ---------------------------------------------------------------------------

export type DocFilter = "ms" | "in" | "er";

export interface PaperFilters {
  readonly year?: number;
  readonly session?: string;
  readonly paper?: string;
  readonly variant?: number;
  readonly tier?: string;
  readonly doc?: DocFilter;
  readonly q?: string;
}

export interface FacetOption<T extends string | number = string> {
  readonly value: T;
  readonly label: string;
}

export interface PaperFacets {
  readonly years: readonly FacetOption<number>[];
  readonly sessions: readonly FacetOption[];
  readonly papers: readonly FacetOption[];
  readonly variants: readonly FacetOption<number>[];
  readonly tiers: readonly FacetOption[];
  readonly docs: readonly FacetOption<DocFilter>[];
}

const DOC_FILTER_LABELS: Record<DocFilter, string> = {
  ms: "With mark scheme",
  in: "With insert",
  er: "With examiner report",
};

/** Only the facets that can narrow this subject's list (one value = no filter shown). */
export function getFacets(collection: PastPaperCollection): PaperFacets {
  const years = [...new Set(collection.groups.map((g) => g.year))];
  const sessions = new Map<string, ExamSession>();
  for (const group of collection.groups) sessions.set(group.session.id, group.session);
  const papers = [...new Set(collection.papers.map((p) => p.paper))].sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true }),
  );
  const variants = [...new Set(collection.papers.flatMap((p) => (p.variant ? [p.variant] : [])))].sort(
    (a, b) => a - b,
  );
  const tiers = [...new Set(collection.papers.flatMap((p) => (p.tier ? [p.tier] : [])))];

  const docKinds = new Set<DocFilter>();
  for (const paper of collection.papers) {
    for (const doc of paper.docs) {
      if (doc.kind === "ms" || doc.kind === "in" || doc.kind === "er") docKinds.add(doc.kind);
    }
  }
  const msAlwaysThere = collection.papers.every((p) => p.docs.some((d) => d.kind === "ms" && d.available));
  if (msAlwaysThere) docKinds.delete("ms");
  const docs = (["ms", "in", "er"] as const)
    .filter((kind) => docKinds.has(kind))
    .map((kind) => ({
      value: kind,
      label:
        kind === "ms"
          ? `With ${collection.rules.docs.ms.label.toLowerCase()}`
          : kind === "er"
            ? `With ${collection.rules.docs.er.label.toLowerCase()}`
            : DOC_FILTER_LABELS[kind],
    }));

  const term = collection.componentTerm;
  return {
    years: years.length > 1 ? years.map((y) => ({ value: y, label: String(y) })) : [],
    sessions:
      sessions.size > 1
        ? [...sessions.values()].sort((a, b) => a.month - b.month).map((s) => ({ value: s.id, label: s.label }))
        : [],
    papers: papers.length > 1 ? papers.map((p) => ({ value: p, label: `${term} ${p}` })) : [],
    variants:
      variants.length > 1 && collection.rules.variantTerm
        ? variants.map((v) => ({ value: v, label: `${collection.rules.variantTerm} ${v}` }))
        : [],
    tiers: tiers.length > 1 ? tiers.map((t) => ({ value: t.toLowerCase(), label: t })) : [],
    docs,
  };
}

type ParamSource = { get(name: string): string | null } | Record<string, string | string[] | undefined>;

function readParam(source: ParamSource, name: string): string | undefined {
  if (typeof (source as { get?: unknown }).get === "function") {
    return (source as { get(name: string): string | null }).get(name) ?? undefined;
  }
  const value = (source as Record<string, string | string[] | undefined>)[name];
  return (Array.isArray(value) ? value[0] : value) ?? undefined;
}

/** URL → filters, keeping only values this subject offers. */
export function parsePaperFilters(source: ParamSource, facets: PaperFacets): PaperFilters {
  const has = <T extends string | number>(options: readonly FacetOption<T>[], value: T | undefined) =>
    value !== undefined && options.some((o) => o.value === value);
  const year = Number(readParam(source, "year"));
  const variant = Number(readParam(source, "variant"));
  const session = readParam(source, "session");
  const paper = readParam(source, "paper");
  const tier = readParam(source, "tier")?.toLowerCase();
  const doc = readParam(source, "doc") as DocFilter | undefined;
  const q = readParam(source, "q")?.trim().slice(0, 80);
  return {
    ...(has(facets.years, year) ? { year } : {}),
    ...(has(facets.sessions, session) ? { session } : {}),
    ...(has(facets.papers, paper) ? { paper } : {}),
    ...(has(facets.variants, variant) ? { variant } : {}),
    ...(has(facets.tiers, tier) ? { tier } : {}),
    ...(has(facets.docs, doc) ? { doc } : {}),
    ...(q ? { q } : {}),
  };
}

export function filtersToParams(filters: PaperFilters): Record<string, string | null> {
  return {
    year: filters.year ? String(filters.year) : null,
    session: filters.session ?? null,
    paper: filters.paper ?? null,
    variant: filters.variant ? String(filters.variant) : null,
    tier: filters.tier ?? null,
    doc: filters.doc ?? null,
    q: filters.q?.trim() || null,
  };
}

function compact(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** Free-text match on identifier, component, title, tier, session or year. */
export function matchesPaperQuery(collection: PastPaperCollection, paper: PastPaper, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const cq = compact(q);
  if (paper.identifier && cq.length >= 2 && compact(paper.identifier).includes(cq)) return true;
  const haystack = [
    paper.identifier ?? "",
    `${collection.componentTerm} ${paper.paper}`,
    `p${paper.paper}`,
    paper.component,
    paper.title ?? "",
    paper.tier ?? "",
    paper.variant ? `variant ${paper.variant} v${paper.variant}` : "",
    paper.session.label,
    String(paper.year),
  ]
    .join(" ")
    .toLowerCase();
  return q.split(/\s+/).every((token) => haystack.includes(token) || compact(haystack).includes(compact(token)));
}

export function filterPastPapers(collection: PastPaperCollection, filters: PaperFilters): SeriesGroup[] {
  const result: SeriesGroup[] = [];
  for (const group of collection.groups) {
    if (filters.year && group.year !== filters.year) continue;
    if (filters.session && group.session.id !== filters.session) continue;
    const papers = group.papers.filter((paper) => {
      if (filters.paper && paper.paper !== filters.paper) return false;
      if (filters.variant && paper.variant !== filters.variant) return false;
      if (filters.tier && paper.tier?.toLowerCase() !== filters.tier) return false;
      if (filters.doc && !paper.docs.some((d) => d.kind === filters.doc && d.available)) return false;
      return matchesPaperQuery(collection, paper, filters.q ?? "");
    });
    if (papers.length > 0) result.push({ ...group, papers });
  }
  return result;
}

export function countActiveFilters(filters: PaperFilters): number {
  return (["year", "session", "paper", "variant", "tier", "doc", "q"] as const).filter((key) => filters[key]).length;
}

// ---------------------------------------------------------------------------
// Paper identifiers in global search
// ---------------------------------------------------------------------------

export interface PaperQueryMatch {
  readonly subject: Subject;
  readonly collection: PastPaperCollection;
  /** Exact paper, or a series of the subject (code + session + year). */
  readonly paper?: PastPaper;
  readonly group?: SeriesGroup;
  readonly doc?: DocKind;
}

const DOC_TOKENS: Record<string, DocKind> = { qp: "qp", ms: "ms", in: "in", er: "er", gt: "gt", mi: "ms" };

let codeIndex: Map<string, Subject[]> | null = null;

function subjectsByCode(code: string): Subject[] {
  if (!codeIndex) {
    codeIndex = new Map();
    for (const subject of getAllSubjects()) {
      if (!subject.code || !hasPastPapers(subject)) continue;
      for (const c of [subject.code, ...(subject.aliasCodes ?? [])]) {
        const key = c.toLowerCase();
        codeIndex.set(key, [...(codeIndex.get(key) ?? []), subject]);
      }
    }
  }
  return codeIndex.get(code) ?? [];
}

function toYear(token: string): number | null {
  if (/^\d{4}$/.test(token)) return Number(token);
  if (/^\d{2}$/.test(token)) return 2000 + Number(token);
  return null;
}

/**
 * Reads paper identifiers in the forms students paste: "0580/42/M/J/25", "0580_s25_qp_42",
 * "8461/1H/Jun/25", "4BI1 1B June 2025" and "9709 w25 12". The code must come first. A code with a
 * session and year but no component resolves to that series of the subject.
 */
export function resolvePaperQuery(query: string): PaperQueryMatch[] {
  const raw = query.trim().toLowerCase();
  if (raw.length < 6) return [];
  let tokens = raw.split(/[\s/_.,-]+/).filter(Boolean);
  const [code, ...rest] = tokens;
  if (!code) return [];
  const subjects = subjectsByCode(code);
  if (subjects.length === 0 || rest.length === 0) return [];

  // Join single letters ("m", "j" → "mj") so CAIE's M/J, O/N and F/M read as one session token.
  tokens = [];
  for (const token of rest) {
    const previous = tokens[tokens.length - 1];
    if (token.length === 1 && /[a-z]/.test(token) && previous && previous.length === 1 && /[a-z]/.test(previous)) {
      tokens[tokens.length - 1] = previous + token;
    } else {
      tokens.push(token);
    }
  }

  const matches: PaperQueryMatch[] = [];
  for (const subject of subjects) {
    const collection = getPastPapers(subject);
    if (!collection) continue;
    const sessions = [...new Map(collection.groups.map((g) => [g.session.id, g.session])).values()];
    let doc: DocKind | undefined;
    let session: ExamSession | undefined;
    let year: number | null = null;
    const others: string[] = [];

    for (const token of tokens) {
      if (DOC_TOKENS[token]) {
        doc = DOC_TOKENS[token];
        continue;
      }
      const glued = /^([a-z]+)(\d{2}|\d{4})$/.exec(token);
      const gluedSession = glued ? sessions.find((s) => s.aliases.includes(glued[1]!)) : undefined;
      if (glued && gluedSession) {
        session = gluedSession;
        year = toYear(glued[2]!);
        continue;
      }
      const named = sessions.find((s) => s.aliases.includes(token) || s.code.toLowerCase().replace("/", "") === token);
      if (named && !session) {
        session = named;
        continue;
      }
      others.push(token);
    }

    // The component comes straight after the code; a later number is the year.
    let component: string | undefined;
    for (const token of others) {
      const asYear = toYear(token);
      const isComponent = collection.papers.some((p) => p.component.toLowerCase() === token);
      if (!component && isComponent) {
        component = token;
      } else if (year === null && asYear && SAMPLE_YEARS.includes(asYear)) {
        year = asYear;
      }
    }
    if (!session || year === null) continue;
    const group = collection.groups.find((g) => g.year === year && g.session.id === session.id);
    if (!group) continue;
    if (component) {
      const paper = group.papers.find((p) => p.component.toLowerCase() === component);
      if (paper) matches.push({ subject, collection, paper, group, ...(doc ? { doc } : {}) });
    } else {
      matches.push({ subject, collection, group });
    }
  }
  return matches;
}

/** Subjects that have a sample past-paper listing (for search and tests). */
export function getSubjectsWithPastPapers(): Subject[] {
  return getAllSubjects().filter(hasPastPapers);
}

export function getPastPapersFor(board: BoardSlug, qualification: string, subjectSlug: string) {
  const subject = getSubject(board, qualification, subjectSlug);
  return subject ? getPastPapers(subject) : null;
}
