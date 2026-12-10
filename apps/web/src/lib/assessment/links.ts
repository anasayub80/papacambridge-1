import { resolveSubject } from "@/data/learner";
import { mockSlug } from "@/data/assessment/model";
import { routes } from "@/lib/routes";
import type { ExamAttempt } from "./attempt";

/*
 * Links for assessment attempts (Phase 1B.8). An attempt stores its subject key; the board,
 * qualification and subject in every link come from it, so a link never loses the study context.
 */

type Where = { readonly board: Parameters<typeof routes.learnSubject>[0]; readonly qualification: string; readonly subject: string };

export function subjectParts(subjectKey: string): Where | null {
  const found = resolveSubject(subjectKey);
  return found ? { board: found.board, qualification: found.qualification.slug, subject: found.subject.slug } : null;
}

/** The exam (in progress) or the review (submitted) of an attempt. */
export function attemptHref(attempt: Pick<ExamAttempt, "id" | "subjectKey">, params: { q?: number | null; filter?: string | null } = {}): string | null {
  const where = subjectParts(attempt.subjectKey);
  return where ? routes.learnAssessment(where.board, where.qualification, where.subject, attempt.id, params) : null;
}

export function resultsHref(attempt: Pick<ExamAttempt, "id" | "subjectKey">): string | null {
  const where = subjectParts(attempt.subjectKey);
  return where ? routes.learnAssessmentResults(where.board, where.qualification, where.subject, attempt.id) : null;
}

/** Where an attempt's assessment lives: a mock's cover page, or the subject's tests page. */
export function assessmentHomeHref(attempt: Pick<ExamAttempt, "subjectKey" | "assessment">): string | null {
  const where = subjectParts(attempt.subjectKey);
  if (!where) return null;
  const slug = attempt.assessment.type === "mock" ? mockSlug(attempt.assessment.id) : null;
  return slug ? routes.learnMock(where.board, where.qualification, where.subject, slug) : routes.learnTests(where.board, where.qualification, where.subject);
}

/** The list the attempt's assessment belongs to (the subject's mocks or tests). */
export function assessmentListHref(attempt: Pick<ExamAttempt, "subjectKey" | "assessment">): string | null {
  const where = subjectParts(attempt.subjectKey);
  if (!where) return null;
  return attempt.assessment.type === "mock"
    ? routes.learnMocks(where.board, where.qualification, where.subject)
    : routes.learnTests(where.board, where.qualification, where.subject);
}
