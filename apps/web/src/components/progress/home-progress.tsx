"use client";

import { useLearner } from "@/components/learner/learner-context";
import { EmptyNote, Meter, Section, useSectionState } from "@/components/learner/parts";
import { compareDates, formatShortDay } from "@/lib/calendar-date";
import { useOwnedRecords } from "@/lib/learning/records";
import { daysToGo, sortGoals } from "@/lib/planner/goals";
import { taskLink } from "@/lib/planner/links";
import { planOwner, planRecords } from "@/lib/planner/model";
import { completion } from "@/lib/planner/verify";
import { filterAnswers, subjectProgress } from "@/lib/progress/aggregate";
import { formatMinutes, formatWeekday, localDay } from "@/lib/progress/days";
import { useProgress } from "@/lib/progress/use-progress";
import { routes } from "@/lib/routes";
import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { subjectName } from "./parts";

/*
 * Home's plan section (Phase 1B.9F; since 1B.11C only the plan: topics, mistakes and results are on
 * My progress), loaded after the rest of Home. Same plan records and evidence as the planner, so
 * every task and tick matches that page.
 */

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
/** Tasks Home lists before "And N more today". */
const HOME_TASKS = 3;

/** Today's plan on Home: today's tasks (a few), the nearest exam, or one action to set a plan up. */
export function HomeProgress() {
  const { profile, accessState, sections } = useLearner();
  // Reviewers can preview the loading and failed states with Prototype states → Dashboard sections.
  const [fixture, retryFixture] = useSectionState(sections);
  const mySubjects = useMemo(() => profile?.subjects ?? [], [profile]);
  const data = useProgress(mySubjects);
  const ready = data.status === "ready" && fixture === "ready" ? data : null;
  const owner = ready ? planOwner(ready.owner, ready.sample) : "";
  const plan = useOwnedRecords(planRecords, owner)[0] ?? null;

  if (data.status === "error" || fixture === "error") {
    return (
      <Section id="home-plan" title="Today’s plan" state="error" onRetry={data.status === "error" ? data.retry : retryFixture} errorText={<><b>Your plan didn&rsquo;t load.</b> The rest of Home still works.</>}>
        {null}
      </Section>
    );
  }
  if (!ready) {
    return (
      <Section id="home-plan" title="Today’s plan" state="loading" rows={2}>
        {null}
      </Section>
    );
  }

  const today = localDay(ready.now);
  const todays = plan?.generatedAt ? plan.tasks.filter((t) => t.day === today) : [];
  const next = plan?.generatedAt && !todays.length ? plan.tasks.filter((t) => compareDates(t.day, today) > 0).sort((a, b) => compareDates(a.day, b.day))[0] : undefined;
  const goal = plan ? sortGoals(plan.goals.filter((g) => plan.subjects.includes(g.subjectKey) && compareDates(g.examDate, today) >= 0), today)[0] : undefined;
  const from = routes.learnPlanner();

  return (
    <Section
      id="home-plan"
      title="Today’s plan"
      action={
        plan?.generatedAt ? (
          <Link className="lsec__link" href={routes.learnPlanner()}>
            Open planner
          </Link>
        ) : undefined
      }
    >
      {!plan?.generatedAt ? (
        <EmptyNote
          title="No study plan yet"
          action={
            <Link className="btn btn--primary btn--sm" href={routes.learnPlanner()}>
              {plan ? "Finish setting up" : "Set up a plan"}
            </Link>
          }
        />
      ) : todays.length ? (
        <ul className="pl-tasks pl-tasks--home">
          {todays.slice(0, HOME_TASKS).map((task) => {
            const done = completion(task, ready.evidence, ready.catalog);
            const link = taskLink(task, ready.catalog, accessState, from, (id) => ready.evidence.sittings.some((s) => s.id === id && s.href !== null));
            return (
              <li key={task.id} className="pl-home-task" data-done={done ? true : undefined}>
                <div className="pl-task__body">
                  <p className="pl-task__title">{task.title}</p>
                  <p className="pl-task__meta">
                    {subjectName(task.subjectKey)} · {formatMinutes(task.minutes)}
                    {done ? (
                      <>
                        {" · "}
                        <span className="pl-home-done">
                          <CircleCheck width={14} height={14} strokeWidth={2} aria-hidden="true" />
                          Done{done.by === "records" ? " (from your records)" : ""}
                        </span>
                      </>
                    ) : null}
                  </p>
                </div>
                {link.status === "open" && !done ? (
                  <Link className="btn btn--neutral btn--sm" href={link.href}>
                    Start<span className="sr-only"> {task.title}</span>
                  </Link>
                ) : null}
              </li>
            );
          })}
          {todays.length > HOME_TASKS ? (
            <li className="prg-note">
              <Link href={routes.learnPlanner()}>And {plural(todays.length - HOME_TASKS, "more task")} today</Link>
            </li>
          ) : null}
        </ul>
      ) : (
        <p className="prg-note">
          Nothing planned today.
          {next ? ` Next: ${next.title} on ${formatWeekday(next.day)}.` : " Replan in the planner to plan further ahead."}
        </p>
      )}
      {goal ? (
        <p className="pl-home-goal">
          <b>{subjectName(goal.subjectKey)}</b> exam {daysToGo(goal.examDate, today).label.toLowerCase()} · {formatShortDay(goal.examDate)}
        </p>
      ) : null}
    </Section>
  );
}

/**
 * "4 of 10 topics with enough practice · 1 needs practice": the same counts as the subject's
 * Strengths and weaknesses page (the rest are its "Not enough practice yet").
 */
export function SubjectProgressLine({ subjectKey, className }: { subjectKey: string; className: string }) {
  const { profile } = useLearner();
  const mySubjects = useMemo(() => profile?.subjects ?? [], [profile]);
  const data = useProgress(mySubjects);
  const line = useMemo(() => {
    if (data.status !== "ready") return null;
    const progress = subjectProgress(filterAnswers(data.evidence.answers, { subjects: [subjectKey] }), data.catalog, subjectKey);
    const total = progress.topics.length;
    return { total, rated: total - progress.counts.insufficient, answered: progress.topics.some((t) => t.answers > 0), needs: progress.counts["needs-practice"] };
  }, [data, subjectKey]);
  if (!line || !line.total) return <span className={`${className} ${className}--none`}>&nbsp;</span>;
  if (!line.answered) return <span className={`${className} ${className}--none`}>No practice yet</span>;
  return (
    <span className={className}>
      <Meter value={line.rated / line.total} label={`${line.rated} of ${line.total} topics with enough practice`} />
      <span>
        {line.rated} of {line.total} topics with enough practice
        {line.needs ? ` · ${line.needs} need${line.needs === 1 ? "s" : ""} practice` : ""}
      </span>
    </span>
  );
}
