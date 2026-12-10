import { resolveSubject } from "@/data/learner";
import { filterActivity, filterAnswers, subjectProgress, type SubjectProgress } from "@/lib/progress/aggregate";
import type { ProgressCatalog } from "@/lib/progress/catalog";
import type { ActivityRecord, AnswerRecord, Evidence, Sitting } from "@/lib/progress/evidence";
import { rangeStart, SOURCES, TYPES, type ProgressParams } from "@/lib/progress/filters";

/*
 * What a progress view shows once the URL's filters are applied (Phase 1B.9B): the same functions
 * for My Progress, a subject's progress page and Home, so their numbers always agree.
 */

export interface Scope {
  /** Subjects in view: the student's subjects plus any other subject with records, or the one chosen. */
  readonly subjects: readonly string[];
  /** Every subject the filters could offer (before board, qualification or subject narrow it). */
  readonly allSubjects: readonly string[];
  readonly answers: readonly AnswerRecord[];
  readonly activity: readonly ActivityRecord[];
  readonly sittings: readonly Sitting[];
  readonly progress: readonly SubjectProgress[];
  /** The time filter's start (ms), or null for all time. */
  readonly from: number | null;
}

export function scopeFor(evidence: Evidence, catalog: ProgressCatalog, mySubjects: readonly string[], params: ProgressParams, now: number): Scope {
  const recorded = new Set<string>([...evidence.answers.map((a) => a.subjectKey), ...evidence.activity.map((a) => a.subjectKey)]);
  const allSubjects = [...new Set([...mySubjects, ...recorded])].filter((key) => resolveSubject(key) && catalog.subjects[key]);
  const subjects = allSubjects.filter((key) => {
    const [board, qual] = key.split("/");
    return (!params.board || board === params.board) && (!params.qual || qual === params.qual) && (!params.subject || key === params.subject);
  });
  const from = rangeStart(params.range, now);
  const origins = params.type ? TYPES.find((t) => t.value === params.type)?.origins : null;
  const source = params.source ? SOURCES.find((s) => s.value === params.source)?.source : null;
  const answers = filterAnswers(evidence.answers, { subjects, from, origins, source });
  const activity = filterActivity(evidence.activity, { subjects, from });
  const sittings = evidence.sittings.filter(
    (sitting) => subjects.includes(sitting.subjectKey) && (from === null || sitting.at >= from) && (!origins || origins.includes(sitting.origin)),
  );
  const progress = subjects.map((key) => subjectProgress(answers, catalog, key));
  return { subjects, allSubjects, answers, activity, sittings, progress, from };
}

/** Marks per attempt (for "Recent results"), from the answers in scope. */
export function attemptMarks(answers: readonly AnswerRecord[], attemptId: string) {
  let earned = 0;
  let available = 0;
  let pending = 0;
  let count = 0;
  const sources = new Set<string>();
  for (const answer of answers) {
    if (answer.attemptId !== attemptId) continue;
    if (answer.state === "pending") pending += 1;
    if (answer.state !== "marked") continue;
    earned += answer.marks ?? 0;
    available += answer.max;
    count += 1;
    if (answer.source) sources.add(answer.source);
  }
  return { earned, available, pending, count, sources };
}
