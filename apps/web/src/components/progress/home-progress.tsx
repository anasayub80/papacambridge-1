"use client";

import { useLearner } from "@/components/learner/learner-context";
import { EmptyNote, Meter, Section, useSectionState } from "@/components/learner/parts";
import { compareDates, formatShortDay } from "@/lib/calendar-date";
import { useOwnedRecords } from "@/lib/learning/records";
import { daysToGo, sortGoals } from "@/lib/planner/goals";
import { taskLink } from "@/lib/planner/links";
import { planOwner, planRecords, TASK_KIND_LABELS } from "@/lib/planner/model";
import { completion } from "@/lib/planner/verify";
import { filterAnswers, subjectProgress } from "@/lib/progress/aggregate";
import { formatMinutes, formatWeekday, localDay } from "@/lib/progress/days";
import { deriveAllMistakes, isActive } from "@/lib/progress/mistakes";
import { useProgress } from "@/lib/progress/use-progress";
import { routes } from "@/lib/routes";
import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { focusTopics, FocusList, ResultList } from "./overview";
import { subjectName } from "./parts";

/*
 * Home's progress and plan sections (Phase 1B.9F), loaded after the rest of Home. They use the same
 * derived evidence, aggregation and plan records as My Progress and the planner, so every number
 * matches those pages. Kept short: today's tasks, exam dates, a few topics, results and mistakes.
 */

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Home shows the plan near the top and the topic, mistake and result summary after "Continue studying". */
export function HomeProgress({ part }: { part: "plan" | "insights" }) {
  const { profile, accessState, sections } = useLearner();
  // Reviewers can preview the loading and failed states with Prototype states → Dashboard sections.
  const [fixture, retryFixture] = useSectionState(sections);
  const mySubjects = useMemo(() => profile?.subjects ?? [], [profile]);
  const data = useProgress(mySubjects);
  const ready = data.status === "ready" && fixture === "ready" ? data : null;
  const owner = ready ? planOwner(ready.owner, ready.sample) : "";
  const plan = useOwnedRecords(planRecords, owner)[0] ?? null;

  const summary = useMemo(() => {
    if (!ready) return null;
    const answers = filterAnswers(ready.evidence.answers, { subjects: mySubjects });
    const progress = mySubjects.map((key) => subjectProgress(answers, ready.catalog, key));
    const mistakes = deriveAllMistakes(answers).mistakes.filter(isActive);
    const sittings = ready.evidence.sittings.filter((s) => mySubjects.includes(s.subjectKey));
    return { answers, focus: focusTopics(progress, 3), mistakes, sittings };
  }, [ready, mySubjects]);

  const head = part === "plan" ? { id: "home-plan", title: "Today’s plan" } : { id: "home-focus", title: "Topics to focus on" };
  if (data.status === "error" || fixture === "error") {
    return (
      <Section id={head.id} title={head.title} state="error" onRetry={data.status === "error" ? data.retry : retryFixture} errorText={<><b>Your plan and progress didn&rsquo;t load.</b> The rest of Home still works.</>}>
        {null}
      </Section>
    );
  }
  if (!ready || !summary) {
    return (
      <Section id={head.id} title={head.title} state="loading" rows={2}>
        {null}
      </Section>
    );
  }

  const today = localDay(ready.now);
  const todays = plan?.generatedAt ? plan.tasks.filter((t) => t.day === today) : [];
  const next = plan?.generatedAt && !todays.length ? plan.tasks.filter((t) => compareDates(t.day, today) > 0).sort((a, b) => compareDates(a.day, b.day))[0] : undefined;
  const goals = plan ? sortGoals(plan.goals.filter((g) => plan.subjects.includes(g.subjectKey) && compareDates(g.examDate, today) >= 0), today).slice(0, 3) : [];
  const from = routes.learnPlanner();

  if (part === "plan") {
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
          >
            Add your subjects&rsquo; exam dates and the time you have each week. The plan suggests tasks from your own progress, and you can change any of them.
          </EmptyNote>
        ) : todays.length ? (
          <ul className="pl-tasks pl-tasks--home">
            {todays.slice(0, 4).map((task) => {
              const done = completion(task, ready.evidence, ready.catalog);
              const link = taskLink(task, ready.catalog, accessState, from, (id) => ready.evidence.sittings.some((s) => s.id === id && s.href !== null));
              return (
                <li key={task.id} className="pl-home-task" data-done={done ? true : undefined}>
                  <div className="pl-task__body">
                    <p className="pl-task__title">{task.title}</p>
                    <p className="pl-task__meta">
                      {subjectName(task.subjectKey)} · {TASK_KIND_LABELS[task.kind]} · {formatMinutes(task.minutes)}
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
            {todays.length > 4 ? (
              <li className="prg-note">
                <Link href={routes.learnPlanner()}>And {plural(todays.length - 4, "more task")} today</Link>
              </li>
            ) : null}
          </ul>
        ) : (
          <p className="prg-note">
            Nothing planned today.
            {next ? ` Next: ${next.title} on ${formatWeekday(next.day)}.` : " Replan in the planner to plan further ahead."}
          </p>
        )}
        {goals.length ? (
          <ul className="pl-home-goals" aria-label="Upcoming exam goals">
            {goals.map((goal) => (
              <li key={goal.id}>
                <b>{subjectName(goal.subjectKey)}</b> exam {daysToGo(goal.examDate, today).label.toLowerCase()} · {formatShortDay(goal.examDate)}
                {goal.session ? ` · ${goal.session}` : ""}
              </li>
            ))}
          </ul>
        ) : null}
      </Section>
    );
  }

  return (
    <>
      <Section
        id="home-focus"
        title="Topics to focus on"
        action={
          <Link className="lsec__link" href={routes.learnProgress({ view: "topics" })}>
            Strengths and weaknesses
          </Link>
        }
      >
        {summary.focus.length ? (
          <FocusList topics={summary.focus} catalog={ready.catalog} access={accessState} />
        ) : (
          <p className="prg-note">Not enough practice yet. Topics show here once you have marked answers to at least 3 questions in them.</p>
        )}
        <p className="pl-home-mistakes">
          {summary.mistakes.length ? (
            <Link href={routes.learnProgress({ view: "mistakes" })}>
              {plural(summary.mistakes.length, "mistake")} to work on in the Mistakes Center
            </Link>
          ) : (
            <span className="prg-note">No mistakes to work on.</span>
          )}
        </p>
      </Section>

      {summary.sittings.length ? (
        <Section
          id="home-results"
          title="Recent results"
          action={
            <Link className="lsec__link" href={routes.learnProgress()}>
              My progress
            </Link>
          }
        >
          <ResultList sittings={summary.sittings} answers={summary.answers} limit={3} />
        </Section>
      ) : null}
    </>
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
