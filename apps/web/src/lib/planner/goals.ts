import { compareDates, daysBetween, formatDay, parseIsoDate, type IsoDate } from "@/lib/calendar-date";
import { NOTE_MAX, type ExamGoal } from "./model";

/*
 * Exam goals (Phase 1B.9E/F). An exam date is a calendar day the student typed in, with no time or
 * zone: "14 May 2027" is 14 May wherever they are, and "days to go" counts calendar days from their
 * local today. It is never an official timetable and never the end of a Pro pass.
 */

export interface GoalDraft {
  readonly subjectKey: string;
  readonly session: string;
  readonly examDate: string;
  readonly startDate: string;
  readonly note: string;
}

export interface GoalErrors {
  examDate?: string;
  startDate?: string;
  session?: string;
  note?: string;
}

/** Checks a goal as typed. Dates must be real days (29 February only in leap years). */
export function validateGoal(draft: GoalDraft, today: IsoDate): GoalErrors {
  const errors: GoalErrors = {};
  const exam = parseIsoDate(draft.examDate);
  const start = parseIsoDate(draft.startDate);
  if (!draft.examDate) errors.examDate = "Enter the exam date.";
  else if (!exam) errors.examDate = "Enter a real date, such as 14 May 2027.";
  else if (compareDates(exam, today) <= 0) errors.examDate = "Choose a date after today.";
  if (!draft.startDate) errors.startDate = "Enter when you want to start preparing.";
  else if (!start) errors.startDate = "Enter a real date.";
  else if (exam && compareDates(start, exam) >= 0) errors.startDate = "Start before the exam date.";
  if (draft.session.length > 60) errors.session = "Use 60 characters or fewer.";
  if (draft.note.length > NOTE_MAX) errors.note = `Use ${NOTE_MAX} characters or fewer.`;
  return errors;
}

export const hasErrors = (errors: GoalErrors) => Object.values(errors).some(Boolean);

/** "Today", "Tomorrow", "In 23 days", "Passed 3 days ago". */
export function daysToGo(examDate: string, today: IsoDate): { readonly days: number; readonly label: string; readonly past: boolean } {
  const days = daysBetween(today, examDate);
  if (days === 0) return { days, label: "Today", past: false };
  if (days === 1) return { days, label: "Tomorrow", past: false };
  if (days > 1) return { days, label: `In ${days} days`, past: false };
  return { days, label: days === -1 ? "Passed yesterday" : `Passed ${-days} days ago`, past: true };
}

/** "Physics: May/June 2027, 14 May 2027". */
export function goalText(goal: Pick<ExamGoal, "session" | "examDate">): string {
  return goal.session ? `${goal.session} · ${formatDay(goal.examDate)}` : formatDay(goal.examDate);
}

/** Session choices for a subject: its sessions from this month on, this year and the next two (labels only, never dates). */
export function sessionOptions(sessions: readonly (readonly [string, number])[], today: IsoDate): string[] {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  return [year, year + 1, year + 2].flatMap((y) => sessions.filter(([, m]) => y > year || m >= month).map(([label]) => `${label} ${y}`));
}

/** The upcoming goals, soonest first; passed ones last. */
export function sortGoals(goals: readonly ExamGoal[], today: IsoDate): ExamGoal[] {
  return [...goals].sort((a, b) => {
    const pa = compareDates(a.examDate, today) < 0;
    const pb = compareDates(b.examDate, today) < 0;
    return pa === pb ? compareDates(a.examDate, b.examDate) : pa ? 1 : -1;
  });
}
