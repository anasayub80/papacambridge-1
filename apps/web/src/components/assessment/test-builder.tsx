"use client";

import { SelectField } from "@/components/forms/fields";
import { useOtherBoardLabel } from "@/components/learner/learner-context";
import type { BoardSlug } from "@/data/boards";
import { EmptyNote, PageHead, SampleFootnote } from "@/components/learner/parts";
import { ByProgress, parsePick } from "@/components/progress/by-progress";
import { ContentSkeleton } from "@/components/learner/session-gate";
import { DIFFICULTY_LABELS, QUESTION_KIND_LABELS, type QuestionKind } from "@/data/learning/model";
import { isExpired, progressCounts, remainingMs } from "@/lib/assessment/attempt";
import {
  assemble,
  countsBySubtopic,
  DEFAULT_CONFIG,
  DURATIONS,
  expandBank,
  KIND_ORDER,
  matching,
  ready,
  type BankEntry,
  type BuilderConfig,
  type CompactBank,
} from "@/lib/assessment/builder";
import { attemptHref, resultsHref } from "@/lib/assessment/links";
import { assessmentState, provisionalText, STATUS_LABELS, type AssessmentState } from "@/lib/assessment/results";
import { examStore, useOwnerExamAttempts } from "@/lib/assessment/store";
import { startCustomTest, useOwnerTests, type StoredTest } from "@/lib/assessment/test-store";
import { formatClock } from "@/lib/mcq/attempt";
import { useStudyOwner } from "@/lib/owner";
import { useHydrated } from "@/lib/tab-store";
import { useRadioGroup } from "@papacambridge/ui";
import { ChevronRight, CircleCheck, CircleDashed, CirclePlay, ClipboardCheck, Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useId, useMemo, useState, type ReactNode } from "react";

/*
 * The custom test builder and the student's tests (Phase 1B.8D). Four steps on one page: topics,
 * questions, length and timing, then a review that starts the test. Every count comes from the
 * subject's real sample bank; nothing is generated. Starting saves the assembled definition (kept
 * apart from attempts), so a test's history never regenerates and repeating it asks the same
 * questions. Changing settings, or "Build a similar test", always makes a new definition.
 */

export interface BuilderTopic {
  readonly id: string;
  readonly name: string;
  readonly subtopics: readonly { readonly id: string; readonly name: string }[];
}

export interface TestBuilderProps {
  readonly subjectKey: string;
  readonly subjectName: string;
  readonly subjectLabel: string;
  /** The subject's board and qualification: named above the title only when not the student's own. */
  readonly board: BoardSlug;
  readonly qualification: string;
  readonly subjectHref: string;
  readonly mocksHref: string | null;
  readonly syllabusVersion: string;
  readonly syllabusLabel: string;
  readonly topics: readonly BuilderTopic[];
  readonly bank: CompactBank;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const QUESTION_COUNTS = [5, 10, 15, 20, 25, 30, 40] as const;
const STATUS_ICONS = { "not-attempted": CircleDashed, "in-progress": CirclePlay, "awaiting-marking": ClipboardCheck, marked: CircleCheck } as const;

function listText(items: readonly string[], max = 3): string {
  if (items.length <= max) return items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}` : (items[0] ?? "");
  return `${items.slice(0, max).join(", ")} and ${items.length - max} more`;
}

function when(timestamp: number): string {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(timestamp);
}

/** The countdown a timed test gets: the chosen time, or the estimate (never under 5 minutes). */
function timedMinutes(config: BuilderConfig, estimated: number): number {
  return Math.max(5, config.length.by === "minutes" ? config.length.minutes : estimated);
}

export function TestBuilderPage(props: TestBuilderProps) {
  const params = useSearchParams();
  const hydrated = useHydrated();
  const { owner } = useStudyOwner();
  const eyebrow = useOtherBoardLabel(props.board, props.qualification);
  const bank = useMemo(() => expandBank(props.bank), [props.bank]);
  const tests = useOwnerTests(owner);
  const like = params.get("like");
  const topicParam = params.get("topic");
  // "By your progress" (1B.9D): a link may open it with an option chosen (e.g. from the Mistakes Center).
  const pick = parsePick(params.get("pick"));

  let builder: ReactNode;
  if (!bank.length) {
    builder = (
      <section className="lsec" aria-labelledby="tb-build">
        <div className="lsec__head">
          <h2 className="lsec__title" id="tb-build">
            Build a test
          </h2>
        </div>
        <EmptyNote
          title="No questions to build a test from yet"
          action={
            <Link className="btn btn--neutral btn--sm" href={props.subjectHref}>
              Back to {props.subjectName}
            </Link>
          }
        >
          Custom tests use a subject&apos;s sample questions. In this prototype only some IGCSE subjects have them.
        </EmptyNote>
      </section>
    );
  } else if (like && !hydrated) {
    builder = <ContentSkeleton label="Loading the test's settings" />;
  } else {
    const source = like ? (tests.find((test) => test.id === like) ?? null) : null;
    const topic = props.topics.find((entry) => entry.id === topicParam);
    const counts = countsBySubtopic(bank);
    const topicSubs = topic ? topic.subtopics.map((sub) => sub.id).filter((id) => (counts.get(id) ?? 0) > 0) : [];
    const initial: BuilderConfig = source?.config ? source.config : topic ? { ...DEFAULT_CONFIG, subtopics: topicSubs } : DEFAULT_CONFIG;
    let notice: ReactNode = null;
    if (source?.config) {
      notice = (
        <>
          Settings copied from <b>{source.definition.title}</b>. Starting makes a new test; the original and its results stay as they are.
        </>
      );
    } else if (topic && !topicSubs.length) {
      notice = (
        <>
          <b>{topic.name}</b> has no questions in the sample bank yet. Choose other topics below.
        </>
      );
    }
    builder = (
      <Builder
        key={`${owner}|${like ?? ""}|${topicParam ?? ""}`}
        props={props}
        bank={bank}
        owner={owner}
        initial={initial}
        initialOpen={topic ? [topic.id] : []}
        notice={notice}
        pick={pick}
        pickTopic={pick ? topicParam : null}
      />
    );
  }

  return (
    <div className="lpage">
      <PageHead
        title={`${props.subjectName} custom tests`}
        eyebrow={eyebrow}
        lede="Build a test on the topics you choose, then sit it timed or untimed and mark it like a mock. Every question comes from this subject's sample bank: nothing is generated."
        actions={
          props.mocksHref ? (
            <Link className="btn btn--neutral btn--sm" href={props.mocksHref}>
              Mock exams
            </Link>
          ) : null
        }
      />

      <div className="lstack">
        {builder}
        <SavedTests subjectKey={props.subjectKey} owner={owner} hydrated={hydrated} />

        <section className="lsec" aria-labelledby="tb-print">
          <div className="lsec__head">
            <h2 className="lsec__title" id="tb-print">
              Print or download
            </h2>
            <span className="tag">Not available</span>
          </div>
          <p className="lsec__lede">
            Tests are taken on screen for now. Whether tests can be printed or saved as PDFs hasn&apos;t been decided, so there&apos;s no download here.
          </p>
        </section>
      </div>

      <SampleFootnote>
        Prototype: questions come from PapaCambridge&apos;s synthetic sample bank, not from an exam board, and difficulty labels are sample ratings. Whether custom tests are Free or need a Student Plan
        hasn&apos;t been decided. Tests and attempts are kept in this tab only.
      </SampleFootnote>
    </div>
  );
}

/* ---------- The builder ---------- */

interface BuilderProps {
  readonly props: TestBuilderProps;
  readonly bank: readonly BankEntry[];
  readonly owner: string;
  readonly initial: BuilderConfig;
  readonly initialOpen: readonly string[];
  readonly notice: ReactNode;
  readonly pick: ReturnType<typeof parsePick>;
  readonly pickTopic: string | null;
}

function Builder({ props, bank, owner, initial, initialOpen, notice, pick, pickTopic }: BuilderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const id = useId();
  const [config, setConfig] = useState<BuilderConfig>(initial);
  const [variant, setVariant] = useState(0);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set(initialOpen));
  const [starting, setStarting] = useState(false);

  const order = useMemo(() => props.topics.flatMap((topic) => topic.subtopics.map((sub) => sub.id)), [props.topics]);
  const counts = useMemo(() => countsBySubtopic(bank), [bank]);
  const chosen = useMemo(() => new Set(config.subtopics), [config.subtopics]);
  const assembly = useMemo(() => assemble(bank, config, `${props.subjectKey}:${variant}`, order), [bank, config, props.subjectKey, variant, order]);
  const canStart = ready(bank, config) && assembly.questions.length > 0;

  const update = (patch: Partial<BuilderConfig>) => setConfig((current) => ({ ...current, ...patch }));
  const choose = (ids: Iterable<string>, on: boolean) => {
    const next = new Set(config.subtopics);
    for (const sub of ids) {
      if (on) next.add(sub);
      else next.delete(sub);
    }
    update({ subtopics: order.filter((sub) => next.has(sub)) });
  };
  const has = (sub: string) => (counts.get(sub) ?? 0) > 0;

  // Topic search: a topic whose name matches shows all its subtopics; otherwise only matching ones.
  const q = query.trim().toLowerCase();
  const shown = props.topics.flatMap((topic) => {
    if (!q || topic.name.toLowerCase().includes(q)) return [{ topic, subs: topic.subtopics }];
    const subs = topic.subtopics.filter((sub) => sub.name.toLowerCase().includes(q));
    return subs.length ? [{ topic, subs }] : [];
  });
  const shownIds = shown.flatMap((entry) => entry.subs.map((sub) => sub.id)).filter(has);
  const allShownChosen = shownIds.length > 0 && shownIds.every((sub) => chosen.has(sub));

  const chosenTopics = props.topics.filter((topic) => topic.subtopics.some((sub) => chosen.has(sub.id)));
  const inTopics = bank.filter((entry) => chosen.has(entry.subtopicId)).length;
  // Each count applies the other filters too, so it is what choosing that option would give.
  const kindCount = (kind: QuestionKind) => matching(bank, { ...config, kinds: [kind] }).length;
  const kindsInBank = KIND_ORDER.filter((kind) => bank.some((entry) => entry.kind === kind));
  const offerDiagram = bank.some((entry) => entry.diagram) && bank.some((entry) => !entry.diagram);
  const levels = ([1, 2, 3] as const).filter((level) => bank.some((entry) => entry.difficulty === level));
  const minutes = timedMinutes(config, assembly.estimatedMinutes);

  let blocked: string | null = null;
  if (!config.subtopics.length) blocked = "Choose at least one topic in step 1.";
  else if (!config.kinds.length) blocked = "Choose at least one question type in step 2.";
  else if (!assembly.questions.length) blocked = "No questions match these choices. Choose more topics or types, or clear the difficulty and diagram filters.";

  const narrowed = config.difficulty.length > 0 || config.diagramOnly;
  const widen = `Choose more topics or question types${narrowed ? ", or clear the difficulty and diagram filters," : ""} to add more.`;
  let shortage: string | null = null;
  if (canStart && assembly.shortBy.questions > 0) {
    shortage = `Only ${plural(assembly.available, "question")} match${assembly.available === 1 ? "es" : ""} your choices, so this test has ${assembly.questions.length}, not ${config.length.by === "questions" ? config.length.count : ""}. ${widen}`;
  } else if (canStart && assembly.shortBy.minutes > 0) {
    shortage = `The matching questions come to about ${assembly.estimatedMinutes} minutes, short of the ${config.length.by === "minutes" ? config.length.minutes : ""} you chose. Nothing outside your choices is added. ${widen}`;
  }

  const start = () => {
    if (!canStart || starting) return;
    setStarting(true);
    const ids = new Set(assembly.questions.map((question) => question.id));
    const names = chosenTopics.map((topic) => topic.name);
    const attempt = startCustomTest({
      owner,
      from: pathname,
      subjectKey: props.subjectKey,
      syllabusVersion: props.syllabusVersion,
      title: (names.length <= 2 ? `${listText(names)} test` : `Test on ${plural(names.length, "topic")}`).slice(0, 200),
      config,
      assembly,
      calculator: bank.some((entry) => ids.has(entry.id) && entry.calculator),
    });
    const href = attemptHref(attempt);
    if (href) router.push(href);
    else setStarting(false);
  };

  const mcqCount = assembly.questions.filter((question) => question.kind === "mcq").length;
  const composition = [mcqCount ? `${mcqCount} multiple choice` : null, assembly.questions.length - mcqCount ? `${assembly.questions.length - mcqCount} written` : null].filter(Boolean).join(", ");

  return (
    <section className="lsec" aria-labelledby="tb-build">
      <div className="lsec__head">
        <h2 className="lsec__title" id="tb-build">
          Build a test
        </h2>
        <span className="mock-code">{props.syllabusLabel}</span>
      </div>
      {notice ? (
        <p className="tb-copied" role="status">
          {notice}
        </p>
      ) : null}

      <div className="xcover tb">
        <div className="tb__steps">
          {/* Step 1 */}
          <fieldset className="tb-step">
            <legend className="tb-step__title">
              <span className="tb-step__n" aria-hidden="true">
                1
              </span>
              Topics
            </legend>
            <div className="tb-tools">
              <label className="field tb-search">
                <Search width={18} height={18} strokeWidth={2} aria-hidden="true" />
                <span className="sr-only">Search topics</span>
                <input type="search" value={query} placeholder="Search topics" onChange={(event) => setQuery(event.target.value)} />
              </label>
              <div className="tb-tools__acts">
                <button type="button" className="btn btn--neutral btn--sm" disabled={!shownIds.length || allShownChosen} onClick={() => choose(shownIds, true)}>
                  {q ? "Select all shown" : "Select all"}
                </button>
                <button type="button" className="btn btn--neutral btn--sm" disabled={!config.subtopics.length} onClick={() => update({ subtopics: [] })}>
                  Clear selection
                </button>
              </div>
            </div>
            <p className="tb-count-line" role="status">
              {config.subtopics.length
                ? `${plural(chosenTopics.length, "topic")} (${plural(config.subtopics.length, "subtopic")}) chosen · ${plural(inTopics, "question")}`
                : "No topics chosen yet"}
            </p>
            {shown.length ? (
              <ul className="tb-tree">
                {shown.map(({ topic, subs }) => {
                  const withQuestions = topic.subtopics.map((sub) => sub.id).filter(has);
                  const picked = withQuestions.filter((sub) => chosen.has(sub)).length;
                  const total = counts.get(topic.id) ?? 0;
                  const expanded = Boolean(q) || open.has(topic.id);
                  const listId = `${id}-${topic.id}`;
                  return (
                    <li key={topic.id} className="tb-topic">
                      <div className="tb-topic__row">
                        <label className="tb-check">
                          <input
                            type="checkbox"
                            checked={picked > 0 && picked === withQuestions.length}
                            ref={(element) => {
                              if (element) element.indeterminate = picked > 0 && picked < withQuestions.length;
                            }}
                            disabled={!total}
                            onChange={() => choose(withQuestions, picked < withQuestions.length)}
                          />
                          <span className="tb-check__name">{topic.name}</span>
                        </label>
                        <span className="tb-n">{total ? plural(total, "question") : "No questions yet"}</span>
                        {q ? null : (
                          <button
                            type="button"
                            className="tb-expand"
                            aria-expanded={expanded}
                            aria-controls={listId}
                            onClick={() =>
                              setOpen((current) => {
                                const next = new Set(current);
                                if (next.has(topic.id)) next.delete(topic.id);
                                else next.add(topic.id);
                                return next;
                              })
                            }
                          >
                            <ChevronRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
                            <span className="sr-only">Subtopics of {topic.name}</span>
                          </button>
                        )}
                      </div>
                      {expanded ? (
                        <ul className="tb-subs" id={listId}>
                          {subs.map((sub) => {
                            const n = counts.get(sub.id) ?? 0;
                            return (
                              <li key={sub.id} className="tb-sub">
                                <label className="tb-check">
                                  <input type="checkbox" checked={chosen.has(sub.id)} disabled={!n} onChange={(event) => choose([sub.id], event.target.checked)} />
                                  <span className="tb-check__name">{sub.name}</span>
                                </label>
                                <span className="tb-n">{n ? plural(n, "question") : "None yet"}</span>
                              </li>
                            );
                          })}
                        </ul>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="tb-none">No topics match “{query.trim()}”.</p>
            )}
            <ByProgress
              subjectKey={props.subjectKey}
              topics={props.topics}
              hasQuestions={has}
              preset={pick}
              topicFilter={pickTopic}
              onUse={(subtopics, count) => {
                update({ subtopics: order.filter((sub) => subtopics.includes(sub)), ...(count ? { length: { by: "questions", count } } : {}) });
                setOpen(new Set(props.topics.filter((topic) => topic.subtopics.some((sub) => subtopics.includes(sub.id))).map((topic) => topic.id)));
              }}
            />
          </fieldset>

          {/* Step 2 */}
          <fieldset className="tb-step">
            <legend className="tb-step__title">
              <span className="tb-step__n" aria-hidden="true">
                2
              </span>
              Questions
            </legend>
            <div className="tb-group" role="group" aria-labelledby={`${id}-kinds`}>
              <p className="tb-group__title" id={`${id}-kinds`}>
                Question types
              </p>
              <div className="tb-options">
                {kindsInBank.map((kind) => (
                  <label key={kind} className="tb-check tb-opt">
                    <input
                      type="checkbox"
                      checked={config.kinds.includes(kind)}
                      disabled={config.subtopics.length > 0 && !config.kinds.includes(kind) && kindCount(kind) === 0}
                      onChange={(event) => update({ kinds: KIND_ORDER.filter((k) => (k === kind ? event.target.checked : config.kinds.includes(k))) })}
                    />
                    <span className="tb-check__name">{QUESTION_KIND_LABELS[kind]}</span>
                    {config.subtopics.length ? <span className="tb-n">{kindCount(kind)}</span> : null}
                  </label>
                ))}
              </div>
              {config.subtopics.length ? <p className="tb-hint">Numbers are the questions of each type that match your other choices.</p> : null}
            </div>
            {offerDiagram ? (
              <div className="tb-group" role="group" aria-labelledby={`${id}-diag`}>
                <p className="tb-group__title" id={`${id}-diag`}>
                  Diagrams
                </p>
                <label className="tb-check tb-opt">
                  <input
                    type="checkbox"
                    checked={config.diagramOnly}
                    disabled={config.subtopics.length > 0 && !config.diagramOnly && matching(bank, { ...config, diagramOnly: true }).length === 0}
                    onChange={(event) => update({ diagramOnly: event.target.checked })}
                  />
                  <span className="tb-check__name">Only questions with a diagram, graph or table</span>
                  {config.subtopics.length ? <span className="tb-n">{matching(bank, { ...config, diagramOnly: true }).length}</span> : null}
                </label>
              </div>
            ) : null}
            {levels.length ? (
              <div className="tb-group" role="group" aria-labelledby={`${id}-diff`}>
                <p className="tb-group__title" id={`${id}-diff`}>
                  Difficulty <span className="tb-group__aside">(sample ratings)</span>
                </p>
                <div className="tb-options">
                  {levels.map((level) => (
                    <label key={level} className="tb-check tb-opt">
                      <input
                        type="checkbox"
                        checked={config.difficulty.includes(level)}
                        disabled={config.subtopics.length > 0 && !config.difficulty.includes(level) && matching(bank, { ...config, difficulty: [level] }).length === 0}
                        onChange={(event) => update({ difficulty: ([1, 2, 3] as const).filter((l) => (l === level ? event.target.checked : config.difficulty.includes(l))) })}
                      />
                      <span className="tb-check__name">{DIFFICULTY_LABELS[level]}</span>
                      {config.subtopics.length ? <span className="tb-n">{matching(bank, { ...config, difficulty: [level] }).length}</span> : null}
                    </label>
                  ))}
                </div>
                <p className="tb-hint">
                  Leave these clear for any difficulty. Ratings are PapaCambridge sample ratings, not verified. Multiple-choice questions aren&apos;t rated, so choosing a difficulty leaves
                  them out.
                </p>
              </div>
            ) : null}
          </fieldset>

          {/* Step 3 */}
          <fieldset className="tb-step">
            <legend className="tb-step__title">
              <span className="tb-step__n" aria-hidden="true">
                3
              </span>
              Length and timing
            </legend>
            <ChoiceCards
              label="Set the length by"
              value={config.length.by}
              onChange={(by) => update({ length: by === "questions" ? { by, count: 10 } : { by, minutes: 30 } })}
              options={[
                { value: "questions", title: "Number of questions", body: "Choose how many questions to answer." },
                { value: "minutes", title: "Time", body: "Questions adding up to about this long, at roughly a minute a mark." },
              ]}
            />
            <div className="tb-length">
              {config.length.by === "questions" ? (
                <SelectField
                  id={`${id}-count`}
                  label="Questions"
                  value={String(config.length.count)}
                  onValueChange={(value) => update({ length: { by: "questions", count: Number(value) } })}
                  options={[...new Set<number>([...QUESTION_COUNTS, config.length.by === "questions" ? config.length.count : 10])].sort((a, b) => a - b).map((n) => ({ value: String(n), label: `${n} questions` }))}
                />
              ) : (
                <SelectField
                  id={`${id}-minutes`}
                  label="Time"
                  hint="An estimate: the questions may come to a little less."
                  value={String(config.length.minutes)}
                  onValueChange={(value) => update({ length: { by: "minutes", minutes: Number(value) } })}
                  options={DURATIONS.map((n) => ({ value: String(n), label: n >= 60 ? `${n} minutes (${n / 60 === 1 ? "1 hour" : n === 90 ? "1½ hours" : `${n / 60} hours`})` : `${n} minutes` }))}
                />
              )}
            </div>
            <ChoiceCards
              label="Timer"
              value={config.timed ? "timed" : "untimed"}
              onChange={(value) => update({ timed: value === "timed" })}
              options={[
                { value: "timed", title: "Timed", body: "A countdown, like an exam. Marks and help open after you submit." },
                { value: "untimed", title: "Untimed", body: "No countdown: submit when you're ready. Help still opens only after you submit." },
              ]}
            />
          </fieldset>
        </div>

        {/* Step 4 */}
        <aside className="xcover__side" aria-labelledby={`${id}-review`}>
          <div className="xcover__panel tb-review">
            <h2 id={`${id}-review`}>
              <span className="tb-step__n" aria-hidden="true">
                4
              </span>
              Review and start
            </h2>
            <dl className="tb-facts">
              <div>
                <dt>Topics</dt>
                <dd>{chosenTopics.length ? listText(chosenTopics.map((topic) => topic.name)) : "None chosen"}</dd>
              </div>
              <div>
                <dt>Question types</dt>
                <dd>{config.kinds.length ? (config.kinds.length === kindsInBank.length ? "All types" : listText(config.kinds.map((kind) => QUESTION_KIND_LABELS[kind]), 5)) : "None chosen"}</dd>
              </div>
              <div>
                <dt>Difficulty</dt>
                <dd>{config.difficulty.length ? `${listText(config.difficulty.map((level) => DIFFICULTY_LABELS[level]))} (sample ratings)` : "Any"}</dd>
              </div>
              {config.diagramOnly ? (
                <div>
                  <dt>Diagrams</dt>
                  <dd>Only with a diagram, graph or table</dd>
                </div>
              ) : null}
              <div>
                <dt>Matching questions</dt>
                <dd>{config.subtopics.length && config.kinds.length ? assembly.available : "–"}</dd>
              </div>
              <div>
                <dt>In this test</dt>
                <dd>
                  {assembly.questions.length ? (
                    <>
                      {plural(assembly.questions.length, "question")}
                      <span className="tb-facts__sub">{composition}</span>
                    </>
                  ) : (
                    "–"
                  )}
                </dd>
              </div>
              <div>
                <dt>Total marks</dt>
                <dd>{assembly.questions.length ? assembly.totalMarks : "–"}</dd>
              </div>
              <div>
                <dt>Estimated time</dt>
                <dd>{assembly.questions.length ? `About ${plural(assembly.estimatedMinutes, "minute")}` : "–"}</dd>
              </div>
              <div>
                <dt>Timer</dt>
                <dd>{config.timed ? (assembly.questions.length ? `Timed: ${minutes}-minute countdown` : "Timed") : "Untimed: no countdown"}</dd>
              </div>
            </dl>
            <p className="sr-only" role="status">
              {canStart ? `${plural(assembly.questions.length, "question")}, ${plural(assembly.totalMarks, "mark")} in this test.` : ""}
            </p>
            {shortage ? <p className="tb-short">{shortage}</p> : null}
            {blocked ? (
              <p className="tb-blocked" id={`${id}-blocked`}>
                {blocked}
              </p>
            ) : null}
            <button type="button" className="btn btn--primary" disabled={!canStart || starting} aria-describedby={blocked ? `${id}-blocked` : undefined} onClick={start}>
              {starting ? "Starting…" : "Start test"}
            </button>
            {canStart && assembly.available > assembly.questions.length ? (
              <button type="button" className="btn btn--neutral" onClick={() => setVariant((n) => n + 1)}>
                Pick different questions
              </button>
            ) : null}
            <p className="tb-review__note">
              The same choices give the same questions until you pick different ones. Starting saves the test, so you can take it again later.
            </p>
          </div>
        </aside>
      </div>
    </section>
  );
}

/** A named radiogroup of cards, the MCQ solver's mode choice pattern. */
function ChoiceCards<V extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: V;
  onChange: (value: V) => void;
  options: readonly { value: V; title: string; body: string }[];
}) {
  const radio = useRadioGroup({ values: options.map((option) => option.value), value, onChange });
  const id = useId();
  return (
    <div className="tb-group">
      <p className="tb-group__title" id={`${id}-l`}>
        {label}
      </p>
      <div className="mq-modes tb-cards" role="radiogroup" aria-labelledby={`${id}-l`}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className="mq-mode"
            {...radio(option.value)}
            aria-labelledby={`${id}-${option.value}`}
            aria-describedby={`${id}-${option.value}-d`}
            onClick={() => onChange(option.value)}
          >
            <span className="mq-mode__head">
              <span className="mq-mode__title" id={`${id}-${option.value}`}>
                {option.title}
              </span>
              <span className="mq-mode__dot" aria-hidden="true" />
            </span>
            <span className="mq-mode__body" id={`${id}-${option.value}-d`}>
              {option.body}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------- The student's tests ---------- */

function SavedTests({ subjectKey, owner, hydrated }: { subjectKey: string; owner: string; hydrated: boolean }) {
  const tests = useOwnerTests(owner);
  const attempts = useOwnerExamAttempts(owner);
  const [now] = useState(() => Date.now());
  const mine = useMemo(() => [...tests].filter((test) => test.definition.subjectKey === subjectKey).sort((a, b) => b.createdAt - a.createdAt), [tests, subjectKey]);

  return (
    <section className="lsec" aria-labelledby="tb-mine">
      <div className="lsec__head">
        <h2 className="lsec__title" id="tb-mine">
          Your tests
        </h2>
      </div>
      {!hydrated ? (
        <ContentSkeleton label="Loading your tests" />
      ) : mine.length ? (
        <ul className="lrows">
          {mine.map((test) => (
            <TestRow key={test.id} test={test} state={assessmentState(attempts, test.definition.id, now)} now={now} owner={owner} />
          ))}
        </ul>
      ) : (
        <EmptyNote title="No tests yet">Tests you start, and practice retries from your results, appear here with their results. They&apos;re kept in this tab only.</EmptyNote>
      )}
    </section>
  );
}

function TestRow({ test, state, now, owner }: { test: StoredTest; state: AssessmentState; now: number; owner: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [starting, setStarting] = useState(false);
  const { definition } = test;
  const Icon = STATUS_ICONS[state.status];
  const expired = state.open ? isExpired(state.open, now) : false;
  const counts = state.open ? progressCounts(state.open) : null;
  let detail: string | null = null;
  if (state.open && counts) {
    detail = expired
      ? "Time is up: open it to submit and see your results"
      : `${counts.answered} of ${counts.total} answered${counts.partial ? `, ${counts.partial} partly` : ""}${state.open.timer.limitMs !== null ? ` · ${formatClock(remainingMs(state.open.timer, now) ?? 0)} left` : ""}`;
  } else if (state.latest && state.latestSummary) {
    detail = state.latestSummary.complete ? `Latest ${state.latestSummary.awarded}/${state.latestSummary.max}` : provisionalText(state.latestSummary);
    if (state.submitted.length > 1) detail += ` · ${plural(state.submitted.length, "attempt")}`;
  }
  const resume = state.open ? attemptHref(state.open) : null;
  const results = state.latest ? resultsHref(state.latest) : null;
  const again = () => {
    if (starting) return;
    setStarting(true);
    const attempt = examStore.start(definition, { owner, timed: definition.minutes !== null, from: pathname });
    const href = attemptHref(attempt);
    if (href) router.push(href);
    else setStarting(false);
  };

  return (
    <li className="lrow mock-row">
      <div className="lrow__body">
        <p className="lrow__kind">{definition.type === "retry" ? "Practice retry" : "Custom test"}</p>
        <h3 className="mock-row__title lrow__title">{definition.title}</h3>
        <p className="mock-row__facts">
          {[plural(definition.questions.length, "question"), plural(definition.totalMarks, "mark"), definition.minutes ? `${definition.minutes} min, timed` : "Untimed", `Made ${when(test.createdAt)}`].join(" · ")}
        </p>
        <p className="mock-row__status" data-state={state.status}>
          <Icon width={16} height={16} strokeWidth={2} aria-hidden="true" />
          <span>
            <b>{expired ? "Time ended" : STATUS_LABELS[state.status]}</b>
            {detail ? ` · ${detail}` : ""}
          </span>
        </p>
      </div>
      <div className="mock-row__acts">
        {resume ? (
          <Link className="btn btn--sm btn--primary" href={resume} aria-label={`${expired ? "Submit" : "Resume"} ${definition.title}`}>
            {expired ? "Open and submit" : "Resume"}
          </Link>
        ) : null}
        {results ? (
          <Link className="btn btn--sm btn--neutral" href={results} aria-label={`Results of ${definition.title}`}>
            Results
          </Link>
        ) : null}
        {!state.open ? (
          <button type="button" className="btn btn--sm btn--neutral" disabled={starting} onClick={again} aria-label={`${state.latest ? "Take again" : "Start"}: ${definition.title}`}>
            {state.latest ? "Take again" : "Start"}
          </button>
        ) : null}
        {test.config ? (
          <Link className="btn btn--sm btn--neutral" href={`${pathname}?like=${encodeURIComponent(test.id)}#tb-build`} aria-label={`Build a test like ${definition.title}`}>
            Build similar
          </Link>
        ) : null}
      </div>
    </li>
  );
}
