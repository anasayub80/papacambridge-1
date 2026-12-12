"use client";

import { runningPass } from "@/data/learner-access";
import type { AccessStateId } from "@/data/pro-sessions";
import { MISTAKE_CLEAR_STREAK } from "@/lib/mcq/progress";
import { subjectParts } from "@/lib/mcq/links";
import { syllabusOf, topicOf, subtopicName, type ProgressCatalog } from "@/lib/progress/catalog";
import { ORIGIN_LABELS, type AnswerRecord } from "@/lib/progress/evidence";
import { MISTAKE_VIEWS, SOURCES, TYPES, type ProgressParams } from "@/lib/progress/filters";
import { filterAllMistakes, MISTAKE_STATE_LABELS, type Mistake, type MistakesSummary, type UnansweredItem } from "@/lib/progress/mistakes";
import { learnLinks, topicLinks } from "@/lib/progress/resources";
import { routes } from "@/lib/routes";
import { CircleCheck, Eye, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { EmptyNote, Section } from "@/components/learner/parts";
import { dateText, ProgressSelect, ResourceLinks, subjectName } from "./parts";

const PAGE = 25;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** "Question 12" with its paper, or a written question's opening words. */
export function questionLabel(catalog: ProgressCatalog, answer: Pick<AnswerRecord, "questionId" | "kind" | "max">): { title: string; detail: string } {
  if (answer.questionId.startsWith("sample:")) return { title: "Sample question", detail: answer.kind === "mcq" ? "Multiple choice" : `Written · ${plural(answer.max, "mark")}` };
  if (answer.questionId.startsWith("paper:")) {
    // "paper:<paper id>#5a" → "Question 5(a)" (interactive past papers, option B prototype).
    const match = /#(\d+)([a-z]*)$/.exec(answer.questionId);
    const title = match ? `Question ${match[1]}${match[2] ? `(${match[2]})` : ""}` : "Past paper question";
    return { title, detail: `Past paper answered online · ${plural(answer.max, "mark")}` };
  }
  if (answer.kind === "mcq" && answer.questionId.includes("#")) {
    const [paper, number] = answer.questionId.split("#");
    return { title: `Question ${number}`, detail: `Multiple choice · ${catalog.papers[paper ?? ""] ?? "sample question"}` };
  }
  const fact = catalog.written[answer.questionId];
  return { title: fact?.preview || "Written question", detail: `Written · ${plural(fact?.marks ?? answer.max, "mark")}` };
}

function StateTag({ mistake }: { mistake: Mistake }) {
  const Icon = mistake.state === "improved" ? CircleCheck : mistake.state === "practising" ? RotateCcw : Eye;
  return (
    <span className="prg-cat" data-mistake={mistake.state}>
      <Icon width={14} height={14} strokeWidth={2} aria-hidden="true" />
      {MISTAKE_STATE_LABELS[mistake.state]}
    </span>
  );
}

function retryLink(mistake: Mistake, catalog: ProgressCatalog, access: AccessStateId): { label: string; href: string } | null {
  const { board, qualification, subject } = subjectParts(mistake.subjectKey);
  const origin = mistake.wrong.origin;
  if ((origin === "mcq-practice" || origin === "mcq-exam") && mistake.questionId.includes("#")) {
    const paper = mistake.questionId.split("#")[0]!;
    if (!catalog.papers[paper]) return null;
    // The solver's own mistakes set for this paper (1B.3), which follows the same clearing rule.
    return { label: "Practise this paper's mistakes", href: routes.mcqPractice(board, qualification, subject, { set: "mistakes", paper }) };
  }
  if (origin === "topical" && runningPass(access)) {
    const topic = topicOf(catalog, mistake.subjectKey, mistake.topicId);
    if (topic) return { label: "Try it again", href: routes.learnPractice(board, qualification, subject, topic.slug, { status: "incorrect", q: mistake.questionId }) };
  }
  return null;
}

function MistakeRow({ mistake, catalog, access }: { mistake: Mistake; catalog: ProgressCatalog; access: AccessStateId }) {
  const label = questionLabel(catalog, mistake.wrong);
  const topic = topicOf(catalog, mistake.subjectKey, mistake.topicId);
  const sub = subtopicName(catalog, mistake.subjectKey, mistake.topicId, mistake.subtopicId);
  const retry = retryLink(mistake, catalog, access);
  const revise = learnLinks(topicLinks(catalog, mistake.subjectKey, mistake.topicId, access, mistake.subtopicId));
  const last = mistake.latest;
  const exam = mistake.wrong.origin === "mock" || mistake.wrong.origin === "custom" || mistake.wrong.origin === "retry";
  return (
    <li className="prg-mistake">
      <div className="prg-mistake__main">
        <p className="prg-mistake__kind">
          {subjectName(mistake.subjectKey)} · {topic?.name ?? "Topic"}
          {sub ? ` · ${sub}` : ""}
        </p>
        <h3 className="prg-mistake__title">{label.title}</h3>
        <p className="prg-mistake__tags">
          <StateTag mistake={mistake} />
          {mistake.wrong.revealed ? <span className="prg-cat">Answer revealed</span> : null}
          <span className="prg-mistake__detail">{label.detail}</span>
        </p>
        <p className="prg-mistake__meta">
          {mistake.wrong.revealed ? "Revealed" : "Answered wrongly"} in {mistake.origins.map((o) => ORIGIN_LABELS[o].toLowerCase()).join(", ")} ·{" "}
          {mistake.wrongCount > 1 ? `${mistake.wrongCount} times, last ` : ""}
          {dateText(mistake.wrong.at)}
          {mistake.source === "self" && last.marks !== null ? ` · latest: ${last.marks} of ${last.max} (your marking)` : ""}
          {mistake.state === "practising" ? ` · ${mistake.streak} of ${MISTAKE_CLEAR_STREAK} full-mark answers in a row` : ""}
        </p>
      </div>
      <div className="prg-mistake__actions">
        {mistake.wrong.href ? (
          <Link className="btn btn--neutral btn--sm" href={mistake.wrong.href}>
            {exam ? "Review and retry" : "Review"}
            <span className="sr-only">: {label.title}</span>
          </Link>
        ) : null}
        {retry ? (
          <Link className="btn btn--neutral btn--sm" href={retry.href}>
            {retry.label}
            <span className="sr-only">: {label.title}</span>
          </Link>
        ) : null}
        <ResourceLinks links={revise} max={2} label={`Revise ${topic?.name ?? "this topic"}`} />
      </div>
    </li>
  );
}

function UnansweredRow({ item, catalog }: { item: UnansweredItem; catalog: ProgressCatalog }) {
  const label = questionLabel(catalog, item.answer);
  const topic = topicOf(catalog, item.subjectKey, item.topicId);
  return (
    <li className="prg-mistake">
      <div className="prg-mistake__main">
        <p className="prg-mistake__kind">
          {subjectName(item.subjectKey)} · {topic?.name ?? "Topic"}
        </p>
        <h3 className="prg-mistake__title">{label.title}</h3>
        <p className="prg-mistake__meta">
          Left unanswered in {ORIGIN_LABELS[item.answer.origin].toLowerCase()} · {dateText(item.answer.at)} · {label.detail}
        </p>
      </div>
      <div className="prg-mistake__actions">
        {item.answer.href ? (
          <Link className="btn btn--neutral btn--sm" href={item.answer.href}>
            Open the attempt<span className="sr-only">: {label.title}</span>
          </Link>
        ) : null}
      </div>
    </li>
  );
}

export function MistakesCenter({
  summary,
  catalog,
  access,
  params,
  query,
  go,
  from,
}: {
  summary: MistakesSummary;
  catalog: ProgressCatalog;
  access: AccessStateId;
  params: ProgressParams;
  query: (change: Record<string, string | null>) => string;
  go: (change: Record<string, string | null>) => void;
  from: number | null;
}) {
  const [limit, setLimit] = useState(PAGE);
  const origins = params.type ? TYPES.find((t) => t.value === params.type)?.origins : null;
  const source = params.source ? SOURCES.find((s) => s.value === params.source)?.source : null;
  const base = summary.mistakes.filter(
    (m) =>
      (!origins || m.origins.some((o) => origins.includes(o))) &&
      (!source || m.source === source) &&
      (from === null || m.wrong.at >= from) &&
      (!params.topic || m.topicId === params.topic) &&
      (!params.kind || (params.kind === "mcq" ? m.kind === "mcq" : m.kind !== "mcq")),
  );
  const unanswered = summary.unanswered.filter(
    (u) => (!origins || origins.includes(u.answer.origin)) && (from === null || u.answer.at >= from) && (!params.topic || u.topicId === params.topic) && (!params.kind || (params.kind === "mcq" ? u.kind === "mcq" : u.kind !== "mcq")),
  );
  const count = (state: string) => (state === "unanswered" ? unanswered.length : filterAllMistakes(base, { state: state as Mistake["state"] | "active" }).length);
  const list = params.state === "unanswered" ? [] : filterAllMistakes(base, { state: params.state });
  const subject = params.subject;
  const syllabus = subject ? syllabusOf(catalog, subject) : null;
  const topicOptions = syllabus ? syllabus.topics.filter((t) => summary.mistakes.some((m) => m.subjectKey === subject && m.topicId === t.id) || summary.unanswered.some((u) => u.subjectKey === subject && u.topicId === t.id)).map((t) => ({ value: t.id, label: t.name })) : [];
  const parts = subject ? subjectParts(subject) : null;
  const activeHere = filterAllMistakes(base, { state: "active" });

  return (
    <Section id="prg-mistakes" title="Mistakes">
      <p className="lsec__lede">
        Every question you got wrong or revealed, from MCQ papers, topical questions, mock exams, custom tests, past papers answered online and retries. A
        question moves to <b>Improved</b> after {MISTAKE_CLEAR_STREAK} later full-mark answers in a row; a wrong answer in between
        starts the count again. Unanswered questions are listed apart and never counted as mistakes; answers waiting for your
        marking count once you mark them.
      </p>
      <div className="prg-tools">
        <div className="prg-pills" role="group" aria-label="Show mistakes">
          {MISTAKE_VIEWS.map((view) => (
            <Link key={view.value} className="pill-link" href={query({ state: view.value === "active" ? null : view.value })} aria-current={params.state === view.value ? "page" : undefined}>
              {view.label} <span className="count">{count(view.value)}</span>
            </Link>
          ))}
        </div>
        <div className="prg-selects">
          <ProgressSelect
            label="Questions"
            allLabel="All"
            value={params.kind ?? undefined}
            options={[
              { value: "mcq", label: "Multiple choice" },
              { value: "written", label: "Written" },
            ]}
            onChange={(value) => go({ kind: value ?? null })}
          />
          {topicOptions.length > 1 || params.topic ? <ProgressSelect label="Topic" allLabel="All" value={params.topic ?? undefined} options={topicOptions} onChange={(value) => go({ topic: value ?? null })} /> : null}
        </div>
      </div>
      {parts && activeHere.length ? (
        <p className="prg-bulk">
          <Link className="btn btn--primary btn--sm" href={`${routes.learnTests(parts.board, parts.qualification, parts.subject)}?pick=mistakes${params.topic ? `&topic=${encodeURIComponent(params.topic)}` : ""}#tb-build`}>
            Practise these in a custom test
          </Link>
          <span>Builds a test from these questions&rsquo; topics with the test builder. Nothing starts until you press Start.</span>
        </p>
      ) : null}
      {params.state === "unanswered" ? (
        unanswered.length ? (
          <ul className="prg-mistakes">
            {unanswered.slice(0, limit).map((item) => (
              <UnansweredRow key={item.questionId} item={item} catalog={catalog} />
            ))}
          </ul>
        ) : (
          <EmptyNote title="No unanswered questions in this view" />
        )
      ) : list.length ? (
        <ul className="prg-mistakes">
          {list.slice(0, limit).map((mistake) => (
            <MistakeRow key={mistake.questionId} mistake={mistake} catalog={catalog} access={access} />
          ))}
        </ul>
      ) : (
        <EmptyNote title={summary.mistakes.length ? "No mistakes in this view" : "No mistakes yet"}>
          {summary.mistakes.length
            ? "Try another filter, or All time."
            : "Questions you answer wrongly in MCQ papers, topical questions, mock exams and custom tests will be collected here."}
        </EmptyNote>
      )}
      {(params.state === "unanswered" ? unanswered.length : list.length) > limit ? (
        <button type="button" className="btn btn--neutral btn--sm prg-more" onClick={() => setLimit((n) => n + PAGE)}>
          Show {Math.min(PAGE, (params.state === "unanswered" ? unanswered.length : list.length) - limit)} more
        </button>
      ) : null}
    </Section>
  );
}
