import { getBoardBySlug, isBoardSlug } from "@/data/boards";
import { getQualification, getSubject } from "@/data/curriculum";
import { INTERACTIVE_PAPERS } from "@/data/papers/interactive/catalog";
import { listNames } from "@/data/pricing";

/*
 * What the Write Papers Online and Mark My Answers pages' demonstrations share: the answer workspace's
 * own components on the first questions of a paper retyped for answering online. Today that is
 * PapaCambridge's SYNTHETIC mathematics sample paper (`data/papers/interactive/`), which ships in every
 * build, so the demos use it as it is rather than a copy. Worked out on the server as plain data; the
 * demo loads the paper's typed questions itself, and its mark scheme only when a part is checked.
 */

export interface PaperAnswerDemoBase {
  readonly paperId: string;
  readonly subjectKey: string;
  /** The listing's paper slug ("2025-mj-42"). */
  readonly item: string;
  /** "IGCSE Mathematics 0580" */
  readonly title: string;
  /** "May June 2025 · Paper 4 · Variant 2" */
  readonly detail: string;
  /** How many of the paper's questions the demo shows: the first ones without a figure to draw on. */
  readonly questions: number;
}

/** The first paper retyped for answering online, or null if none is listed in this build. */
export function paperAnswerDemoBase(questions: number): PaperAnswerDemoBase | null {
  const entry = INTERACTIVE_PAPERS[0];
  if (!entry) return null;
  const [board, qualificationSlug, subjectSlug] = entry.subjectKey.split("/");
  if (!isBoardSlug(board) || !qualificationSlug || !subjectSlug) return null;
  const qualification = getQualification(board, qualificationSlug);
  const subject = getSubject(board, qualificationSlug, subjectSlug);
  if (!qualification || !subject) return null;
  return {
    paperId: entry.id,
    subjectKey: entry.subjectKey,
    item: entry.item,
    title: `${qualification.name} ${subject.name}${subject.code ? ` ${subject.code}` : ""}`,
    detail: entry.label,
    questions,
  };
}

/** "CAIE IGCSE Mathematics 0580": the subjects with papers retyped for answering online, for the pages' copy. */
export function answerOnlineSubjects(): string {
  const names = new Set<string>();
  for (const entry of INTERACTIVE_PAPERS) {
    const [board, qualificationSlug, subjectSlug] = entry.subjectKey.split("/");
    if (!isBoardSlug(board) || !qualificationSlug || !subjectSlug) continue;
    const qualification = getQualification(board, qualificationSlug);
    const subject = getSubject(board, qualificationSlug, subjectSlug);
    if (qualification && subject) names.add(`${getBoardBySlug(board).code} ${qualification.name} ${subject.name}${subject.code ? ` ${subject.code}` : ""}`);
  }
  return listNames([...names]);
}
