"use client";

import { STUDENT_PLAN } from "@/data/pricing";
import { planNeedLabel } from "@/data/learner-access";
import { PageHead } from "@/components/learner/parts";
import { SampleBanner, subjectName } from "@/components/progress/parts";
import { addDays, compareDates, formatDay, type IsoDate } from "@/lib/calendar-date";
import { daysToGo, goalText, sortGoals } from "@/lib/planner/goals";
import { taskLink } from "@/lib/planner/links";
import { byDay, isRestDay, REASON_LABELS, savePlan, TASK_KIND_LABELS, type PlanTask, type StudyPlan } from "@/lib/planner/model";
import { completions, VERIFY_RULES, type Completion } from "@/lib/planner/verify";
import { topicOf } from "@/lib/progress/catalog";
import { formatMinutes, formatShortWeekday, formatWeekday, minutesInWords, weekDays, weekdayOf, weekStart, WEEKDAYS_SHORT } from "@/lib/progress/days";
import { routes } from "@/lib/routes";
import { ModalDialog } from "@papacambridge/ui";
import { Menu, MenuItem, MenuLinkItem, MenuSeparator } from "@papacambridge/ui/menu";
import { ChevronDown, ChevronLeft, ChevronRight, Circle, CircleCheck, Lock } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { HORIZON_DAYS } from "@/lib/planner/generate";
import type { PlannerEnv } from "./env";
import { ReplanDialog } from "./replan-dialog";
import { TaskDialog } from "./task-dialog";

/*
 * The planner workspace (Phase 1B.9E/F): exam goals, anything left from earlier days, and one week
 * at a time with a selected day's tasks. The week and day are in the URL (`?week=&day=`), so Back
 * from a task returns to the same place. Completion comes from the records where they show it;
 * otherwise the student ticks it. Missed tasks are a scheduling matter, never a failure.
 */

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
/** The time of a change (called from event handlers only). */
const stamp = () => Date.now();
type Dialog = { readonly type: "add"; readonly day: IsoDate } | { readonly type: "edit"; readonly task: PlanTask } | { readonly type: "replan" } | { readonly type: "delete" } | null;

export function PlannerWorkspace({ env, plan, week, day }: { env: PlannerEnv; plan: StudyPlan; week: IsoDate | null; day: IsoDate | null }) {
  const router = useRouter();
  const monday = weekStart(day ?? week ?? env.today);
  const days = weekDays(monday);
  const selected = day && days.includes(day) ? day : days.includes(env.today) ? env.today : monday;
  const from = routes.learnPlanner({ week: monday, day: selected });
  const [dialog, setDialog] = useState<Dialog>(null);
  const [status, setStatus] = useState<{ text: string; undo?: PlanTask } | null>(null);

  const done = useMemo(() => completions(plan.tasks, env.evidence, env.catalog), [plan.tasks, env.evidence, env.catalog]);
  const tasksByDay = useMemo(() => byDay(plan.tasks), [plan.tasks]);
  const subjects = useMemo(() => [...new Set([...plan.subjects, ...env.mySubjects])], [plan.subjects, env.mySubjects]);
  const freeOn = (d: string) => (isRestDay(plan.availability, weekdayOf(d), d) ? 0 : (plan.availability.week[weekdayOf(d)] ?? 0));
  const isDoneTask = (task: PlanTask) => Boolean(done.get(task.id));

  const change = (map: (tasks: readonly PlanTask[]) => PlanTask[]) => savePlan(env.owner, (current) => (current ? { ...current, tasks: map(current.tasks) } : current), stamp());
  const upsert = (task: PlanTask) => change((tasks) => (tasks.some((t) => t.id === task.id) ? tasks.map((t) => (t.id === task.id ? task : t)) : [...tasks, task]));
  const remove = (task: PlanTask) => {
    change((tasks) => tasks.filter((t) => t.id !== task.id));
    setStatus({ text: `Removed “${task.title}”.`, undo: task });
  };
  const toggle = (task: PlanTask) => {
    const next = task.doneAt === null ? stamp() : null;
    upsert({ ...task, doneAt: next });
    setStatus({ text: next ? `Marked “${task.title}” done.` : `“${task.title}” is to do again.` });
  };
  const moveTo = (task: PlanTask, to: IsoDate) => {
    upsert({ ...task, day: to, origin: "manual" });
    setStatus({ text: `Moved “${task.title}” to ${formatWeekday(to)}.` });
  };

  const weekTasks = days.flatMap((d) => tasksByDay.get(d) ?? []);
  const weekDone = weekTasks.filter(isDoneTask);
  const weekFree = days.reduce((sum, d) => sum + freeOn(d), 0);
  const earlier = plan.tasks.filter((task) => compareDates(task.day, env.today) < 0 && !isDoneTask(task)).sort((a, b) => compareDates(a.day, b.day));
  const left = plan.unplaced.reduce((sum, u) => sum + u.count, 0);
  const dayTasks = tasksByDay.get(selected) ?? [];
  const dayPlanned = dayTasks.reduce((sum, t) => sum + t.minutes, 0);
  const dayFree = freeOn(selected);
  const offDay = plan.availability.unavailable.includes(selected);
  const beyond = plan.span && compareDates(monday, plan.span.to) > 0;

  return (
    <div className="lpage prg pl">
      <PageHead
        title="Study planner"
        lede="Your plan from your subjects, exam dates and free time. It is built with fixed rules from your own records, not by AI. Change anything."
        actions={
          <>
            <button type="button" className="btn btn--primary btn--md" onClick={() => setDialog({ type: "add", day: compareDates(selected, env.today) < 0 ? env.today : selected })}>
              Add a task
            </button>
            {/* Setup and replanning are secondary (1B.11G): one menu instead of a button and three links. */}
            <Menu
              trigger={
                <button type="button" className="btn btn--neutral btn--md">
                  Plan options
                  <ChevronDown width={16} height={16} strokeWidth={2} aria-hidden="true" />
                </button>
              }
            >
              <MenuItem onClick={() => setDialog({ type: "replan" })}>Replan remaining tasks</MenuItem>
              <MenuSeparator />
              <MenuLinkItem href={routes.learnPlanner({ step: "subjects" })}>Subjects in the plan</MenuLinkItem>
              <MenuLinkItem href={routes.learnPlanner({ step: "goals" })}>Exam goals</MenuLinkItem>
              <MenuLinkItem href={routes.learnPlanner({ step: "time" })}>Free time</MenuLinkItem>
            </Menu>
          </>
        }
      />
      <SampleBanner scenario={env.sample} />
      {process.env.NODE_ENV !== "production" && env.sample ? (
        <p className="prg-note">While sample progress is on, this plan is kept apart from your own and uses the sample records.</p>
      ) : null}

      <p className="pl-status" role="status" aria-live="polite">
        {status ? (
          <>
            {status.text}{" "}
            {status.undo ? (
              <button
                type="button"
                className="pl-link"
                onClick={() => {
                  upsert(status.undo!);
                  setStatus({ text: `Put “${status.undo!.title}” back.` });
                }}
              >
                Undo
              </button>
            ) : null}
          </>
        ) : null}
      </p>

      <section className="lsec" aria-labelledby="pl-week">
        <div className="lsec__head pl-week-head">
          <h2 className="lsec__title" id="pl-week">
            Week of {formatDay(monday)}
          </h2>
          <nav className="pl-week-nav" aria-label="Weeks">
            <Link className="btn btn--neutral btn--sm" href={routes.learnPlanner({ week: addDays(monday, -7) })} scroll={false}>
              <ChevronLeft width={16} height={16} strokeWidth={2} aria-hidden="true" />
              Previous<span className="sr-only"> week</span>
            </Link>
            <Link className="btn btn--neutral btn--sm" href={routes.learnPlanner()} scroll={false} aria-current={days.includes(env.today) ? "page" : undefined}>
              This week
            </Link>
            <Link className="btn btn--neutral btn--sm" href={routes.learnPlanner({ week: addDays(monday, 7) })} scroll={false}>
              Next<span className="sr-only"> week</span>
              <ChevronRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
            </Link>
          </nav>
        </div>
        <dl className="pl-week-facts">
          <div className="prg-fact">
            <dt>Planned</dt>
            <dd>
              <span className="prg-fact__v">{formatMinutes(weekTasks.reduce((sum, t) => sum + t.minutes, 0))}</span>
              <span className="prg-fact__sub">{plural(weekTasks.length, "task")}</span>
            </dd>
          </div>
          <div className="prg-fact">
            <dt>Done</dt>
            <dd>
              <span className="prg-fact__v">{weekDone.length}</span>
              <span className="prg-fact__sub">{plural(weekDone.length, "task")}</span>
            </dd>
          </div>
          <div className="prg-fact">
            <dt>Still to do</dt>
            <dd>
              <span className="prg-fact__v">{weekTasks.length - weekDone.length}</span>
              <span className="prg-fact__sub">{plural(weekTasks.length - weekDone.length, "task")}</span>
            </dd>
          </div>
          <div className="prg-fact">
            <dt>Free time</dt>
            <dd>
              <span className="prg-fact__v">{formatMinutes(weekFree)}</span>
              <span className="prg-fact__sub">from your week</span>
            </dd>
          </div>
        </dl>
        {beyond ? <p className="prg-note">This week is after the planned period (up to {formatDay(plan.span!.to)}). Replan to plan further ahead, up to {HORIZON_DAYS / 7} weeks from today.</p> : null}

        <ol className="pl-days" aria-label="Days of the week">
          {days.map((d) => {
            const list = tasksByDay.get(d) ?? [];
            const finished = list.filter(isDoneTask).length;
            const rest = isRestDay(plan.availability, weekdayOf(d), d);
            const label = `${formatWeekday(d)}${d === env.today ? ", today" : ""}: ${list.length ? `${finished} of ${plural(list.length, "task")} done, ${minutesInWords(list.reduce((s, t) => s + t.minutes, 0))} planned` : rest ? (plan.availability.unavailable.includes(d) ? "day off" : "rest day") : "nothing planned"}`;
            return (
              <li key={d}>
                <Link
                  href={routes.learnPlanner({ week: monday, day: d })}
                  scroll={false}
                  className="pl-day"
                  aria-current={d === selected ? "date" : undefined}
                  aria-label={label}
                  data-today={d === env.today || undefined}
                  data-past={compareDates(d, env.today) < 0 || undefined}
                >
                  <span className="pl-day__wd">{WEEKDAYS_SHORT[weekdayOf(d)]}</span>
                  <span className="pl-day__n">{Number(d.slice(8))}</span>
                  <span className="pl-day__s">{list.length ? `${finished}/${list.length}` : rest ? "Rest" : "–"}</span>
                </Link>
              </li>
            );
          })}
        </ol>

        <div className="pl-daypanel" aria-labelledby="pl-day-title">
          <div className="pl-daypanel__head">
            <h3 className="pl-daypanel__title" id="pl-day-title">
              {formatWeekday(selected)}
              {selected === env.today ? <span className="tag">Today</span> : null}
            </h3>
            <p className="prg-note">
              {offDay ? "Day off" : dayFree ? `${formatMinutes(dayFree)} free` : "Rest day"}
              {dayTasks.length ? ` · ${formatMinutes(dayPlanned)} planned` : ""}
              {dayTasks.length && dayPlanned > dayFree ? ` · ${formatMinutes(dayPlanned - dayFree)} more than your free time` : ""}
            </p>
          </div>
          {dayTasks.length ? (
            <ul className="pl-tasks">
              {dayTasks.map((task) => (
                <TaskRow key={task.id} env={env} task={task} done={done.get(task.id) ?? null} from={from} onToggle={() => toggle(task)} onEdit={() => setDialog({ type: "edit", task })} onRemove={() => remove(task)} />
              ))}
            </ul>
          ) : (
            <p className="pl-empty">
              {offDay || !dayFree ? "Nothing planned: enjoy the rest." : compareDates(selected, env.today) < 0 ? "Nothing was planned for this day." : "Nothing planned for this day yet."}
              {compareDates(selected, env.today) >= 0 ? (
                <>
                  {" "}
                  <button type="button" className="pl-link" onClick={() => setDialog({ type: "add", day: selected })}>
                    Add a task<span className="sr-only"> on {formatWeekday(selected)}</span>
                  </button>
                </>
              ) : null}
            </p>
          )}
        </div>
      </section>

      {earlier.length ? (
        <section className="lsec" aria-labelledby="pl-earlier">
          <div className="lsec__head">
            <h2 className="lsec__title" id="pl-earlier">
              Not done yet from earlier days
            </h2>
            <span className="lsec__action">
              <button type="button" className="btn btn--neutral btn--sm" onClick={() => setDialog({ type: "replan" })}>
                Replan remaining tasks
              </button>
            </span>
          </div>
          <p className="prg-note">Plans change. Move these to a day that suits you, remove them, or replan: suggested tasks are fitted into your free time again.</p>
          <ul className="pl-tasks">
            {earlier.slice(0, 8).map((task) => (
              <TaskRow
                key={task.id}
                env={env}
                task={task}
                done={null}
                from={from}
                showDay
                onToggle={() => toggle(task)}
                onEdit={() => setDialog({ type: "edit", task })}
                onRemove={() => remove(task)}
                onToday={() => moveTo(task, env.today)}
              />
            ))}
          </ul>
          {earlier.length > 8 ? <p className="prg-note">And {plural(earlier.length - 8, "more task")}: replanning fits suggested ones in again.</p> : null}
        </section>
      ) : null}

      <Goals env={env} plan={plan} done={done} days={days} />

      {left ? (
        <p className="pl-shortfall" role="note">
          <b>{plural(left, "suggested task")} didn&rsquo;t fit</b> your free time when this plan was made
          {plan.unplaced.length > 1 ? ` (${plan.unplaced.map((u) => `${subjectName(u.subjectKey)} ${u.count}`).join(", ")})` : ""}. Add time on some days, then replan to fit more.
        </p>
      ) : null}

      <details className="prg-rules pl-rules">
        <summary>How the plan is made</summary>
        <ul>
          <li>Each subject is planned from today (or its start date) to the day before its exam, up to 8 weeks ahead; without an exam date, 4 weeks.</li>
          <li>Nearer exams get more sessions. Answers waiting for marking and mistakes come first, then topics that need practice, developing topics, topics not studied yet and a light review of stronger ones.</li>
          <li>Learning, practice and review alternate between two topics at a time, using only what each topic has, and plan resources only while a {STUDENT_PLAN} runs.</li>
          <li>A day never gets more than the free time you gave it. Whatever doesn&rsquo;t fit is counted, not squeezed in.</li>
          <li>A task is done when your records show it (the rule is on each task), or when you tick it. Ticking never adds marks.</li>
          <li>Prototype: the plan is kept in this browser tab only and is gone when the tab closes. A {STUDENT_PLAN} ending keeps your study plan; tasks that need one offer what&rsquo;s open instead.</li>
        </ul>
        <button type="button" className="btn btn--neutral btn--sm" onClick={() => setDialog({ type: "delete" })}>
          Delete this plan
        </button>
      </details>

      {dialog?.type === "add" || dialog?.type === "edit" ? (
        <TaskDialog
          env={env}
          subjects={subjects}
          task={dialog.type === "edit" ? dialog.task : null}
          day={dialog.type === "add" ? dialog.day : dialog.task.day}
          onClose={() => setDialog(null)}
          onSave={(task) => {
            upsert(task);
            setDialog(null);
            setStatus({
              text:
                dialog.type === "add"
                  ? `Added “${task.title}” on ${formatWeekday(task.day)}.`
                  : dialog.task.day !== task.day
                    ? `Moved “${task.title}” to ${formatWeekday(task.day)}.`
                    : `Saved “${task.title}”.`,
            });
            if (!days.includes(task.day)) router.push(routes.learnPlanner({ week: weekStart(task.day), day: task.day }), { scroll: false });
          }}
        />
      ) : null}
      {dialog?.type === "replan" ? (
        <ReplanDialog
          env={env}
          plan={plan}
          onClose={() => setDialog(null)}
          onDone={(text) => {
            setDialog(null);
            setStatus({ text });
          }}
        />
      ) : null}
      {dialog?.type === "delete" ? (
        <ModalDialog open onOpenChange={(open) => !open && setDialog(null)} title="Delete this plan?" description="Its tasks, exam dates and free time are removed from this tab. Your learning records stay.">
          <div className="pl-dialog">
            <div className="pl-form__acts">
              <button
                type="button"
                className="btn btn--danger btn--md"
                onClick={() => {
                  savePlan(env.owner, () => null);
                  setDialog(null);
                  router.push(routes.learnPlanner());
                }}
              >
                Delete plan
              </button>
              <button type="button" className="btn btn--neutral btn--md" onClick={() => setDialog(null)}>
                Keep it
              </button>
            </div>
          </div>
        </ModalDialog>
      ) : null}
    </div>
  );
}

/* ---------- Exam goals ---------- */

function Goals({ env, plan, done, days }: { env: PlannerEnv; plan: StudyPlan; done: ReadonlyMap<string, Completion>; days: readonly string[] }) {
  const goals = sortGoals(
    plan.goals.filter((goal) => plan.subjects.includes(goal.subjectKey)),
    env.today,
  );
  if (!goals.length) {
    return (
      <p className="prg-note pl-nogoals">
        No exam dates yet. <Link href={routes.learnPlanner({ step: "goals" })}>Add an exam date</Link> and the plan works towards it.
      </p>
    );
  }
  return (
    <section className="lsec" aria-labelledby="pl-goals">
      <div className="lsec__head">
        <h2 className="lsec__title" id="pl-goals">
          Exam goals
        </h2>
        <span className="lsec__action">
          <Link className="lsec__link" href={routes.learnPlanner({ step: "goals" })}>
            Edit exam goals
          </Link>
        </span>
      </div>
      <ul className="pl-goals">
        {goals.map((goal) => {
          const to = daysToGo(goal.examDate, env.today);
          const tasks = plan.tasks.filter((t) => t.subjectKey === goal.subjectKey && compareDates(t.day, goal.examDate) < 0);
          const finished = tasks.filter((t) => done.get(t.id)).length;
          const thisWeek = tasks.filter((t) => days.includes(t.day)).reduce((sum, t) => sum + t.minutes, 0);
          const next = tasks.filter((t) => compareDates(t.day, env.today) >= 0 && !done.get(t.id)).slice(0, 2);
          return (
            <li key={goal.id} className="pl-goal" data-past={to.past || undefined}>
              <p className="pl-goal__subject">{subjectName(goal.subjectKey)}</p>
              <p className="pl-goal__when">
                <b>{to.label}</b> · {goalText(goal)} <span className="prg-note">(date you entered)</span>
              </p>
              {to.past ? (
                <p className="prg-note">Nothing new is planned for it. Change the date if it moved.</p>
              ) : (
                <p className="prg-note">
                  {thisWeek ? `${formatMinutes(thisWeek)} planned this week` : "Nothing planned this week"} · {finished} of {plural(tasks.length, "task")} done
                  {next.length ? ` · Next: ${next.map((t) => t.title).join("; ")}` : ""}
                </p>
              )}
              {goal.note ? <p className="pl-goal-note">{goal.note}</p> : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ---------- One task ---------- */

function TaskRow({
  env,
  task,
  done,
  from,
  showDay = false,
  onToggle,
  onEdit,
  onRemove,
  onToday,
}: {
  env: PlannerEnv;
  task: PlanTask;
  done: Completion;
  from: string;
  showDay?: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onRemove: () => void;
  onToday?: () => void;
}) {
  // Sample attempts have no page (their href is null), so a marking task for one has no Start.
  const link = taskLink(task, env.catalog, env.access, from, (attemptId) => env.evidence.sittings.some((s) => s.id === attemptId && s.href !== null));
  const topic = topicOf(env.catalog, task.subjectKey, task.topicId);
  const started =
    !done &&
    (env.evidence.activity.some((a) => a.subjectKey === task.subjectKey && a.topicId === task.topicId && a.at >= task.addedAt && ((task.kind === "notes" && a.kind === "note") || (task.kind === "flashcards" && a.kind === "flashcards") || (task.kind === "video" && a.ref === task.resourceId))) ||
      ((task.kind === "mcq" || task.kind === "questions") && env.evidence.answers.some((a) => a.subjectKey === task.subjectKey && a.topicId === task.topicId && a.at >= task.addedAt)));
  const rule = VERIFY_RULES[task.kind];
  return (
    <li className="pl-task" data-done={done ? true : undefined}>
      {done?.by === "records" ? (
        <span className="pl-check" data-on="true">
          <CircleCheck width={22} height={22} strokeWidth={2} aria-hidden="true" />
          <span className="sr-only">Done</span>
        </span>
      ) : (
        <button type="button" className="pl-check" aria-pressed={done ? true : false} data-on={done ? true : undefined} onClick={onToggle}>
          {done ? <CircleCheck width={22} height={22} strokeWidth={2} aria-hidden="true" /> : <Circle width={22} height={22} strokeWidth={2} aria-hidden="true" />}
          <span className="sr-only">{done ? `Done: undo for ${task.title}` : `Mark ${task.title} done`}</span>
        </button>
      )}
      <div className="pl-task__body">
        <p className="pl-task__title">{task.title}</p>
        <p className="pl-task__meta">
          {showDay ? `${formatShortWeekday(task.day)} · ` : ""}
          {subjectName(task.subjectKey)}
          {topic ? ` · ${topic.name}` : ""} · {TASK_KIND_LABELS[task.kind]} · {formatMinutes(task.minutes)}
        </p>
        <p className="pl-task__state">
          {done ? (
            done.by === "records" ? (
              <span>Done · from your records ({done.detail.toLowerCase()})</span>
            ) : (
              <span>Done · ticked by you</span>
            )
          ) : (
            <>
              {task.reason ? <span className="prg-cat">{REASON_LABELS[task.reason]}</span> : task.origin === "manual" ? <span className="prg-cat">Your task</span> : null}
              {rule ? <span className="prg-note">{rule}, or tick it.</span> : null}
            </>
          )}
        </p>
      </div>
      <div className="pl-task__acts">
        {link.status === "open" ? (
          <Link className={`btn btn--sm ${done ? "btn--neutral" : "btn--primary"}`} href={link.href}>
            {done ? "Open" : started ? "Resume" : "Start"}
            <span className="sr-only"> {task.title}</span>
          </Link>
        ) : link.status === "pro" ? (
          <span className="pl-locked">
            <Lock width={14} height={14} strokeWidth={2} aria-hidden="true" /> {planNeedLabel(task.kind === "questions" ? "topic-questions" : "revision-videos")}
            {link.alternative ? (
              <Link className="pl-link" href={link.alternative.href}>
                {link.alternative.label}
              </Link>
            ) : null}
          </span>
        ) : null}
        {onToday && !done ? (
          <button type="button" className="pl-link" onClick={onToday}>
            Move to today<span className="sr-only"> {task.title}</span>
          </button>
        ) : null}
        <button type="button" className="pl-link" onClick={onEdit}>
          Edit<span className="sr-only"> {task.title}</span>
        </button>
        <button type="button" className="pl-link" onClick={onRemove}>
          Remove<span className="sr-only"> {task.title}</span>
        </button>
      </div>
    </li>
  );
}
