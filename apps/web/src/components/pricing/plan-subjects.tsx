"use client";

import { priceLabel } from "@/data/pricing";
import { Search, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { PlanAnswers, StudentPlanId, StudentPlanTier } from "@/data/student-plans";
import type { PlanSubject } from "@/lib/plan-addons";
import { VARIANTS_QUESTION, type PlanQuestion } from "@/lib/plan-included";

/*
 * The plans page's subjects step (owner brief "Separate Subject Selection from the Add-ons Page", 17 Dec
 * 2026): step 2 of 1 Student Plan → 2 Subjects → 3 Predicted Papers → 4 Review & checkout. The student picks every
 * subject from a searchable list of the level's subjects, its popular ones first under "Popular Subjects" and the
 * rest under "Other Subjects" (owner brief "Checkout Flow & Predicted Papers", 18 Dec 2026; the list is data,
 * `data/popular-subjects.ts`); nothing is chosen for them. Each chosen subject is
 * its own Student Plan, and the student picks Go, Plus, Pro or Ultra for each one in its row (owner brief
 * "Simplify the Subject Selection Page", 17 Dec 2026): a new subject starts on the plan chosen in step 1.
 * The subject list comes first (owner, 17 Dec 2026: "bring subject card on top"). No administrative zone
 * (owner, 17 Dec 2026: "remove administrative zone, rather have only Variants option"): each subject asks
 * which paper variants the student wants, as many as they like, each at the plan's price, and only what its
 * papers' mapping can't decide (Core or Extended): what each plan includes is then set up, and listed in the
 * next step. No add-on is shown here. Removing a subject with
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
  /** Its variants and what its mapping can't decide, asked here (lib/plan-included.ts). */
  readonly questions: readonly PlanQuestion[];
  readonly answers: PlanAnswers;
  /** Question ids still to answer. */
  readonly missing: readonly string[];
  /** Why it asks for its papers. */
  readonly notes: readonly string[];
  /** What its plan is set up for, once known: "Paper 2, Paper 4 · Variant 1". */
  readonly decided: string | null;
}

/** The subject search, where focus goes when the student tries to continue without a subject. */
export const SUBJECT_SEARCH_ID = "plan-subject-search";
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
  popular = [],
  chosen,
  max,
  missing,
  errorId,
  onAdd,
  onRemove,
  onPlan,
  flagDetails = false,
  onAnswer,
  back,
}: {
  /** The plan chosen in step 1: each new subject starts on it. */
  tier: StudentPlanTier;
  /** The plans a subject can be bought on, in order (Go, Plus, Pro, Ultra). */
  plans: readonly StudentPlanTier[];
  boardCode: string;
  levelName: string;
  /** The level's subjects; null while they load. */
  subjects: readonly PlanSubject[] | null;
  /** The level's popular subjects' ids, in order: listed first, under "Popular Subjects" (none: one list). */
  popular?: readonly string[];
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
  /** Say which answer is missing (the student tried to continue without it). */
  flagDetails?: boolean;
  /** Answers one of a subject's questions. */
  onAnswer: (subject: string, question: string, values: readonly string[]) => void;
  /** The way back to the plans ("Change plan"), at the right of the board and qualification. */
  back?: ReactNode;
}) {
  const [query, setQuery] = useState("");
  const chosenHeading = useId();
  const listHeading = useId();
  const popularHeading = useId();
  const otherHeading = useId();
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
  // The board and qualification, with "Change plan" at the right of the same row, above the subject cards (owner
  // brief, 19 Dec 2026): right after them in the Tab order, before the first subject.
  const facts = (
    <div className="spcw-subjects__top">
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
      {back}
    </div>
  );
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

  /**
   * Popular subjects first, in the data's order, then every other one (owner brief, 18 Dec 2026). Not while searching,
   * where every match is one list, nor for a level with no popular list.
   */
  const popularShown = wanted ? [] : popular.flatMap((id) => shown.find((entry) => entry.id === id) ?? []);
  const sections = popularShown.length ? { popular: popularShown, other: shown.filter((entry) => !popularShown.includes(entry)) } : null;
  /** The subjects as checkboxes: the existing selection card, its name, then its syllabus code. */
  const list = (entries: readonly PlanSubject[]) => (
    <ul className="spcw-slist">
      {entries.map((entry) => {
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
                  else if (held) remove(held, checkId(entry.id));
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
  );

  /** Takes a subject out at once, never after asking (owner, 17 Dec 2026: "simple as uncheck, no double verification"). Focus stays near. */
  const remove = (entry: ChosenSubject, after: string) => {
    focusAfter.current = after;
    onRemove(entry.id);
  };
  /** Where focus goes once a chip is gone: the next chip's Remove, else the one before, else the search. */
  const afterChip = (id: string) => {
    const at = chosen.findIndex((entry) => entry.id === id);
    const stay = chosen[at + 1] ?? chosen[at - 1];
    return stay ? removeId(stay.id) : SUBJECT_SEARCH_ID;
  };
  return (
    <div className="spcw-subjects">
      {facts}
      {/* Your subjects first, above the list, so the subjects, plans and variants chosen show without scrolling (owner, 18 Dec 2026). */}
      {/* No accent outline once subjects are chosen (owner, 17 Dec 2026: "this blue line not needed"). */}
      <section className="spcw-addon spcw-subject" aria-labelledby={chosenHeading}>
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
                  onClick={() => remove(entry, afterChip(entry.id))}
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
                <SubjectDetails subject={entry} plan={entry.plan} flag={flagDetails} onAnswer={(question, values) => onAnswer(entry.id, question, values)} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="spcw-addon__desc">Select at least one subject below, then choose its plan and variants.</p>
        )}
        {missing && !chosen.length ? (
          <p className="cfg__err" id={errorId}>
            Choose at least one subject to continue.
          </p>
        ) : null}
      </section>

      <section className="spcw-addon" aria-labelledby={listHeading}>
        <div className="spcw-addon__head">
          <h3 id={listHeading} className="spcw-addon__name">
            {boardCode} {levelName} subjects
          </h3>
        </div>
        <p className="spcw-addon__desc">
          {`Each subject you select is its own Student Plan, ${tier.name} to start with: change it, and choose its paper variants, in Your subjects above. What each plan includes is set up for you, and all of them are paid together, in one checkout.`}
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
            {!shown.length ? (
              <p className="spcw-prod__none">{`No ${boardCode} ${levelName} subject matches “${query.trim()}”.`}</p>
            ) : sections ? (
              // Popular first, then the rest, each its own group under its heading; searching lists every match as one.
              <>
                <div className="spcw-sgrp" role="group" aria-labelledby={popularHeading}>
                  <h4 id={popularHeading} className="spcw-sgrp__h">
                    Popular Subjects
                  </h4>
                  {list(sections.popular)}
                </div>
                {sections.other.length ? (
                  <div className="spcw-sgrp" role="group" aria-labelledby={otherHeading}>
                    <h4 id={otherHeading} className="spcw-sgrp__h">
                      Other Subjects
                    </h4>
                    {list(sections.other)}
                  </div>
                ) : null}
              </>
            ) : (
              <div role="group" aria-labelledby={listHeading}>
                {list(shown)}
              </div>
            )}
          </>
        )}
      </section>

    </div>
  );
}

/**
 * A subject's essential questions, its variants and the minimum its mapping leaves open, and once it is
 * known, what its plan is set up for. Options are the catalogue's own; nothing is chosen for the student.
 */
export function SubjectDetails({
  subject,
  plan,
  flag,
  onAnswer,
}: {
  subject: Pick<ChosenSubject, "id" | "label" | "questions" | "answers" | "missing" | "notes" | "decided">;
  /** The subject's plan, for what each variant adds. */
  plan?: Pick<StudentPlanTier, "name" | "price">;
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
          hint={question.id === VARIANTS_QUESTION && plan ? variantsHint(plan) : undefined}
          subjectLabel={subject.label}
          value={subject.answers[question.id] ?? []}
          missing={flag && subject.missing.includes(question.id)}
          onChange={(values) => onAnswer(question.id, values)}
        />
      ))}
      {/* No "Included products set up for …" line (owner, 17 Dec 2026: "remove this green lines"). */}
    </div>
  );
}

/**
 * Under the variants question: they choose the plan's own study resources, each at the plan's price (owner, 17 Dec
 * 2026), and never Predicted Papers, an optional add-on chosen apart (owner, 18 Dec 2026).
 */
export function variantsHint(plan: Pick<StudentPlanTier, "name" | "price">): string {
  return `For the study resources ${plan.name} includes: each variant adds ${plan.name}'s price, ${priceLabel(plan.price)}. Predicted Papers are optional add-ons, chosen separately.`;
}

function QuestionField({
  id,
  question,
  hint,
  subjectLabel,
  value,
  missing,
  onChange,
}: {
  id: string;
  question: PlanQuestion;
  /** One line under the question. */
  hint?: string;
  subjectLabel: string;
  value: readonly string[];
  missing: boolean;
  onChange: (values: readonly string[]) => void;
}) {
  const errorId = useId();
  const hintId = useId();
  const name = `${id}-opt`;
  // The values last chosen here, until the page shows them: two ticks in quick succession each build on the
  // one before, never on the value still shown, so the first isn't lost (Variant 1, then Variant 2 keeps both).
  const latest = useRef(value);
  useEffect(() => {
    latest.current = value;
  }, [value]);
  const choose = (next: readonly string[]) => {
    latest.current = next;
    onChange(next);
  };
  return (
    <fieldset
      className="spcw-q"
      id={id}
      tabIndex={-1}
      aria-describedby={[hint ? hintId : null, missing ? errorId : null].filter(Boolean).join(" ") || undefined}
      aria-invalid={missing || undefined}
    >
      <legend className="spcw-q__legend">
        {question.label}{" "}
        <span className="sr-only">({subjectLabel})</span>
      </legend>
      {hint ? (
        <p className="spcw-q__hint" id={hintId}>
          {hint}
        </p>
      ) : null}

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
                  choose(
                    question.multiple
                      ? event.target.checked
                        ? question.options.filter((entry) => entry.id === option.id || latest.current.includes(entry.id)).map((entry) => entry.id)
                        : latest.current.filter((entry) => entry !== option.id)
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
