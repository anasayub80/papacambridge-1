import type { BoardSlug } from "@/data/boards";
import { routes } from "@/lib/routes";
import type { McqAttempt } from "./attempt";

/*
 * Links to one multiple-choice attempt (Phase 1B.3), shared by the MCQ pages, Home and My Library
 * (1B.5) without loading the MCQ page components.
 */

/** "caie/igcse/physics-0625" → route parts. */
export function subjectParts(subjectKey: string): { board: BoardSlug; qualification: string; subject: string } {
  const [board, qualification, subject] = subjectKey.split("/");
  return { board: board as BoardSlug, qualification: qualification ?? "", subject: subject ?? "" };
}

export function solveHref(attempt: Pick<McqAttempt, "id" | "subjectKey">, from?: string | null): string {
  const { board, qualification, subject } = subjectParts(attempt.subjectKey);
  return routes.mcqSolve(board, qualification, subject, attempt.id, { from });
}

export function resultsHref(attempt: Pick<McqAttempt, "id" | "subjectKey">): string {
  const { board, qualification, subject } = subjectParts(attempt.subjectKey);
  return routes.mcqResults(board, qualification, subject, attempt.id);
}
