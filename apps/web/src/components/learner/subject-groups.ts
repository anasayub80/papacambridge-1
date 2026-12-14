import { resolveSubject, type LearnerSubject } from "@/data/learner";
import { describeAccess, plural } from "@/data/pro-sessions";
import { formatShortDay } from "@/lib/calendar-date";
import type { useMaybeLearner } from "./learner-context";

type Session = ReturnType<typeof useMaybeLearner>;

/** The one-line plan context under "Student Plan" (Student Plan wording, 12 Dec 2026). */
export function proSummary(session: Session): string {
  if (!session) return "";
  const { access, accessState } = session;
  if (!access || accessState === "free") return "Free account";
  const info = describeAccess(access);
  if (!info.lastDay) return "Free account";
  if (info.state === "expired") return `Plan ended ${formatShortDay(info.lastDay)}`;
  if (info.state === "expiring") return `Plan ends ${formatShortDay(info.lastDay)} · ${plural(info.daysLeft, "day")} left`;
  return `Plan until ${formatShortDay(info.lastDay)}`;
}

/** The student's subjects: the current board and qualification first, the rest apart. */
export function splitSubjects(session: Session): { current: LearnerSubject[]; others: LearnerSubject[] } {
  const profile = session?.profile;
  const all = (profile?.subjects ?? []).map(resolveSubject).filter((s): s is LearnerSubject => s !== null);
  const inContext = (s: LearnerSubject) => s.board === profile?.board && s.qualification.slug === profile?.qualification;
  return { current: all.filter(inContext), others: all.filter((s) => !inContext(s)) };
}
