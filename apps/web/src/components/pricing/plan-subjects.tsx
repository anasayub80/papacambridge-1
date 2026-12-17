"use client";

import { listText } from "@/components/store/configurator";
import type { ZoneScheme } from "@/data/plan-zones";
import { priceLabel } from "@/data/pricing";
import { Select } from "@papacambridge/ui/select";
import { Check, Search, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { PlanAnswers, StudentPlanId, StudentPlanTier } from "@/data/student-plans";
import type { PlanSubject } from "@/lib/plan-addons";
import type { PlanQuestion } from "@/lib/plan-included";

/*
 * The plans page's subjects step (owner brief "Separate Subject Selection from the Add-ons Page", 17 Dec
 * 2026): step 2 of 1 Student Plan → 2 Subjects → 3 Add-ons → 4 Review & checkout. The student picks every
 * subject from a searchable list of the level's subjects; nothing is chosen for them. Each chosen subject is
 * its own Student Plan, and the student picks Go, Plus, Pro or Ultra for each one in its row (owner brief
 * "Simplify the Subject Selection Page", 17 Dec 2026): a new subject starts on the plan chosen in step 1.
 * Where the level's exams are timed by administrative zone, the student chooses the zone once for the
 * purchase, and a subject asks only what the zone can't decide (owner brief "Simplify Student Plan
 * Checkout", 17 Dec 2026: Core or Extended, a paper sat in two variants): what each plan includes is then
 * set up without them, and listed in the next step. No add-on is shown here. Removing a subject with
 * answers or add-ons asks first, as it takes them with it; every other subject stays as it is.
 */

/** A subject in the purchase: its plan, its essential questions, and what removing it would take with it. */
export interface ChosenSubject {
  readonly id: string;
  readonly label: string;
  /** The subject's own Student Plan. */
  readonly plan: StudentPlanTier;
  /** How many of its questions the student answered. */
  readonly answered: number;
  /** Its paid add-ons. */
  readonly addons: number;
  /** What the zone can't decide for it, asked here (lib/plan-included.ts). */
  readonly questions: readonly PlanQuestion[];
  readonly answers: PlanAnswers;
  /** Question ids still to answer. */
  readonly missing: readonly string[];
  /** Why it asks for papers or a variant ("Zone 1 doesn't list …"). */
  readonly notes: readonly string[];
  /** What its plan is set up for, once known: "Paper 2, Paper 4 · Variant 1". */
  readonly decided: string | null;
}

/** The purchase's administrative zone, where the level's exams are timed by zone. */
export interface ZoneControl {
  readonly scheme: ZoneScheme;
  readonly value: string | null;
  readonly onChange: (zone: string) => void;
}

/** The subject search, where focus goes when the student tries to continue without a subject. */
export const SUBJECT_SEARCH_ID = "plan-subject-search";
/** The zone control, where focus goes when the student tries to continue without a zone. */
export const PLAN_ZONE_ID = "plan-zone";
/** A subject's question, where focus goes when it is still to answer. */
export const questionId = (subject: string, question: string) => `plan-q-${subject}-${question}`;
const removeId = (id: string) => `plan-subject-remove-${id}`;
/** A subject's plan choice, by subject and plan ("plan-subject-plan-biology-0610-pro"). */
export const subjectPlanId = (id: string, plan: string) => `plan-subject-plan-${id}-${plan}`;
const checkId = (id: string) => `plan-subject-check-${id}`;

/** "Mathematics 0580" → name "Mathematics", code "0580"; a label with no syllabus code keeps it all as the name. */
export function splitSubjectLabel(label: string): { readonly name: string; readonly code: string | null } {
  const match = /^(.*\S)\s+([A-Z0-9]*\d[A-Z0-9]*)$/i.exec(label);
  return match ? { name: match[1]!, code: match[2]! } : { name: label, code: null };
}

const normalize = (text: string) => text.toLocaleLowerCase().replace(/\s+/g, " ").trim();

export function SubjectChooser({
  tier,
  plans,
  boardCode,
  levelName,
  subjects,
  chosen,
  max,
  missing,
  errorId,
  onAdd,
  onRemove,
  onPlan,
  zone,
  flagDetails = false,
  onAnswer,
}: {
  /** The plan chosen in step 1: each new subject starts on it. */
  tier: StudentPlanTier;
  /** The plans a subject can be bought on, in order (Go, Plus, Pro, Ultra). */
  plans: readonly StudentPlanTier[];
  boardCode: string;
  levelName: string;
  /** The level's subjects; null while they load. */
  subjects: readonly PlanSubject[] | null;
  /** The subjects in the purchase, in the order chosen, each with its plan. */
  chosen: readonly ChosenSubject[];
  /** At most this many subjects in one purchase (`PLAN_MAX_SUBJECTS`). */
  max: number;
  /** Say a subject is needed (the student tried to continue without one). */
  missing: boolean;
  errorId: string;
  onAdd: (id: string) => void;
  onRemove: (id: string) => void;
  /** Puts one subject on another plan; every other subject keeps its own. */
  onPlan: (id: string, plan: StudentPlanId) => void;
  /** The level's zones, where its exams are timed by zone; left out, none is asked for. */
  zone?: ZoneControl;
  /** Say which zone or answer is missing (the student tried to continue without it). */
  flagDetails?: boolean;
  /** Answers one of a subject's questions. */
  onAnswer: (subject: string, question: string, values: readonly string[]) => void;
}) {
  const [query, setQuery] = useState("");
  // A subject the student set up, waiting for "Remove" or "Keep it", and the control that asked.
  const [confirming, setConfirming] = useState<{ readonly id: string; readonly from: string } | null>(null);
  const chosenHeading = useId();
  const listHeading = useId();
  const confirmId = useId();
  const focusAfter = useRef<string | null>(null);
  useEffect(() => {
    const id = focusAfter.current;
    if (!id) return;
    const element = document.getElementById(id);
    if (!element) return;
    focusAfter.current = null;
    element.focus();
  });

  const chosenIds = new Set(chosen.map((entry) => entry.id));
  const full = chosen.length >= max;
  const wanted = normalize(query);
  const shown = subjects?.filter((entry) => !wanted || normalize(entry.label).includes(wanted)) ?? [];
  const asking = confirming ? chosen.find((entry) => entry.id === confirming.id) : undefined;
  const facts = (
    <dl className="spcw-facts">
      <div>
        <dt>Exam board</dt>
        <dd>{boardCode}</dd>
      </div>
      <div>
        <dt>Qualification</dt>
        <dd>{levelName}</dd>
      </div>
    </dl>
  );
  const zoneField = zone ? <ZoneField control={zone} missing={flagDetails && !zone.value && chosen.length > 0} /> : null;
  // None on sale at this level (as without the sample products): nothing to choose, and nothing is asked for.
  if (subjects && !subjects.length) {
    return (
      <div className="spcw-subjects">
        {facts}
        <section className="spcw-addon" aria-labelledby={listHeading}>
          <h3 id={listHeading} className="spcw-addon__name">
            {boardCode} {levelName} subjects
          </h3>
          <p className="spcw-addon__desc">{`No ${boardCode} ${levelName} subjects are on sale yet, so there is none to choose. Continue to see what ${tier.name} includes.`}</p>
        </section>
      </div>
    );
  }

  /** Takes a subject out: at once when nothing of it was chosen beyond its plan, else after asking. Focus stays near. */
  const remove = (entry: ChosenSubject, from: string, after: string) => {
    if (entry.answered || entry.addons) {
      setConfirming({ id: entry.id, from });
      focusAfter.current = confirmId;
      return;
    }
    focusAfter.current = after;
    onRemove(entry.id);
  };
  /** Where focus goes once a chip is gone: the next chip's Remove, else the one before, else the search. */
  const afterChip = (id: string) => {
    const at = chosen.findIndex((entry) => entry.id === id);
    const stay = chosen[at + 1] ?? chosen[at - 1];
    return stay ? removeId(stay.id) : SUBJECT_SEARCH_ID;
  };
  const takes = (entry: ChosenSubject) =>
    [
      `its ${entry.plan.name} plan (${priceLabel(entry.plan.price)})`,
      entry.answered ? `your ${entry.answered === 1 ? "answer" : "answers"} about its papers` : null,
      entry.addons ? `${entry.addons} ${entry.addons === 1 ? "add-on" : "add-ons"}` : null,
    ].filter(Boolean) as string[];

  return (
    <div className="spcw-subjects">
      {facts}
      {zoneField}

      <section className="spcw-addon spcw-subject" data-on={chosen.length ? "" : undefined} aria-labelledby={chosenHeading}>
        <div className="spcw-addon__head">
          <h3 id={chosenHeading} className="spcw-addon__name">
            Your subjects
          </h3>
          <p className="spcw-addon__price">
            {chosen.length ? `${chosen.length} selected` : "None selected yet"}
          </p>
        </div>
        {chosen.length ? (
          <ul className="spcw-srows" aria-label="Selected subjects">
            {chosen.map((entry) => (
              <li key={entry.id} className="spcw-srow">
                <span className="spcw-srow__name">{entry.label}</span>
                <button
                  type="button"
                  id={removeId(entry.id)}
                  className="spcw-schip__x spcw-srow__x"
                  aria-label={`Remove ${entry.label}`}
                  onClick={() => remove(entry, removeId(entry.id), afterChip(entry.id))}
                >
                  <X width={16} height={16} strokeWidth={2.4} aria-hidden="true" />
                </button>
                {/* Its plan: one choice of four, each with its price; arrow keys move between them. */}
                <div className="spcw-pseg" role="radiogroup" aria-label={`Student Plan for ${entry.label}`}>
                  {plans.map((plan) => (
                    <label key={plan.id} className="spcw-pseg__opt" htmlFor={subjectPlanId(entry.id, plan.id)}>
                      <input
                        id={subjectPlanId(entry.id, plan.id)}
                        type="radio"
                        name={`plan-subject-plan-${entry.id}`}
                        value={plan.id}
                        checked={entry.plan.id === plan.id}
                        onChange={() => onPlan(entry.id, plan.id)}
                      />
                      <span className="spcw-pseg__name">{plan.name}</span>{" "}
                      <span className="spcw-pseg__price pc-tabular">{priceLabel(plan.price)}</span>
                    </label>
                  ))}
                </div>
                <SubjectDetails subject={entry} flag={flagDetails} onAnswer={(question, values) => onAnswer(entry.id, question, values)} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="spcw-addon__desc">Select at least one subject below, then choose its plan.</p>
        )}
        {missing && !chosen.length ? (
          <p className="cfg__err" id={errorId}>
            Choose at least one subject to continue.
          </p>
        ) : null}
        {asking ? (
          <div className="spcw-lock spcw-tabs__confirm" role="group" aria-labelledby={confirmId}>
            <p className="spcw-lock__h" id={confirmId} tabIndex={-1}>
              Remove {asking.label}?
            </p>
            <p className="spcw-prod__note">
              {`This takes ${listText(takes(asking))} out of this purchase. ${chosen.length > 1 ? "Your other subjects stay as they are." : "You can then choose another subject."}`}
            </p>
            <div className="spcw-tabs__actions">
              <button
                type="button"
                className="spcw-prod__add"
                onClick={() => {
                  const after = confirming!.from === checkId(asking.id) ? checkId(asking.id) : afterChip(asking.id);
                  setConfirming(null);
                  focusAfter.current = after;
                  onRemove(asking.id);
                }}
              >
                Remove {asking.label}
              </button>
              <button
                type="button"
                className="spcw-link"
                onClick={() => {
                  focusAfter.current = confirming!.from;
                  setConfirming(null);
                }}
              >
                Keep it
              </button>
            </div>
          </div>
        ) : null}
      </section>

      <section className="spcw-addon" aria-labelledby={listHeading}>
        <div className="spcw-addon__head">
          <h3 id={listHeading} className="spcw-addon__name">
            {boardCode} {levelName} subjects
          </h3>
        </div>
        <p className="spcw-addon__desc">
          {`Each subject you select is its own Student Plan, ${tier.name} to start with: change it in Your subjects above. What each plan includes is set up for you, and all of them are paid together, in one checkout.`}
        </p>
        {!subjects ? (
          <p className="spcw-prod__wait">Loading subjects…</p>
        ) : (
          <>
            <label className="spcw-prod__field" htmlFor={SUBJECT_SEARCH_ID}>
              Search subjects
            </label>
            <div className="spcw-search">
              <Search width={18} height={18} strokeWidth={2.2} aria-hidden="true" />
              <input
                id={SUBJECT_SEARCH_ID}
                type="search"
                value={query}
                placeholder="Name or syllabus code"
                autoComplete="off"
                aria-invalid={(missing && !chosen.length) || undefined}
                aria-describedby={missing && !chosen.length ? errorId : undefined}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
            <p className="sr-only" aria-live="polite">
              {wanted ? `${shown.length} ${shown.length === 1 ? "subject matches" : "subjects match"} “${query.trim()}”.` : ""}
            </p>
            {full ? <p className="spcw-prod__note">Up to {max} subjects in one purchase.</p> : null}
            {shown.length ? (
              <div role="group" aria-labelledby={listHeading}>
              <ul className="spcw-slist">
                {shown.map((entry) => {
                  const on = chosenIds.has(entry.id);
                  const { name, code } = splitSubjectLabel(entry.label);
                  const held = chosen.find((item) => item.id === entry.id);
                  return (
                    <li key={entry.id}>
                      <label className="spcw-check spcw-subj" htmlFor={checkId(entry.id)}>
                        <input
                          id={checkId(entry.id)}
                          type="checkbox"
                          checked={on}
                          disabled={!on && full}
                          onChange={(event) => {
                            if (event.target.checked) onAdd(entry.id);
                            else if (held) remove(held, checkId(entry.id), checkId(entry.id));
                          }}
                        />
                        <span className="spcw-subj__name">{name}</span>
                        {code ? (
                          <>
                            {" "}
                            <span className="spcw-subj__code">{code}</span>
                          </>
                        ) : null}
                      </label>
                    </li>
                  );
                })}
              </ul>
              </div>
            ) : (
              <p className="spcw-prod__none">{`No ${boardCode} ${levelName} subject matches “${query.trim()}”.`}</p>
            )}
          </>
        )}
      </section>
    </div>
  );
}

/**
 * The purchase's administrative zone (owner brief "Simplify Student Plan Checkout", 17 Dec 2026): one for
 * every subject, as a student sits all their exams in one zone. Sample zones say so (fixture environment only).
 */
export function ZoneField({ control, missing }: { control: ZoneControl; missing: boolean }) {
  const labelId = useId();
  const helpId = useId();
  const errorId = useId();
  const { scheme } = control;
  const options = [{ value: "", label: "Choose your zone", disabled: true }, ...scheme.zones.map((zone) => ({ value: zone.id, label: zone.label }))];
  return (
    <section className="spcw-addon spcw-zone" data-on={control.value ? "" : undefined} aria-labelledby={labelId}>
      <div className="spcw-addon__head">
        <h3 className="spcw-addon__name" id={labelId}>
          Your administrative zone
        </h3>
        {scheme.source.kind === "sample" ? <span className="tag tag--amber">Sample zones</span> : null}
      </div>
      <p className="spcw-addon__desc" id={helpId}>
        {`The zone you sit your ${scheme.session.label} exams in decides which papers and variants your plans include. Choose it once for all your subjects.`}
      </p>
      <Select
        id={PLAN_ZONE_ID}
        className="spcw-prod__select spcw-zone__select"
        aria-labelledby={labelId}
        aria-describedby={missing ? `${helpId} ${errorId}` : helpId}
        aria-invalid={missing || undefined}
        value={control.value ?? ""}
        options={options}
        onValueChange={(value) => {
          if (value) control.onChange(value);
        }}
      />
      {missing ? (
        <p className="cfg__err" id={errorId}>
          Choose your zone to continue.
        </p>
      ) : null}
    </section>
  );
}

/**
 * A subject's essential questions, each the minimum its zone and mapping leave open, and once it is known,
 * what its plan is set up for. Options are the catalogue's own; nothing is chosen for the student.
 */
export function SubjectDetails({
  subject,
  flag,
  onAnswer,
}: {
  subject: Pick<ChosenSubject, "id" | "label" | "questions" | "answers" | "missing" | "notes" | "decided">;
  flag: boolean;
  onAnswer: (question: string, values: readonly string[]) => void;
}) {
  if (!subject.questions.length && !subject.notes.length && !subject.decided) return null;
  return (
    <div className="spcw-srow__qs">
      {subject.notes.map((note) => (
        <p key={note} className="spcw-prod__note">
          {note}
        </p>
      ))}
      {subject.questions.map((question) => (
        <QuestionField
          key={question.id}
          id={questionId(subject.id, question.id)}
          question={question}
          subjectLabel={subject.label}
          value={subject.answers[question.id] ?? []}
          missing={flag && subject.missing.includes(question.id)}
          onChange={(values) => onAnswer(question.id, values)}
        />
      ))}
      {subject.decided ? (
        <p className="spcw-srow__done">
          <Check width={15} height={15} strokeWidth={2.6} aria-hidden="true" />
          <span>Included products set up for {subject.decided}</span>
        </p>
      ) : null}
    </div>
  );
}

function QuestionField({
  id,
  question,
  subjectLabel,
  value,
  missing,
  onChange,
}: {
  id: string;
  question: PlanQuestion;
  subjectLabel: string;
  value: readonly string[];
  missing: boolean;
  onChange: (values: readonly string[]) => void;
}) {
  const errorId = useId();
  const name = `${id}-opt`;
  return (
    <fieldset className="spcw-q" id={id} tabIndex={-1} aria-describedby={missing ? errorId : undefined} aria-invalid={missing || undefined}>
      <legend className="spcw-q__legend">
        {question.label}{" "}
        <span className="sr-only">({subjectLabel})</span>
      </legend>
      <div className="spcw-q__opts">
        {question.options.map((option) => {
          const checked = value.includes(option.id);
          return (
            <label key={option.id} className="spcw-q__opt">
              <input
                type={question.multiple ? "checkbox" : "radio"}
                name={name}
                value={option.id}
                checked={checked}
                onChange={(event) =>
                  onChange(
                    question.multiple
                      ? event.target.checked
                        ? question.options.filter((entry) => entry.id === option.id || value.includes(entry.id)).map((entry) => entry.id)
                        : value.filter((entry) => entry !== option.id)
                      : [option.id],
                  )
                }
              />
              {option.label}
            </label>
          );
        })}
      </div>
      {missing ? (
        <p className="cfg__err" id={errorId}>
          {question.multiple ? "Choose at least one." : "Choose one."}
        </p>
      ) : null}
    </fieldset>
  );
}
