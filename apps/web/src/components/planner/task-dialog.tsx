"use client";

import { SelectField, TextField } from "@/components/forms/fields";
import { subjectName } from "@/components/progress/parts";
import { addDays, compareDates, parseIsoDate, type IsoDate } from "@/lib/calendar-date";
import { kindsForTopic, resourceFor } from "@/lib/planner/links";
import { newId, TASK_KIND_LABELS, TASK_MINUTES, TITLE_MAX, type PlanTask, type TaskKind } from "@/lib/planner/model";
import { syllabusOf } from "@/lib/progress/catalog";
import { ModalDialog } from "@papacambridge/ui";
import { useId, useState } from "react";
import type { PlannerEnv } from "./env";

/*
 * Adding or editing a task (Phase 1B.9E). Moving a task is changing its day here, so the keyboard
 * and touch alternative to dragging is the same form everyone uses. A suggested task that the
 * student edits becomes their own, so replanning leaves it where they put it.
 */

function defaultTitle(kind: TaskKind, topic: string | null): string {
  if (kind === "own") return "";
  const label = TASK_KIND_LABELS[kind];
  return topic ? `${label}: ${topic}` : label;
}

export function TaskDialog({
  env,
  subjects,
  task,
  day,
  onSave,
  onClose,
}: {
  env: PlannerEnv;
  subjects: readonly string[];
  /** The task being edited, or null to add one. */
  task: PlanTask | null;
  /** The day a new task starts on. */
  day: IsoDate;
  onSave: (task: PlanTask) => void;
  onClose: () => void;
}) {
  const id = useId();
  const [subjectKey, setSubject] = useState(task?.subjectKey ?? subjects[0] ?? "");
  const [topicId, setTopic] = useState<string>(task?.topicId ?? "");
  const [kind, setKind] = useState<TaskKind>(task?.kind ?? "own");
  const [title, setTitle] = useState(task?.title ?? "");
  const [titleEdited, setTitleEdited] = useState(Boolean(task));
  const [date, setDate] = useState<string>(task?.day ?? day);
  const [minutes, setMinutes] = useState(task?.minutes ?? 30);
  const [errors, setErrors] = useState<{ title?: string; date?: string }>({});

  const syllabus = syllabusOf(env.catalog, subjectKey);
  const topics = syllabus?.topics ?? [];
  const topicName = topics.find((t) => t.id === topicId)?.name ?? null;
  // A task from the plan (or a marking or mock task) keeps its kind: it points at a specific thing.
  const fixedKind = task !== null && (task.origin === "plan" || task.kind === "results" || task.kind === "mock");
  const kinds = fixedKind ? [task.kind] : kindsForTopic(env.catalog, subjectKey, topicId || null, env.access);
  const minuteOptions = [...new Set<number>([...TASK_MINUTES, minutes])].sort((a, b) => a - b);

  const retitle = (nextKind: TaskKind, nextTopic: string | null) => {
    if (!titleEdited) setTitle(defaultTitle(nextKind, nextTopic));
  };

  const save = () => {
    const found: { title?: string; date?: string } = {};
    const parsed = parseIsoDate(date);
    if (!title.trim()) found.title = "Give the task a name.";
    if (!parsed) found.date = "Enter a real date.";
    else if (!task && compareDates(parsed, env.today) < 0) found.date = "Choose today or a later day.";
    setErrors(found);
    if (found.title || found.date || !parsed) return;
    const changed = !task || task.day !== parsed || task.title !== title.trim() || task.minutes !== minutes || task.kind !== kind || task.topicId !== (topicId || null) || task.subjectKey !== subjectKey;
    onSave({
      id: task?.id ?? newId("m", Date.now()),
      day: parsed,
      subjectKey,
      topicId: topicId || null,
      kind,
      resourceId: fixedKind ? task.resourceId : resourceFor(env.catalog, subjectKey, topicId || null, kind),
      title: title.trim().slice(0, TITLE_MAX),
      minutes,
      origin: task && !changed ? task.origin : "manual",
      reason: task?.reason ?? null,
      addedAt: task?.addedAt ?? Date.now(),
      doneAt: task?.doneAt ?? null,
    });
  };

  return (
    <ModalDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={task ? "Edit task" : "Add a task"}
      description={task ? "Change the day to move it. Tasks you change stay where you put them when you replan." : "It goes on the day you choose and stays there when you replan."}
    >
      <form
        className="pl-dialog"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <div className="pl-form__grid">
          <SelectField
            id={`${id}-subject`}
            label="Subject"
            value={subjectKey}
            disabled={fixedKind}
            onValueChange={(value) => {
              setSubject(value);
              setTopic("");
              if (!fixedKind) {
                setKind("own");
                retitle("own", null);
              }
            }}
            options={subjects.map((key) => ({ value: key, label: subjectName(key) }))}
          />
          <SelectField
            id={`${id}-topic`}
            label="Topic"
            optional
            value={topicId}
            disabled={fixedKind}
            onValueChange={(value) => {
              setTopic(value);
              const name = topics.find((t) => t.id === value)?.name ?? null;
              const nextKinds = kindsForTopic(env.catalog, subjectKey, value || null, env.access);
              const nextKind = nextKinds.includes(kind) ? kind : "own";
              setKind(nextKind);
              retitle(nextKind, name);
            }}
            options={[{ value: "", label: "No topic" }, ...topics.map((t) => ({ value: t.id, label: t.name }))]}
          />
          <SelectField
            id={`${id}-kind`}
            label="Type"
            hint={fixedKind ? "Suggested tasks keep their type: they open a specific resource." : "Only what this topic has in the prototype."}
            value={kind}
            disabled={fixedKind}
            onValueChange={(value) => {
              setKind(value);
              retitle(value, topicName);
            }}
            options={kinds.map((k) => ({ value: k, label: TASK_KIND_LABELS[k] }))}
          />
          <TextField
            id={`${id}-title`}
            label="Task"
            value={title}
            maxLength={TITLE_MAX}
            placeholder="e.g. Rewrite my electricity summary"
            onChange={(event) => {
              setTitle(event.target.value);
              setTitleEdited(true);
            }}
            error={errors.title}
          />
          <TextField id={`${id}-day`} type="date" label="Day" value={date} min={task ? undefined : env.today} max={addDays(env.today, 365)} onChange={(event) => setDate(event.target.value)} error={errors.date} />
          <SelectField
            id={`${id}-minutes`}
            label="Time"
            value={String(minutes)}
            onValueChange={(value) => setMinutes(Number(value))}
            options={minuteOptions.map((m) => ({ value: String(m), label: `${m} minutes` }))}
          />
        </div>
        <div className="pl-form__acts">
          <button type="submit" className="btn btn--primary btn--md">
            {task ? "Save task" : "Add task"}
          </button>
          <button type="button" className="btn btn--neutral btn--md" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
