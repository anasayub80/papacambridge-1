"use client";

import { subjectName } from "@/components/progress/parts";
import { compareDates, formatDay } from "@/lib/calendar-date";
import { savePlan, type StudyPlan } from "@/lib/planner/model";
import { formatMinutes, formatShortWeekday } from "@/lib/progress/days";
import { ModalDialog } from "@papacambridge/ui";
import { useMemo } from "react";
import { isDone, regenerate, type PlannerEnv } from "./env";

/*
 * "Replan remaining tasks" (Phase 1B.9F): a preview first, and nothing changes until the student
 * accepts. Finished tasks and the student's own are kept where they are; suggested tasks not done
 * yet (earlier days included) are replaced by a fresh plan from today, so nothing is duplicated.
 */

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function ReplanDialog({ env, plan, onClose, onDone }: { env: PlannerEnv; plan: StudyPlan; onClose: () => void; onDone: (message: string) => void }) {
  const preview = useMemo(() => {
    const done = isDone(env);
    const { generation, keep } = regenerate(env, plan, plan);
    const replaced = plan.tasks.filter((task) => !keep.includes(task));
    const earlier = replaced.filter((task) => compareDates(task.day, env.today) < 0).length;
    const keptDone = keep.filter(done).length;
    const byDay = new Map<string, string[]>();
    for (const task of generation.tasks.slice(0, 40)) byDay.set(task.day, [...(byDay.get(task.day) ?? []), `${task.title} · ${subjectName(task.subjectKey)}`]);
    return { generation, keep, replaced, earlier, keptDone, keptOwn: keep.length - keptDone, days: [...byDay.entries()].slice(0, 7) };
  }, [env, plan]);
  const { generation } = preview;
  const left = generation.unplaced.reduce((sum, u) => sum + u.count, 0);

  const accept = () => {
    savePlan(env.owner, (current) => (current ? { ...current, tasks: [...preview.keep, ...generation.tasks], generatedAt: env.now, span: generation.span, unplaced: generation.unplaced } : current), env.now);
    onDone(`Plan updated: ${plural(generation.tasks.length, "task")} from ${formatDay(env.today)}.`);
  };

  return (
    <ModalDialog open onOpenChange={(open) => !open && onClose()} title="Replan remaining tasks" description="A preview of the new plan. Nothing changes until you choose Use the new plan.">
      <div className="pl-dialog">
        <ul className="pl-replan-facts">
          <li>
            Keeps {plural(preview.keptDone, "finished task")} and {plural(preview.keptOwn, "task")} you added or changed, on their days.
          </li>
          <li>
            Replaces {plural(preview.replaced.length, "suggested task")} not done yet{preview.earlier ? `, ${preview.earlier} of them from earlier days` : ""}, with {plural(generation.tasks.length, "task")}
            {generation.span ? ` from ${formatDay(generation.span.from)} to ${formatDay(generation.span.to)}` : ""} ({formatMinutes(generation.planned)}).
          </li>
          <li>Uses your latest progress, mistakes and free time. Plans change; nothing is lost by replanning.</li>
        </ul>
        {left ? (
          <p className="pl-shortfall" role="note">
            {plural(left, "suggested task")} still {left === 1 ? "doesn’t" : "don’t"} fit your free time. Add time on some days to fit more.
          </p>
        ) : null}
        {preview.days.length ? (
          <div className="pl-replan-days">
            <p className="pl-label">The first days of the new plan</p>
            <ul>
              {preview.days.map(([day, titles]) => (
                <li key={day}>
                  <b>{formatShortWeekday(day)}</b>
                  <span>{titles.join("; ")}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="prg-note">No new tasks: everything that fits the rules is already planned or done.</p>
        )}
        <div className="pl-form__acts">
          <button type="button" className="btn btn--primary btn--md" onClick={accept}>
            Use the new plan
          </button>
          <button type="button" className="btn btn--neutral btn--md" onClick={onClose}>
            Keep my current plan
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
