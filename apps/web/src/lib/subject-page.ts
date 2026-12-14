import type { Crumb } from "@/components/discovery/page-intro";
import { getBoardBySlug, isBoardSlug, type ExamBoardCandidate } from "@/data/boards";
import {
  getBoardTerms,
  getQualification,
  getSubject,
  type BoardTerms,
  type Qualification,
  type Subject,
} from "@/data/curriculum";
import { routes } from "./routes";

export interface ResolvedSubject {
  readonly board: ExamBoardCandidate;
  readonly qualification: Qualification;
  readonly subject: Subject;
  readonly terms: BoardTerms;
}

/** Route params → board, qualification and subject, or null (the page then 404s). */
export function resolveSubject(
  boardParam: string,
  qualificationParam: string,
  subjectParam: string,
): ResolvedSubject | null {
  if (!isBoardSlug(boardParam)) return null;
  const qualification = getQualification(boardParam, qualificationParam);
  const subject = getSubject(boardParam, qualificationParam, subjectParam);
  if (!qualification || !subject) return null;
  return { board: getBoardBySlug(boardParam), qualification, subject, terms: getBoardTerms(boardParam) };
}

/** Home → boards → board → qualification → subject, then the page's own trail. */
export function subjectCrumbs({ board, qualification, subject }: ResolvedSubject, tail: readonly Crumb[]): Crumb[] {
  return [
    { label: "Home", href: "/" },
    { label: "Exam boards", href: routes.boards() },
    { label: board.code, href: routes.board(board.slug) },
    { label: qualification.name, href: routes.qualification(board.slug, qualification.slug) },
    { label: subject.name, href: routes.subject(board.slug, qualification.slug, subject.slug) },
    ...tail,
  ];
}

/** "CAIE IGCSE · Syllabus code 0580" */
export function subjectEyebrow({ board, qualification, subject, terms }: ResolvedSubject): string {
  const code = subject.code && terms.codeTerm ? `${terms.codeTerm} ${subject.code}` : null;
  return [`${board.code} ${qualification.name}`, code].filter(Boolean).join(" · ");
}

/** The subject as the free-limit components name it (components/access/free-access.tsx). */
export function freeSubjectOf({ board, qualification, subject }: Pick<ResolvedSubject, "board" | "qualification" | "subject">) {
  return { board: board.slug, qualification: qualification.slug, key: `${board.slug}/${qualification.slug}/${subject.slug}`, label: subjectLabel(subject) };
}

/** A search description for a subject's resource page: what it is, then the board, level and code. */
export function resourceDescription(what: string, { board, qualification, subject }: Pick<ResolvedSubject, "board" | "qualification" | "subject">, extra = ""): string {
  return `${what} for ${board.code} ${qualification.name} ${subjectLabel(subject)}.${extra ? ` ${extra}` : ""}`;
}

/** "Mathematics 0580" or "Mathematics" where the board shows no codes. */
export function subjectLabel(subject: Subject): string {
  return subject.code ? `${subject.name} ${subject.code}` : subject.name;
}

/** Home → boards → board, then the page's own trail. */
export function boardCrumbs(board: ExamBoardCandidate, tail: readonly Crumb[]): Crumb[] {
  return [
    { label: "Home", href: "/" },
    { label: "Exam boards", href: routes.boards() },
    { label: board.code, href: routes.board(board.slug) },
    ...tail,
  ];
}
