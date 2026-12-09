import { routes } from "@/lib/routes";
import { getBoardBySlug, isBoardSlug, type BoardSlug } from "../boards";
import { getAllSubjects, getQualification, getSubject, type Subject } from "../curriculum";
import { subjectKey } from "../learner";
import {
  findPastPaperItem,
  getPastPapers,
  resolvePaperQuery,
  type PastPaper,
  type PastPaperCollection,
  type SeriesGroup,
} from "../past-papers";
import { MCQ_CONTENT_VERSION, type McqDocRef, type McqPaperMeta } from "./model";
import { isSupportedPaper, mcqPaperId, mcqSubjectRule, MCQ_SUBJECTS, type McqSubjectRule } from "./registry";

/*
 * Server-side MCQ catalogue (Phase 1B.3): joins the registry of prepared papers with the synthetic
 * past-paper fixtures, so the solver shows the same identifiers, sessions, variants and tiers as the
 * paper listings and the reader. Pages pass the resulting `McqPaperMeta` (plain data) to client
 * components; the fixtures themselves never reach the client from here.
 */

const isMultipleChoice = (paper: PastPaper) => /multiple choice/i.test(paper.title ?? "");

function docRef(collection: PastPaperCollection, paper: PastPaper, kind: "qp" | "ms"): McqDocRef | null {
  const doc = paper.docs.find((d) => d.kind === kind);
  if (!doc) return null;
  const { subject } = collection;
  return {
    available: doc.available,
    file: doc.file,
    label: collection.rules.docs[kind].label,
    short: collection.rules.docs[kind].short,
    href: routes.paper(subject.boardSlug, subject.qualificationSlug, subject.slug, paper.slug, { doc: kind }),
  };
}

function toMeta(rule: McqSubjectRule, collection: PastPaperCollection, group: SeriesGroup, paper: PastPaper): McqPaperMeta {
  const { subject, rules } = collection;
  const board = getBoardBySlug(subject.boardSlug);
  const qualification = getQualification(subject.boardSlug, subject.qualificationSlug)!;
  const key = subjectKey(subject.boardSlug, subject.qualificationSlug, subject.slug);
  return {
    id: mcqPaperId(key, paper.slug),
    subjectKey: key,
    board: subject.boardSlug,
    boardCode: board.code,
    qualification: subject.qualificationSlug,
    qualificationName: qualification.name,
    subject: subject.slug,
    subjectName: subject.name,
    code: subject.code ?? "",
    family: rule.family,
    paperSlug: paper.slug,
    year: group.year,
    sessionId: group.session.id,
    sessionLabel: group.session.label,
    sessionTerm: rules.sessionTerm,
    componentTerm: collection.componentTerm,
    variantTerm: rules.variantTerm ?? null,
    paper: paper.paper,
    component: paper.component,
    variant: paper.variant ?? null,
    tier: paper.tier ?? null,
    title: paper.title ?? "Multiple choice",
    identifier: paper.identifier ?? `${subject.code ?? subject.name} ${paper.component} ${group.session.label} ${group.year}`,
    questionCount: rule.questions,
    totalMarks: rule.questions,
    minutes: rule.minutes,
    calculator: rule.calculator,
    conditions: [
      rule.calculator ? "Calculator allowed" : "No calculator",
      "One mark per question",
      "No marks taken away for wrong answers",
    ],
    warnings: [600, 300, 60],
    contentVersion: MCQ_CONTENT_VERSION,
    docs: { qp: docRef(collection, paper, "qp"), ms: docRef(collection, paper, "ms") },
    gradeThresholds: null,
  };
}

function subjectFromKey(key: string): Subject | null {
  const [board, qualification, slug] = key.split("/");
  if (!board || !qualification || !slug || !isBoardSlug(board)) return null;
  return getSubject(board, qualification, slug) ?? null;
}

const CACHE = new Map<string, readonly McqPaperMeta[]>();

/** Every supported paper of a subject, newest series first (the listing's order). */
export function mcqPapersForSubject(subject: Subject): readonly McqPaperMeta[] {
  const key = subjectKey(subject.boardSlug, subject.qualificationSlug, subject.slug);
  const cached = CACHE.get(key);
  if (cached) return cached;
  const rule = mcqSubjectRule(key);
  const collection = getPastPapers(subject);
  const list: McqPaperMeta[] = [];
  if (rule && collection) {
    for (const group of collection.groups) {
      for (const paper of group.papers) {
        if (isMultipleChoice(paper) && isSupportedPaper(key, { paper: paper.paper, year: group.year, variant: paper.variant ?? null })) {
          list.push(toMeta(rule, collection, group, paper));
        }
      }
    }
  }
  CACHE.set(key, list);
  return list;
}

export interface McqSubjectSummary {
  readonly subject: Subject;
  readonly key: string;
  readonly boardCode: string;
  readonly qualificationName: string;
  readonly papers: number;
  readonly years: readonly number[];
}

/** Subjects with prepared MCQ papers, in the registry's order. */
export function mcqSubjects(): readonly McqSubjectSummary[] {
  return MCQ_SUBJECTS.flatMap((rule) => {
    const subject = subjectFromKey(rule.subjectKey);
    if (!subject) return [];
    const papers = mcqPapersForSubject(subject);
    return papers.length
      ? [
          {
            subject,
            key: rule.subjectKey,
            boardCode: getBoardBySlug(subject.boardSlug).code,
            qualificationName: getQualification(subject.boardSlug, subject.qualificationSlug)!.name,
            papers: papers.length,
            years: [...new Set(papers.map((p) => p.year))],
          },
        ]
      : [];
  });
}

export type McqPaperLookup =
  | { readonly status: "supported"; readonly meta: McqPaperMeta }
  /** A real fixture paper without prepared MCQ content (not multiple choice, or not prepared). */
  | {
      readonly status: "unsupported";
      readonly subject: Subject;
      readonly paper: PastPaper;
      readonly group: SeriesGroup;
      readonly multipleChoice: boolean;
      readonly readerHref: string;
    };

export function findMcqPaper(board: string, qualification: string, subjectSlug: string, paperSlug: string): McqPaperLookup | null {
  if (!isBoardSlug(board)) return null;
  const subject = getSubject(board, qualification, subjectSlug);
  const collection = subject ? getPastPapers(subject) : null;
  if (!subject || !collection) return null;
  const item = findPastPaperItem(collection, paperSlug);
  if (!item || item.type !== "paper") return null;
  const meta = mcqPapersForSubject(subject).find((p) => p.paperSlug === paperSlug);
  if (meta) return { status: "supported", meta };
  return {
    status: "unsupported",
    subject,
    paper: item.paper,
    group: item.group,
    multipleChoice: isMultipleChoice(item.paper),
    readerHref: routes.paper(board as BoardSlug, qualification, subjectSlug, paperSlug),
  };
}

/** The supported paper for a past-paper row, or null (the listing and reader show "Solve online" only then). */
export function mcqPaperFor(subject: Subject, paperSlug: string): McqPaperMeta | null {
  return mcqPapersForSubject(subject).find((p) => p.paperSlug === paperSlug) ?? null;
}

export function allMcqPapers(): readonly McqPaperMeta[] {
  return getAllSubjects().flatMap((subject) => (mcqSubjectRule(subjectKey(subject.boardSlug, subject.qualificationSlug, subject.slug)) ? mcqPapersForSubject(subject) : []));
}

export type McqQueryResult =
  | { readonly kind: "paper"; readonly meta: McqPaperMeta }
  | { readonly kind: "series"; readonly papers: readonly McqPaperMeta[]; readonly label: string }
  | { readonly kind: "unsupported"; readonly identifier: string; readonly readerHref: string; readonly multipleChoice: boolean };

/**
 * Exact identifier search ("0625/22/M/J/25", "0625 s25 22", "0610 June 2025"): reuses the past-paper
 * identifier reader, then keeps what has MCQ content and explains what does not.
 */
export function resolveMcqQuery(query: string): McqQueryResult[] {
  const results: McqQueryResult[] = [];
  for (const match of resolvePaperQuery(query)) {
    const supported = mcqPapersForSubject(match.subject);
    if (match.paper) {
      const meta = supported.find((p) => p.paperSlug === match.paper!.slug);
      results.push(
        meta
          ? { kind: "paper", meta }
          : {
              kind: "unsupported",
              identifier: match.paper.identifier ?? match.paper.slug,
              readerHref: routes.paper(match.subject.boardSlug, match.subject.qualificationSlug, match.subject.slug, match.paper.slug),
              multipleChoice: isMultipleChoice(match.paper),
            },
      );
    } else if (match.group) {
      const papers = supported.filter((p) => p.year === match.group!.year && p.sessionId === match.group!.session.id);
      if (papers.length) results.push({ kind: "series", papers, label: `${match.subject.name} ${match.subject.code ?? ""} · ${match.group.session.label} ${match.group.year}` });
    }
  }
  return results;
}
