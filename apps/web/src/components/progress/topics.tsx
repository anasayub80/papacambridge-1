"use client";

import { learnerSubjectHref } from "@/data/learner";
import type { AccessStateId } from "@/data/pro-sessions";
import { CATEGORY_LABELS, type SubtopicProgress, type TopicProgress } from "@/lib/progress/aggregate";
import type { ProgressCatalog } from "@/lib/progress/catalog";
import { SORTS, TOPIC_FILTERS, type ProgressParams, type TopicFilter, type TopicSort } from "@/lib/progress/filters";
import { learnLinks, practiceLinks, topicLinks } from "@/lib/progress/resources";
import Link from "next/link";
import { EmptyNote, Section } from "@/components/learner/parts";
import type { Scope } from "./scope";
import { CategoryTag, dateText, ImprovingTag, marksText, NOT_ENOUGH, NOT_ENOUGH_DETAIL, ProgressSelect, ResourceLinks, sourcesText, subjectName } from "./parts";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function matches(topic: TopicProgress, filter: TopicFilter | null): boolean {
  if (!filter) return true;
  if (filter === "improving") return topic.improving;
  return topic.category === filter;
}

/** Insufficient evidence always sorts after categorised topics, whatever the order. */
export function sortTopics(topics: readonly TopicProgress[], sort: TopicSort): TopicProgress[] {
  const rated = (t: TopicProgress) => (t.category === "insufficient" ? 1 : 0);
  return [...topics].sort((a, b) => {
    if (sort === "syllabus") return a.subjectKey.localeCompare(b.subjectKey) || a.order - b.order;
    if (sort === "recent") return (b.lastAt ?? 0) - (a.lastAt ?? 0) || a.order - b.order;
    const byRated = rated(a) - rated(b);
    if (byRated) return byRated;
    const diff = (a.share ?? 0) - (b.share ?? 0);
    return (sort === "weakest" ? diff : -diff) || a.order - b.order;
  });
}

function SubtopicList({ subtopics }: { subtopics: readonly SubtopicProgress[] }) {
  const practised = subtopics.filter((sub) => sub.answers || sub.pending || sub.unanswered);
  if (!practised.length) return null;
  return (
    <details className="prg-subs">
      <summary>
        Subtopics <span className="prg-subs__n">({practised.length} practised)</span>
      </summary>
      <ul>
        {practised.map((sub) => (
          <li key={sub.id}>
            <span className="prg-subs__name">{sub.name}</span>
            <CategoryTag category={sub.category} />
            <span className="prg-subs__meta">
              {sub.questions ? `${marksText(sub.marks)} · ${plural(sub.questions, "question")}` : "No marked answers"}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}

function TopicRow({ topic, catalog, access, mistakesHref }: { topic: TopicProgress; catalog: ProgressCatalog; access: AccessStateId; mistakesHref: string | null }) {
  const links = topicLinks(catalog, topic.subjectKey, topic.id, access);
  const sources = sourcesText(topic);
  return (
    <li className="prg-topic">
      <div className="prg-topic__main">
        <p className="prg-topic__kind">
          {subjectName(topic.subjectKey)} · Topic {topic.order}
        </p>
        <h3 className="prg-topic__name">{topic.name}</h3>
        <p className="prg-topic__tags">
          <CategoryTag category={topic.category} />
          {topic.improving ? <ImprovingTag /> : null}
        </p>
        <dl className="prg-topic__facts">
          <div>
            <dt>Marks</dt>
            <dd>{topic.questions ? marksText(topic.marks) : "None yet"}</dd>
          </div>
          <div>
            <dt>Questions</dt>
            <dd>
              {topic.questions}
              {topic.answers > topic.questions ? ` (${plural(topic.answers, "answer")})` : ""}
            </dd>
          </div>
          <div>
            <dt>Marked by</dt>
            <dd>{sources ? sources.replace(/^Marked by /, "") : "–"}</dd>
          </div>
          <div>
            <dt>Last practised</dt>
            <dd>{dateText(topic.lastAt)}</dd>
          </div>
        </dl>
        {topic.category === "insufficient" && topic.questions > 0 ? (
          <p className="prg-topic__note">
            {NOT_ENOUGH} {plural(topic.questions, "question")} marked so far; a category needs 3.
          </p>
        ) : null}
        {topic.pending || topic.revealed || topic.unanswered ? (
          <p className="prg-topic__note">
            {[
              topic.pending ? `${plural(topic.pending, "answer")} waiting for your marking (not counted)` : null,
              topic.revealed ? `${plural(topic.revealed, "answer")} revealed with Flash Reveal (scored 0)` : null,
              topic.unanswered ? `${plural(topic.unanswered, "question")} left unanswered (not counted)` : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        ) : null}
        <SubtopicList subtopics={topic.subtopics} />
      </div>
      <div className="prg-topic__actions">
        <ResourceLinks links={[...practiceLinks(links).slice(0, 2), ...learnLinks(links).slice(0, 2)]} max={4} label={`Study ${topic.name}`} />
        {mistakesHref ? (
          <Link className="prg-topic__mistakes" href={mistakesHref}>
            Mistakes in this topic
          </Link>
        ) : null}
      </div>
    </li>
  );
}

export function StrengthsWeaknesses({
  scope,
  catalog,
  access,
  params,
  query,
  go,
  activeMistakeTopics,
}: {
  scope: Scope;
  catalog: ProgressCatalog;
  access: AccessStateId;
  params: ProgressParams;
  query: (change: Record<string, string | null>) => string;
  go: (change: Record<string, string | null>) => void;
  /** "subjectKey|topicId" of topics with mistakes to work on. */
  activeMistakeTopics: ReadonlySet<string>;
}) {
  const all = scope.progress.flatMap((subject) => subject.topics);
  const practised = all.filter((topic) => topic.answers || topic.pending || topic.unanswered);
  const counts = new Map<TopicFilter, number>(TOPIC_FILTERS.map((f) => [f.value, all.filter((t) => matches(t, f.value)).length]));
  const listed = sortTopics(
    all.filter((topic) => matches(topic, params.category)),
    params.sort,
  );
  // "All" lists practised topics; unpractised ones fold into one disclosure so the list stays readable.
  const shown = params.category ? listed : listed.filter((topic) => practised.includes(topic));
  const unpractised = params.category ? [] : listed.filter((topic) => !practised.includes(topic));
  const otherVersion = scope.progress.reduce((n, s) => n + s.otherVersion, 0);

  return (
    <Section id="prg-sw" title="Strengths and weaknesses">
      <p className="lsec__lede">
        Each topic&rsquo;s category comes from your latest marked answer to each question in it: below 50% of the marks is{" "}
        <b>{CATEGORY_LABELS["needs-practice"]}</b>, 50–74% <b>{CATEGORY_LABELS.developing}</b>, 75% or more <b>{CATEGORY_LABELS.stronger}</b>. {NOT_ENOUGH_DETAIL}{" "}
        These are practice categories, not grades or predictions.
      </p>
      <div className="prg-tools">
        <div className="prg-pills" role="group" aria-label="Show topics">
          <Link className="pill-link" href={query({ category: null })} aria-current={!params.category ? "page" : undefined}>
            All <span className="count">{all.length}</span>
          </Link>
          {TOPIC_FILTERS.map((filter) => (
            <Link key={filter.value} className="pill-link" href={query({ category: filter.value })} aria-current={params.category === filter.value ? "page" : undefined}>
              {filter.label} <span className="count">{counts.get(filter.value)}</span>
            </Link>
          ))}
        </div>
        <ProgressSelect
          label="Sort"
          allLabel={SORTS[0]!.label}
          value={params.sort === "weakest" ? undefined : params.sort}
          options={SORTS.filter((sort) => sort.value !== "weakest")}
          onChange={(value) => go({ sort: value ?? null })}
        />
      </div>
      {otherVersion ? (
        <p className="prg-note">
          {plural(otherVersion, "answer")} recorded against another version of a syllabus {otherVersion === 1 ? "is" : "are"} not combined with this one.
        </p>
      ) : null}
      {shown.length ? (
        <ul className="prg-topics">
          {shown.map((topic) => (
            <TopicRow
              key={`${topic.subjectKey}|${topic.id}`}
              topic={topic}
              catalog={catalog}
              access={access}
              mistakesHref={activeMistakeTopics.has(`${topic.subjectKey}|${topic.id}`) ? query({ view: "mistakes", subject: topic.subjectKey, topic: topic.id, category: null }) : null}
            />
          ))}
        </ul>
      ) : (
        <EmptyNote title={params.category ? `No topics are ${(TOPIC_FILTERS.find((f) => f.value === params.category)?.label ?? "").toLowerCase()} in this view` : "No topics practised in this view"}>
          {params.category === "improving"
            ? "A topic shows as improving once your newer attempts in it score clearly higher than your earlier ones, with at least 3 answers in each, marked the same way."
            : "Answer and mark questions in your subjects and their topics appear here."}
        </EmptyNote>
      )}
      {unpractised.length ? (
        <details className="prg-unpractised">
          <summary>{plural(unpractised.length, "topic")} not practised yet</summary>
          <ul>
            {unpractised.map((topic) => (
              <li key={`${topic.subjectKey}|${topic.id}`}>
                <Link href={`${learnerSubjectHref(topic.subjectKey)}/topics/${topic.slug}`}>{topic.name}</Link>
                <span>{subjectName(topic.subjectKey)}</span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </Section>
  );
}
