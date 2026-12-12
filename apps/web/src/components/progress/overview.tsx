"use client";

import { learnerSubjectHref } from "@/data/learner";
import type { AccessStateId } from "@/data/pro-sessions";
import { activeDays, CATEGORY_ORDER, chartable, snapshot, weeklyMarks, type TopicProgress } from "@/lib/progress/aggregate";
import type { ProgressCatalog } from "@/lib/progress/catalog";
import { ORIGIN_LABELS } from "@/lib/progress/evidence";
import { learnLinks, practiceLinks, topicLinks } from "@/lib/progress/resources";
import { routes } from "@/lib/routes";
import Link from "next/link";
import { EmptyNote, Section } from "@/components/learner/parts";
import { attemptMarks, type Scope } from "./scope";
import { CategoryTag, dateText, Fact, ImprovingTag, marksText, NOT_ENOUGH, NOT_ENOUGH_DETAIL, ResourceLinks, subjectName } from "./parts";
import { WeekChart } from "./week-chart";

const plural = (n: number, word: string, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;

/** Topics to work on next: lowest share first among topics that need practice, then developing ones. */
export function focusTopics(progress: Scope["progress"], limit: number): TopicProgress[] {
  return progress
    .flatMap((subject) => subject.topics)
    .filter((topic) => topic.category === "needs-practice" || topic.category === "developing")
    .sort((a, b) => (a.category === b.category ? (a.share ?? 0) - (b.share ?? 0) : a.category === "needs-practice" ? -1 : 1) || (b.lastAt ?? 0) - (a.lastAt ?? 0))
    .slice(0, limit);
}

export function FocusList({ topics, catalog, access, headingLevel = 3 }: { topics: readonly TopicProgress[]; catalog: ProgressCatalog; access: AccessStateId; headingLevel?: 3 | 4 }) {
  const H = `h${headingLevel}` as "h3";
  return (
    <ul className="prg-focus">
      {topics.map((topic) => {
        const links = topicLinks(catalog, topic.subjectKey, topic.id, access);
        return (
          <li key={`${topic.subjectKey}|${topic.id}`} className="prg-focus__item">
            <p className="prg-focus__kind">{subjectName(topic.subjectKey)}</p>
            <H className="prg-focus__title">{topic.name}</H>
            <p className="prg-focus__meta">
              <CategoryTag category={topic.category} />
              {topic.improving ? <ImprovingTag /> : null}
              <span>
                {marksText(topic.marks)} · {plural(topic.questions, "question")}
              </span>
            </p>
            <ResourceLinks links={[...practiceLinks(links).slice(0, 2), ...learnLinks(links).slice(0, 1)]} label={`Practise ${topic.name}`} />
          </li>
        );
      })}
    </ul>
  );
}

function CategoryCounts({ counts, improving }: { counts: Record<string, number>; improving: number }) {
  return (
    <ul className="prg-counts">
      {CATEGORY_ORDER.map((category) => (
        <li key={category}>
          <span className="prg-counts__n">{counts[category] ?? 0}</span>
          <CategoryTag category={category} />
        </li>
      ))}
      <li>
        <span className="prg-counts__n">{improving}</span>
        <ImprovingTag />
      </li>
    </ul>
  );
}

export function ProgressOverview({ scope, catalog, access, now, query }: { scope: Scope; catalog: ProgressCatalog; access: AccessStateId; now: number; query: (change: Record<string, string | null>) => string }) {
  const { answers, activity, sittings, progress } = scope;
  const overall = snapshot(answers);
  const marked = answers.filter((a) => a.state === "marked");
  const keyMarks = marked.filter((a) => a.source === "mcq-key");
  const selfMarks = marked.filter((a) => a.source === "self");
  const sum = (list: typeof marked) => ({ earned: list.reduce((n, a) => n + (a.marks ?? 0), 0), available: list.reduce((n, a) => n + a.max, 0), count: list.length });
  const notes = activity.filter((a) => a.kind === "note");
  const decks = activity.filter((a) => a.kind === "flashcards");
  const videos = activity.filter((a) => a.kind === "video");
  const lessons = activity.filter((a) => a.kind === "lesson");
  const know = decks.reduce((n, d) => n + (d.know ?? 0), 0);
  const learning = decks.reduce((n, d) => n + (d.learning ?? 0), 0);
  const days = activeDays(answers, activity);
  const lastAt = Math.max(0, ...answers.map((a) => a.at), ...activity.map((a) => a.at));
  const points = weeklyMarks(answers, now, 8);
  const charts = (["mcq-key", "self"] as const).filter((source) => chartable(points, source));
  const focus = focusTopics(progress, 3);
  const counts = { "needs-practice": 0, developing: 0, stronger: 0, insufficient: 0 };
  for (const subject of progress) for (const category of CATEGORY_ORDER) counts[category] += subject.counts[category];
  const improving = progress.reduce((n, s) => n + s.improvingTopics, 0);

  if (!answers.length && !activity.length) {
    return (
      <Section id="prg-empty" title="Your progress">
        <EmptyNote
          title={scope.from !== null || scope.subjects.length < scope.allSubjects.length ? "Nothing matches these filters" : "No practice yet"}
          action={
            <>
              <Link className="btn btn--primary btn--sm" href={routes.mcq()}>
                Practise multiple-choice
              </Link>
              <Link className="btn btn--neutral btn--sm" href={routes.learnSubjects()}>
                Open My subjects
              </Link>
            </>
          }
        >
          Progress comes from questions you answer and mark: MCQ papers, topical questions, mock exams and custom tests. Notes,
          flashcards and videos you finish are counted too, separately. Nothing here is estimated.
        </EmptyNote>
      </Section>
    );
  }

  return (
    <div className="lstack">
      {/* The essentials first (1B.11G): the two kinds of marking stay apart; everything else is one click away. */}
      <Section id="prg-summary" title="Summary">
        <dl className="prg-key">
          <Fact k="Questions answered and marked" v={overall.questions} sub={overall.pending ? `${plural(overall.pending, "answer")} waiting for your marking` : null} />
          {keyMarks.length ? <Fact k="Marked by the answer key" v={percentText(sum(keyMarks))} sub={`${sum(keyMarks).earned} of ${sum(keyMarks).available} marks`} /> : null}
          {selfMarks.length ? <Fact k="Marked by you (mark scheme)" v={percentText(sum(selfMarks))} sub={`${sum(selfMarks).earned} of ${sum(selfMarks).available} marks`} /> : null}
          {!keyMarks.length || !selfMarks.length ? <Fact k="Assessments submitted" v={sittings.length} /> : null}
          <Fact k="Days with study" v={days} sub={lastAt ? `Last studied ${dateText(lastAt)}` : null} />
        </dl>
        <p className="lsec__more">
          Marks from the answer key and your own marking are kept apart. AI estimates never count. Categories are practice
          categories, not grades or predictions.
        </p>
        <details className="prg-rules prg-breakdown">
          <summary>Full breakdown</summary>
          <div className="prg-groups">
          <div className="prg-group">
            <h3 className="prg-group__title">Answers and marks</h3>
            <dl className="prg-facts">
              <Fact k="Questions answered and marked" v={overall.questions} sub={overall.answers > overall.questions ? `${plural(overall.answers, "answer")} with repeats` : null} />
              {keyMarks.length ? <Fact k="Marked by the answer key" v={`${percentText(sum(keyMarks))}`} sub={`${sum(keyMarks).earned} of ${sum(keyMarks).available} marks`} /> : null}
              {selfMarks.length ? <Fact k="Marked by you (mark scheme)" v={`${percentText(sum(selfMarks))}`} sub={`${sum(selfMarks).earned} of ${sum(selfMarks).available} marks`} /> : null}
              <Fact k="Waiting for your marking" v={overall.pending} sub={overall.pending ? "Not counted until you mark them" : null} />
              <Fact k="Left unanswered" v={overall.unanswered} sub="Never counted as mistakes" />
              {overall.revealed ? <Fact k="Answers revealed (Flash Reveal)" v={overall.revealed} sub="Scored 0, not counted as recall" /> : null}
            </dl>
          </div>
          <div className="prg-group">
            <h3 className="prg-group__title">Completed assessments</h3>
            <dl className="prg-facts">
              <Fact k="Submitted" v={sittings.length} sub={sittingsText(sittings)} />
            </dl>
          </div>
          <div className="prg-group">
            <h3 className="prg-group__title">Resources finished</h3>
            <dl className="prg-facts">
              <Fact k="Notes completed" v={notes.filter((n) => n.complete).length} sub={notes.length ? `${plural(notes.length, "note")} opened` : null} />
              <Fact k="Flashcard rounds finished" v={decks.filter((d) => d.complete).length} />
              <Fact k="Videos watched" v={videos.filter((v) => v.complete).length} />
              {lessons.length ? <Fact k="Course lessons finished" v={lessons.reduce((n, l) => n + l.done, 0)} /> : null}
            </dl>
          </div>
          <div className="prg-group">
            <h3 className="prg-group__title">Study activity</h3>
            <dl className="prg-facts">
              <Fact k="Days with study" v={days} />
              <Fact k="Last studied" v={dateText(lastAt || null)} />
            </dl>
          </div>
          {know + learning ? (
            <div className="prg-group">
              <h3 className="prg-group__title">Your own confidence</h3>
              <dl className="prg-facts">
                <Fact k="Cards you know" v={know} sub="Your rating on flashcards" />
                <Fact k="Cards still learning" v={learning} sub="Your rating on flashcards" />
              </dl>
            </div>
          ) : null}
          </div>
        </details>
      </Section>

      {focus.length ? (
        <Section id="prg-focus" title="Topics to focus on">
          <FocusList topics={focus} catalog={catalog} access={access} />
        </Section>
      ) : null}

      <Section id="prg-topics" title="Topics" action={<Link className="lsec__link" href={query({ view: "topics" })}>Strengths and weaknesses</Link>}>
        <CategoryCounts counts={counts} improving={improving} />
        {progress.length > 1 ? (
          <ul className="prg-subjects">
            {progress.map((subject) => (
              <li key={subject.subjectKey}>
                <Link href={`${learnerSubjectHref(subject.subjectKey)}/progress`} className="prg-subjects__name">
                  {subjectName(subject.subjectKey)}
                </Link>
                <span className="prg-subjects__counts">
                  {subject.counts["needs-practice"]} {subject.counts["needs-practice"] === 1 ? "needs" : "need"} practice · {subject.counts.developing} developing ·{" "}
                  {subject.counts.stronger} stronger · {subject.counts.insufficient} without enough practice yet
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        {counts["needs-practice"] + counts.developing + counts.stronger === 0 ? (
          <p className="lsec__more">
            <b>{NOT_ENOUGH}</b> {NOT_ENOUGH_DETAIL}
          </p>
        ) : null}
      </Section>

      {sittings.length ? (
        <Section id="prg-recent" title="Recent results">
          <ResultList sittings={sittings} answers={answers} limit={5} />
        </Section>
      ) : null}

      <Section id="prg-time" title="Over time">
        {charts.length ? (
          <div className="prg-charts">
            {charts.map((source) => (
              <WeekChart key={source} points={points} source={source} title={source === "mcq-key" ? "Share of marks by week · answer key" : "Share of marks by week · your own marking"} />
            ))}
          </div>
        ) : (
          <p className="prg-note">
            Not enough practice yet to show a trend. A chart appears once two different weeks each have at least 3 marked answers
            from the same kind of marking.
          </p>
        )}
      </Section>
    </div>
  );
}

/** The latest sittings with their marks (My Progress and Home). */
export function ResultList({ sittings, answers, limit }: { sittings: Scope["sittings"]; answers: Scope["answers"]; limit: number }) {
  return (
    <ul className="prg-results">
      {sittings.slice(0, limit).map((sitting) => {
        const marks = attemptMarks(answers, sitting.id);
        return (
          <li key={sitting.id} className="prg-results__item">
            <p className="prg-results__kind">
              {ORIGIN_LABELS[sitting.origin]} · {subjectName(sitting.subjectKey)} · {dateText(sitting.at)}
            </p>
            {sitting.href ? (
              <Link className="prg-results__title" href={sitting.href}>
                {sitting.title}
              </Link>
            ) : (
              <p className="prg-results__title">{sitting.title}</p>
            )}
            <p className="prg-results__meta">
              {marks.count ? marksText(marks) : "No marked answers in this view"}
              {marks.sources.size > 1 ? " · answer key and your own marking" : marks.sources.has("self") ? " · your own marking" : marks.count ? " · answer key" : ""}
              {marks.pending ? ` · ${plural(marks.pending, "answer")} to mark` : ""}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

function percentText(marks: { earned: number; available: number }): string {
  return marks.available ? `${Math.round((marks.earned / marks.available) * 100)}%` : "–";
}

const SITTING_WORDS: Readonly<Record<string, [string, string]>> = {
  "mcq-practice": ["MCQ practice attempt", "MCQ practice attempts"],
  "mcq-exam": ["MCQ exam", "MCQ exams"],
  mock: ["mock exam", "mock exams"],
  custom: ["custom test", "custom tests"],
  retry: ["practice retry", "practice retries"],
  topical: ["topical set", "topical sets"],
  paper: ["past paper", "past papers"],
};

function sittingsText(sittings: Scope["sittings"]): string | null {
  if (!sittings.length) return null;
  const by = new Map<string, number>();
  for (const sitting of sittings) by.set(sitting.origin, (by.get(sitting.origin) ?? 0) + 1);
  return [...by.entries()].map(([origin, n]) => `${n} ${SITTING_WORDS[origin]![n === 1 ? 0 : 1]}`).join(", ");
}
