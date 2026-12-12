"use client";

import { SelectField, TextField } from "@/components/forms/fields";
import { EmptyNote, PageHead } from "@/components/learner/parts";
import { SampleBanner, subjectName } from "@/components/progress/parts";
import { addDays, compareDates, daysBetween, formatDay, formatShortDay, parseIsoDate, type IsoDate } from "@/lib/calendar-date";
import { daysToGo, goalText, hasErrors, sessionOptions, validateGoal, type GoalDraft, type GoalErrors } from "@/lib/planner/goals";
import { DEFAULT_AVAILABILITY, emptyPlan, MAX_GOALS, MAX_UNAVAILABLE, newId, NOTE_MAX, REASON_LABELS, savePlan, SESSION_LENGTHS, type ExamGoal, type PlanSettings, type StudyPlan } from "@/lib/planner/model";
import { HAS_MCQ, HAS_TESTS, HAS_TOPICAL_PAPERS, hasFlag, syllabusOf, type ProgressCatalog } from "@/lib/progress/catalog";
import { formatMinutes, formatShortWeekday, WEEKDAYS } from "@/lib/progress/days";
import { routes } from "@/lib/routes";
import { runningPass } from "@/data/learner-access";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState, type ReactNode } from "react";
import { regenerate, STEP_LABELS, STEPS, type PlannerEnv, type PlanStep } from "./env";

/*
 * Setting up the study plan (Phase 1B.9E): four short steps, each skippable, then a review that
 * shows what the plan would contain before anything is saved as tasks. The step is in the URL
 * (`?step=`); the choices live in this page until "Create my plan", except a new plan's settings,
 * which are saved at each step so a refresh doesn't lose them.
 */

const DAY_OPTIONS = [0, 15, 30, 45, 60, 75, 90, 105, 120, 150, 180, 210, 240, 300, 360, 420, 480] as const;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function initialSettings(env: PlannerEnv, plan: StudyPlan | null): PlanSettings {
  if (plan) return { subjects: plan.subjects, goals: plan.goals, availability: plan.availability };
  return { subjects: [...env.mySubjects], goals: [], availability: DEFAULT_AVAILABILITY };
}

export function PlannerSetup({ env, plan, step }: { env: PlannerEnv; plan: StudyPlan | null; step: PlanStep }) {
  const router = useRouter();
  const [settings, setSettings] = useState<PlanSettings>(() => initialSettings(env, plan));
  const editing = Boolean(plan?.generatedAt);
  const index = STEPS.indexOf(step);
  const href = (to: PlanStep) => routes.learnPlanner({ step: to });

  const go = (to: PlanStep, next: PlanSettings = settings) => {
    // A plan that is still being set up keeps its choices in the tab between steps.
    if (!editing) savePlan(env.owner, (current) => ({ ...(current ?? emptyPlan(env.owner, next, env.now)), ...next }), env.now);
    router.push(href(to));
  };

  const create = (next: PlanSettings) => {
    const { generation, keep } = regenerate(env, next, plan);
    savePlan(
      env.owner,
      (current) => ({
        ...(current ?? emptyPlan(env.owner, next, env.now)),
        ...next,
        tasks: [...keep, ...generation.tasks],
        generatedAt: env.now,
        span: generation.span,
        unplaced: generation.unplaced,
      }),
      env.now,
    );
    router.push(routes.learnPlanner());
  };

  return (
    <div className="lpage prg pl">
      <PageHead
        title={editing ? "Edit your study plan" : "Set up your study plan"}
        lede={
          editing
            ? "Change your subjects, exam dates or free time. Nothing changes until you review and update the plan; tasks you finished or added yourself are kept."
            : "Four short steps: your subjects, any exam dates, the time you have each week, then a review. Skip anything you’re not sure about and change it later."
        }
      />
      <SampleBanner scenario={env.sample} />
      <nav aria-label="Setup steps" className="pl-steps">
        <ol>
          {STEPS.map((s, i) => (
            <li key={s} aria-current={s === step ? "step" : undefined} data-done={i < index || undefined}>
              {i < index || editing ? (
                <Link href={href(s)}>
                  <span className="pl-steps__n">{i + 1}</span>
                  {STEP_LABELS[s]}
                </Link>
              ) : (
                <span>
                  <span className="pl-steps__n">{i + 1}</span>
                  {STEP_LABELS[s]}
                </span>
              )}
            </li>
          ))}
        </ol>
      </nav>

      {step === "subjects" ? (
        <SubjectsStep
          env={env}
          value={settings.subjects}
          onChange={(subjects) => setSettings((s) => ({ ...s, subjects }))}
          onNext={() => go("goals")}
          onSkip={editing ? null : () => create({ ...settings, subjects: settings.subjects.length ? settings.subjects : [...env.mySubjects] })}
        />
      ) : step === "goals" ? (
        <GoalsStep env={env} settings={settings} onChange={(goals) => setSettings((s) => ({ ...s, goals }))} onBack={() => router.push(href("subjects"))} onNext={() => go("time")} />
      ) : step === "time" ? (
        <TimeStep env={env} settings={settings} onChange={(availability) => setSettings((s) => ({ ...s, availability }))} onBack={() => router.push(href("goals"))} onNext={() => go("review")} />
      ) : (
        <ReviewStep env={env} plan={plan} settings={settings} editing={editing} onCreate={() => create(settings)} />
      )}
    </div>
  );
}

function StepFrame({ title, lede, children, actions }: { title: string; lede?: ReactNode; children: ReactNode; actions: ReactNode }) {
  const id = useId();
  return (
    <section className="lsec pl-step" aria-labelledby={id}>
      <div className="lsec__head">
        <h2 className="lsec__title" id={id}>
          {title}
        </h2>
      </div>
      {lede ? <p className="prg-note pl-step__lede">{lede}</p> : null}
      {children}
      <div className="pl-step__acts">{actions}</div>
    </section>
  );
}

/* ---------- Step 1: subjects ---------- */

function SubjectsStep({ env, value, onChange, onNext, onSkip }: { env: PlannerEnv; value: readonly string[]; onChange: (subjects: string[]) => void; onNext: () => void; onSkip: (() => void) | null }) {
  const [error, setError] = useState<string | null>(null);
  const extra = value.filter((key) => !env.mySubjects.includes(key));
  const all = [...env.mySubjects, ...extra];
  if (!all.length) {
    return (
      <EmptyNote
        title="Choose your subjects first"
        action={
          <Link className="btn btn--primary btn--md" href={routes.learnSubjects()}>
            Choose subjects
          </Link>
        }
      >
        A plan is built from the subjects in My Subjects. Add them there, then come back.
      </EmptyNote>
    );
  }
  return (
    <StepFrame
      title="Which subjects should the plan include?"
      lede="From My Subjects. Your board and qualification are already set."
      actions={
        <>
          <button
            type="button"
            className="btn btn--primary btn--md"
            onClick={() => {
              if (!value.length) setError("Choose at least one subject.");
              else onNext();
            }}
          >
            Continue
          </button>
          {onSkip ? (
            <button type="button" className="btn btn--neutral btn--md" onClick={onSkip}>
              Skip setup and use the usual week
            </button>
          ) : null}
        </>
      }
    >
      <fieldset className="pl-checks" aria-describedby={error ? "pl-subjects-error" : undefined}>
        <legend className="sr-only">Subjects</legend>
        {all.map((key) => (
          <label key={key} className="pl-opt">
            <input
              type="checkbox"
              checked={value.includes(key)}
              onChange={(event) => {
                setError(null);
                onChange(all.filter((k) => (k === key ? event.target.checked : value.includes(k))));
              }}
            />
            <span className="pl-opt__name">{subjectName(key)}</span>
            {!env.mySubjects.includes(key) ? <span className="pl-opt__aside">No longer in My Subjects</span> : null}
          </label>
        ))}
      </fieldset>
      {error ? (
        <p className="pl-error" id="pl-subjects-error" role="alert">
          {error}
        </p>
      ) : null}
      {onSkip ? <p className="prg-note">Skipping plans every subject on weekdays, an hour a day, with no exam dates. You can change all of it later.</p> : null}
    </StepFrame>
  );
}

/* ---------- Step 2: exam goals ---------- */

function GoalsStep({ env, settings, onChange, onBack, onNext }: { env: PlannerEnv; settings: PlanSettings; onChange: (goals: ExamGoal[]) => void; onBack: () => void; onNext: () => void }) {
  const [editing, setEditing] = useState<{ subjectKey: string; goal: ExamGoal | null } | null>(null);
  const goals = settings.goals.filter((goal) => settings.subjects.includes(goal.subjectKey));
  return (
    <StepFrame
      title="Exam goals"
      lede={
        <>
          Optional. Add the date of each exam you&rsquo;re preparing for and the plan works towards it. Use the date from your exam board&rsquo;s timetable: PapaCambridge doesn&rsquo;t
          publish exam dates. An exam date is not when your Student Plan ends.
        </>
      }
      actions={
        <>
          <button type="button" className="btn btn--primary btn--md" onClick={onNext} disabled={editing !== null}>
            Continue
          </button>
          <button type="button" className="btn btn--neutral btn--md" onClick={onBack}>
            Back
          </button>
          {!goals.length ? <span className="prg-note">No exam dates? Continue: the plan covers the next 4 weeks.</span> : null}
        </>
      }
    >
      <ul className="pl-goal-list">
        {settings.subjects.map((key) => {
          const own = goals.filter((goal) => goal.subjectKey === key);
          return (
            <li key={key} className="pl-goal-subject">
              <p className="pl-goal-subject__name">{subjectName(key)}</p>
              {own.length ? (
                <ul className="pl-goal-rows">
                  {own.map((goal) => (
                    <li key={goal.id}>
                      <span>
                        {goalText(goal)} <span className="prg-note">· {daysToGo(goal.examDate, env.today).label} · date you entered</span>
                        {goal.note ? <span className="pl-goal-note">{goal.note}</span> : null}
                      </span>
                      <span className="pl-row-acts">
                        <button type="button" className="pl-link" onClick={() => setEditing({ subjectKey: key, goal })}>
                          Edit<span className="sr-only"> {subjectName(key)} goal</span>
                        </button>
                        <button type="button" className="pl-link" onClick={() => onChange(settings.goals.filter((g) => g.id !== goal.id))}>
                          Remove<span className="sr-only"> {subjectName(key)} goal</span>
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
              {editing?.subjectKey === key ? (
                <GoalForm
                  env={env}
                  subjectKey={key}
                  goal={editing.goal}
                  onCancel={() => setEditing(null)}
                  onSave={(goal) => {
                    onChange(editing.goal ? settings.goals.map((g) => (g.id === goal.id ? goal : g)) : [...settings.goals, goal]);
                    setEditing(null);
                  }}
                />
              ) : settings.goals.length < MAX_GOALS ? (
                <button type="button" className="btn btn--neutral btn--sm" onClick={() => setEditing({ subjectKey: key, goal: null })} disabled={editing !== null}>
                  Add an exam date<span className="sr-only"> for {subjectName(key)}</span>
                </button>
              ) : null}
            </li>
          );
        })}
      </ul>
    </StepFrame>
  );
}

function GoalForm({ env, subjectKey, goal, onSave, onCancel }: { env: PlannerEnv; subjectKey: string; goal: ExamGoal | null; onSave: (goal: ExamGoal) => void; onCancel: () => void }) {
  const id = useId();
  const [draft, setDraft] = useState<GoalDraft>(() => ({
    subjectKey,
    session: goal?.session ?? "",
    examDate: goal?.examDate ?? "",
    startDate: goal?.startDate ?? env.today,
    note: goal?.note ?? "",
  }));
  const [errors, setErrors] = useState<GoalErrors>({});
  const sessions = sessionOptions(env.catalog.subjects[subjectKey]?.x ?? [], env.today);
  const options = [{ value: "", label: "Not set" }, ...[...new Set([...(draft.session && !sessions.includes(draft.session) ? [draft.session] : []), ...sessions])].map((s) => ({ value: s, label: s }))];
  const set = (patch: Partial<GoalDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const save = () => {
    const found = validateGoal(draft, env.today);
    setErrors(found);
    if (hasErrors(found)) return;
    onSave({ id: goal?.id ?? newId("g", env.now), subjectKey, session: draft.session, examDate: draft.examDate as IsoDate, startDate: draft.startDate as IsoDate, note: draft.note.trim() });
  };
  return (
    <div className="pl-form" role="group" aria-label={`Exam goal for ${subjectName(subjectKey)}`}>
      <div className="pl-form__grid">
        {options.length > 1 ? (
          <SelectField id={`${id}-session`} label="Exam session" optional value={draft.session} onValueChange={(session) => set({ session })} options={options} error={errors.session} />
        ) : (
          <TextField id={`${id}-session`} label="Exam session" optional value={draft.session} maxLength={60} placeholder="e.g. May/June 2027" onChange={(e) => set({ session: e.target.value })} error={errors.session} />
        )}
        <TextField
          id={`${id}-exam`}
          type="date"
          label="Exam date"
          hint="The date you enter, from your exam board’s timetable"
          value={draft.examDate}
          min={addDays(env.today, 1)}
          max="2099-12-31"
          onChange={(e) => set({ examDate: e.target.value })}
          error={errors.examDate}
        />
        <TextField id={`${id}-start`} type="date" label="Start preparing" value={draft.startDate} max="2099-12-31" onChange={(e) => set({ startDate: e.target.value })} error={errors.startDate} />
        <TextField
          id={`${id}-note`}
          label="Personal goal"
          optional
          value={draft.note}
          maxLength={NOTE_MAX}
          placeholder="e.g. Feel confident with electricity"
          onChange={(e) => set({ note: e.target.value })}
          error={errors.note}
        />
      </div>
      <div className="pl-form__acts">
        <button type="button" className="btn btn--primary btn--sm" onClick={save}>
          {goal ? "Save goal" : "Add goal"}
        </button>
        <button type="button" className="btn btn--neutral btn--sm" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}

/* ---------- Step 3: the week ---------- */

function TimeStep({ env, settings, onChange, onBack, onNext }: { env: PlannerEnv; settings: PlanSettings; onChange: (a: PlanSettings["availability"]) => void; onBack: () => void; onNext: () => void }) {
  const id = useId();
  const { availability } = settings;
  const [off, setOff] = useState("");
  const [offError, setOffError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const total = availability.week.reduce((sum, m) => sum + m, 0);
  const upcoming = availability.unavailable.filter((day) => compareDates(day, env.today) >= 0);
  const addOff = () => {
    const day = parseIsoDate(off);
    if (!day) return setOffError("Enter a real date.");
    if (compareDates(day, env.today) < 0) return setOffError("Choose today or a later day.");
    if (upcoming.length >= MAX_UNAVAILABLE) return setOffError("That’s as many days off as the plan can hold.");
    setOffError(null);
    setOff("");
    onChange({ ...availability, unavailable: [...new Set([...upcoming, day])].sort() as IsoDate[] });
  };
  return (
    <StepFrame
      title="Your week"
      lede="How much time you have on each day. A day at 0 is a rest day: nothing is planned on it. The plan never fills more than this."
      actions={
        <>
          <button
            type="button"
            className="btn btn--primary btn--md"
            onClick={() => {
              if (!total) setError("Give at least one day some study time.");
              else onNext();
            }}
          >
            Continue
          </button>
          <button type="button" className="btn btn--neutral btn--md" onClick={onBack}>
            Back
          </button>
        </>
      }
    >
      <div className="pl-week-grid">
        {WEEKDAYS.map((name, day) => (
          <SelectField
            key={name}
            id={`${id}-d${day}`}
            label={name}
            value={String(availability.week[day] ?? 0)}
            onValueChange={(value) => {
              setError(null);
              onChange({ ...availability, week: availability.week.map((m, i) => (i === day ? Number(value) : m)) });
            }}
            options={DAY_OPTIONS.map((m) => ({ value: String(m), label: m ? formatMinutes(m) : "Rest day" }))}
          />
        ))}
      </div>
      <p className="pl-total" role="status">
        {total ? `${formatMinutes(total)} a week` : "No study time chosen yet"}
      </p>
      {error ? (
        <p className="pl-error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="pl-form__grid">
        <SelectField
          id={`${id}-session`}
          label="Session length"
          hint="Most tasks take one session. Flashcards take up to 15 minutes; a full mock takes its own time."
          value={String(availability.sessionMinutes)}
          onValueChange={(value) => onChange({ ...availability, sessionMinutes: Number(value) })}
          options={SESSION_LENGTHS.map((m) => ({ value: String(m), label: `${m} minutes` }))}
        />
        <div className="pl-off">
          <TextField id={`${id}-off`} type="date" label="Days off" hint="Holidays, events or anything else: nothing is planned on them" optional value={off} min={env.today} max="2099-12-31" onChange={(e) => setOff(e.target.value)} error={offError} />
          <button type="button" className="btn btn--neutral btn--sm" onClick={addOff} disabled={!off}>
            Add day off
          </button>
        </div>
      </div>
      {upcoming.length ? (
        <ul className="pl-chips" aria-label="Days off">
          {upcoming.map((day) => (
            <li key={day}>
              {formatShortWeekday(day)}
              <button type="button" className="pl-link" onClick={() => onChange({ ...availability, unavailable: upcoming.filter((d) => d !== day) })}>
                Remove<span className="sr-only"> {formatDay(day)}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </StepFrame>
  );
}

/* ---------- Step 4: review ---------- */

/** What a subject has in the prototype, in words. */
function contentText(catalog: ProgressCatalog, subjectKey: string, pro: boolean): string {
  const subject = catalog.subjects[subjectKey];
  const topics = Object.values(subject?.topics ?? {});
  const count = (test: (t: (typeof topics)[number]) => boolean) => topics.filter(test).length;
  const parts = [
    count((t) => Boolean(t.note)) ? `notes for ${plural(count((t) => Boolean(t.note)), "topic")}` : null,
    hasFlag(catalog, subjectKey, HAS_MCQ) && count((t) => Boolean(t.mcq)) ? `MCQs for ${plural(count((t) => Boolean(t.mcq)), "topic")}` : null,
    count((t) => Boolean(t.deck)) ? `flashcards for ${plural(count((t) => Boolean(t.deck)), "topic")}` : null,
    pro && count((t) => Boolean(t.written)) ? `topical questions for ${plural(count((t) => Boolean(t.written)), "topic")}` : null,
    pro && count((t) => Boolean(t.video)) ? `videos for ${plural(count((t) => Boolean(t.video)), "topic")}` : null,
    subject?.mocks?.length ? plural(subject.mocks.length, "mock exam") : null,
    hasFlag(catalog, subjectKey, HAS_TESTS) ? "custom tests" : null,
    hasFlag(catalog, subjectKey, HAS_TOPICAL_PAPERS) ? "topical past papers" : null,
  ].filter(Boolean);
  return parts.length ? parts.join(", ") : "Nothing to plan with in the prototype yet";
}

function ReviewStep({ env, plan, settings, editing, onCreate }: { env: PlannerEnv; plan: StudyPlan | null; settings: PlanSettings; editing: boolean; onCreate: () => void }) {
  const { generation, keep } = useMemo(() => regenerate(env, settings, plan), [env, settings, plan]);
  const pro = runningPass(env.access);
  const total = settings.availability.week.reduce((sum, m) => sum + m, 0);
  const left = generation.unplaced.reduce((sum, u) => sum + u.count, 0);
  const editLink = (step: PlanStep, what: string) => (
    <Link className="pl-link" href={routes.learnPlanner({ step })}>
      Change<span className="sr-only"> {what}</span>
    </Link>
  );
  const goals = settings.goals.filter((g) => settings.subjects.includes(g.subjectKey));
  const weeks = generation.span ? Math.ceil((daysBetween(generation.span.from, generation.span.to) + 1) / 7) : 0;

  return (
    <StepFrame
      title="Review your plan"
      lede="This is what the plan will contain. It is built with fixed rules from your own records, not by AI, and you can change any task afterwards."
      actions={
        <>
          <button type="button" className="btn btn--primary btn--md" onClick={onCreate} disabled={!generation.tasks.length && !keep.length}>
            {editing ? "Update my plan" : "Create my plan"}
          </button>
          <Link className="btn btn--neutral btn--md" href={routes.learnPlanner({ step: "time" })}>
            Back
          </Link>
        </>
      }
    >
      <dl className="pl-review">
        <div>
          <dt>Subjects {editLink("subjects", "subjects")}</dt>
          <dd>{settings.subjects.map(subjectName).join(", ")}</dd>
        </div>
        <div>
          <dt>Exam goals {editLink("goals", "exam goals")}</dt>
          <dd>
            {goals.length ? (
              <ul>
                {goals.map((goal) => (
                  <li key={goal.id}>
                    {subjectName(goal.subjectKey)}: {goalText(goal)} · {daysToGo(goal.examDate, env.today).label}
                    {compareDates(goal.startDate, env.today) > 0 ? ` · preparing from ${formatShortDay(goal.startDate)}` : ""}
                  </li>
                ))}
              </ul>
            ) : (
              "None: the plan covers the next 4 weeks"
            )}
          </dd>
        </div>
        <div>
          <dt>Your week {editLink("time", "your week")}</dt>
          <dd>
            {formatMinutes(total)} a week in {settings.availability.sessionMinutes}-minute sessions ·{" "}
            {settings.availability.week
              .map((m, i) => (m ? null : WEEKDAYS[i]))
              .filter(Boolean)
              .join(", ") || "no rest days"}
            {settings.availability.week.some((m) => !m) ? " off" : ""}
            {settings.availability.unavailable.filter((d) => compareDates(d, env.today) >= 0).length
              ? ` · ${plural(settings.availability.unavailable.filter((d) => compareDates(d, env.today) >= 0).length, "day")} off`
              : ""}
          </dd>
        </div>
        <div>
          <dt>Planned period</dt>
          <dd>
            {generation.span ? `${formatDay(generation.span.from)} to ${formatDay(generation.span.to)} (${plural(weeks, "week")}). Replan any time to plan further ahead.` : "Nothing can be planned with these choices."}
          </dd>
        </div>
      </dl>

      <div className="pl-priorities">
        <p className="pl-label">Priorities and content</p>
        <ul>
          {generation.subjects.map((info) => {
            const first = generation.tasks.filter((t) => t.subjectKey === info.subjectKey).slice(0, 3);
            return (
              <li key={info.subjectKey}>
                <p className="pl-goal-subject__name">{subjectName(info.subjectKey)}</p>
                {info.note ? <p className="prg-note">{info.note}</p> : null}
                {first.length ? (
                  <ol className="pl-first">
                    {first.map((task) => (
                      <li key={task.id}>
                        {task.title}
                        {task.reason ? <span className="prg-note"> · {REASON_LABELS[task.reason]}</span> : null}
                      </li>
                    ))}
                  </ol>
                ) : info.from ? (
                  <p className="prg-note">No new tasks: there is nothing for this subject that fits the rules, or it is already planned.</p>
                ) : null}
                <p className="prg-note">
                  {info.placed} of {plural(info.suggested, "suggested task")} fit your time
                  {syllabusOf(env.catalog, info.subjectKey) ? ` · In the prototype: ${contentText(env.catalog, info.subjectKey, pro)}` : ""}
                </p>
              </li>
            );
          })}
        </ul>
      </div>

      {left ? (
        <p className="pl-shortfall" role="note">
          <b>Not everything fits.</b> Your free time in this period holds {plural(generation.tasks.length, "task")} ({formatMinutes(generation.planned)}); {plural(left, "more suggested task")}{" "}
          {left === 1 ? "doesn’t" : "don’t"} fit. Add time on some days, or replan later: they are suggested again then. Nothing is squeezed in.
        </p>
      ) : null}
      {keep.length ? <p className="prg-note">Keeps {plural(keep.length, "task")} you finished or added yourself.</p> : null}
    </StepFrame>
  );
}
