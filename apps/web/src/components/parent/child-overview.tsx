"use client";

import type { ChildLink, ChildRecord, ShareCategory } from "@/data/parent/model";
import Link from "next/link";
import { Notices } from "./entry-screens";
import { childPageHref, portalTitle, PORTAL_NAME, resultHref, subjectHref } from "./nav-config";
import {
  attentionTopics,
  changeFromEarlier,
  courseText,
  latestMock,
  markedText,
  mixText,
  recentActivity,
  recentResults,
  scoreText,
  subjectView,
  summarySentence,
  topicView,
  weekDays,
  type TopicView,
} from "./overview-model";
import { useParentUi } from "./parent-context";
import { CategoryBar, CategoryTag, DataSection, FinishedNotShared, longDay, NotShared, PageHead, PracticeNote, SampleTag, SectionSkeleton, usePortalTitle, weekdayName, weekdayShort, whenLong, whenText } from "./parts";
import { ACTIVITY_SOURCE, hiddenFinishedSources } from "./sharing";

type Hidden = ReadonlySet<ShareCategory>;

/** S22: one non-disclosing state for an ended, unknown or another guardian's link (1D.1 §5, fail closed). */
export function NotAvailable() {
  usePortalTitle(portalTitle("Not available"));
  return (
    <div className="gd-center">
      <PageHead
        eyebrow={PORTAL_NAME}
        title="This isn’t available"
        lede="There’s no child information at this address for your account. The link may have ended, or the address may be wrong."
      >
        <p className="gd-head__cta">
          <Link className="btn btn--primary" href="/parent">
            Go to your children
          </Link>
        </p>
      </PageHead>
    </div>
  );
}

/** The child's header while their link is being read: same height as the real one. */
export function ChildHeadSkeleton() {
  return (
    <div className="gd-head" aria-hidden="true">
      <span className="gd-skel__line pc-shimmer" style={{ width: 120, height: 14 }} />
      <span className="gd-skel__line pc-shimmer" style={{ width: 200, height: 32, marginTop: 10 }} />
    </div>
  );
}

const sourceMarks = (label: string, marks?: { earned: number; available: number; questions: number }) =>
  marks ? `${label}: ${marks.earned} of ${marks.available} marks, ${marks.questions} ${marks.questions === 1 ? "question" : "questions"}` : null;

function TopicEvidenceText({ topic }: { topic: TopicView }) {
  if (!topic.questions) return <>No practice yet</>;
  return <>{[sourceMarks("Answer key", topic.answerKey), sourceMarks("Self-marked", topic.selfMarked)].filter(Boolean).join(" · ")}</>;
}

/** Key figures: days with study this week, practice marked this week, latest mock (the 1B.9 strip). */
function WeekFigures({ record, hidden, name }: { record: ChildRecord; hidden: Hidden; name: string }) {
  const days = weekDays(record);
  const studied = days.filter((day) => day.studied);
  const mock = latestMock(record);
  const total = record.marked.answerKey + record.marked.selfMarked;
  const sentence = summarySentence(record, hidden);
  const notShared = (
    <>
      <span className="gd-fact__v gd-fact__v--ns">Not shared</span>
      <span className="gd-fact__note">{name} chooses what to share with you</span>
    </>
  );
  return (
    <>
      {sentence ? <p className="gd-sentence">{sentence}</p> : null}
      <dl className="gd-key">
        <div className="gd-fact">
          <dt>Days with study</dt>
          <dd>
            {hidden.has("days") ? (
              notShared
            ) : (
              <>
                <span className="gd-fact__v">{studied.length}</span>
                <span className="gd-fact__sub">of 7 days</span>
                <span className="gd-week" aria-hidden="true">
                  {days.map((day) => (
                    <span key={day.date} className="gd-week__day" data-studied={day.studied || undefined}>
                      <span className="gd-week__dot" />
                      <span className="gd-week__label">{weekdayShort(day.date).slice(0, 1)}</span>
                    </span>
                  ))}
                </span>
                <span className="sr-only">{studied.length ? `Studied on ${studied.map((day) => weekdayName(day.date)).join(", ")}.` : "No study this week."}</span>
              </>
            )}
          </dd>
        </div>
        <div className="gd-fact">
          <dt>Practice marked</dt>
          <dd>
            {hidden.has("practice") ? (
              notShared
            ) : (
              <>
                <span className="gd-fact__v">{total}</span>
                <span className="gd-fact__sub">{total === 1 ? "question" : "questions"}</span>
                <span className="gd-fact__note">
                  {record.marked.answerKey} by answer key · {record.marked.selfMarked} self-marked
                </span>
              </>
            )}
          </dd>
        </div>
        <div className="gd-fact">
          <dt>Latest mock</dt>
          <dd>
            {hidden.has("results") ? (
              notShared
            ) : mock ? (
              <>
                <span className="gd-fact__v">{mock.answerKey ? scoreText(mock.answerKey) : mock.selfMarked ? scoreText(mock.selfMarked) : "Not marked"}</span>
                <span className="gd-fact__note">
                  {mock.subject} {mock.code} {mock.title} · {mock.answerKey ? "answer key" : "self-marked"} · {whenText(mock)}
                </span>
              </>
            ) : (
              <span className="gd-fact__note">No mocks taken yet</span>
            )}
          </dd>
        </div>
      </dl>
      <p className="gd-caption">
        Week of {longDay(record.week.start)}. <SampleTag />
      </p>
    </>
  );
}

function Subjects({ linkId, record, hidden }: { linkId: string; record: ChildRecord; hidden: Hidden }) {
  const practice = !hidden.has("practice");
  return (
    <ul className="gd-rows">
      {record.subjects.map((subject) => {
        const view = subjectView(subject);
        const marked = markedText(view);
        const meta = [
          practice ? (marked ? `Questions marked: ${marked}` : "No questions marked yet") : "Practice not shared",
          hidden.has("completion") ? "Course progress not shared" : view.course ? `Course: ${courseText(view.course)}` : null,
        ]
          .filter(Boolean)
          .join(" · ");
        return (
          <li key={subject.code} className="gd-subj">
            <div className="gd-subj__top">
              <h3 className="gd-subj__name">
                <Link className="gd-subj__link" href={subjectHref(linkId, subject)}>
                  {subject.name} <span className="gd-subj__code">{subject.code}</span>
                </Link>
              </h3>
              {practice ? <CategoryBar mix={view.mix} /> : null}
            </div>
            {practice ? <p className="gd-subj__mix">{mixText(view.mix)}</p> : null}
            <p className="gd-subj__meta">{meta}</p>
            {practice ? (
              <details className="gd-topics">
                <summary>
                  {view.topics} {view.topics === 1 ? "topic" : "topics"}
                  <span className="sr-only"> in {subject.name}</span>
                </summary>
                <ul className="gd-topics__list">
                  {subject.topics.map((topic) => {
                    const item = topicView(topic, subject);
                    return (
                      <li key={topic.name} className="gd-topic">
                        <span className="gd-topic__name">{topic.name}</span>
                        <CategoryTag category={item.category} />
                        <span className="gd-topic__ev">
                          <TopicEvidenceText topic={item} />
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </details>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

function Attention({ record }: { record: ChildRecord }) {
  const topics = attentionTopics(record);
  if (!topics.length) return <p className="gd-empty">Nothing to flag: no topic with enough practice is in Needs practice.</p>;
  return (
    <ul className="gd-rows">
      {topics.map((topic) => (
        <li key={`${topic.code}-${topic.name}`} className="gd-att">
          <div className="gd-att__top">
            <h3 className="gd-att__name">{topic.name}</h3>
            <CategoryTag category={topic.category} />
          </div>
          <p className="gd-att__meta">
            {topic.subject} {topic.code} · <TopicEvidenceText topic={topic} />
          </p>
        </li>
      ))}
    </ul>
  );
}

function Results({ linkId, record }: { linkId: string; record: ChildRecord }) {
  const results = recentResults(record);
  if (!results.length) return <p className="gd-empty">No mocks or tests taken yet.</p>;
  return (
    <ul className="gd-rows">
      {results.map((result) => {
        const change = changeFromEarlier(result, record.results);
        return (
          <li key={result.id} className="gd-res">
            <div className="gd-res__top">
              <h3 className="gd-res__name">
                <Link className="gd-res__link" href={resultHref(linkId, result.id)}>
                  {result.subject} {result.code} · {result.title}
                </Link>
              </h3>
              <span className="gd-res__day">{whenText(result)}</span>
            </div>
            <p className="gd-res__scores">
              <span className="tag">{result.timed ? "Timed" : "Untimed"}</span>
              {result.answerKey ? (
                <span>
                  Answer key: <b>{scoreText(result.answerKey)}</b>
                </span>
              ) : null}
              {result.selfMarked ? (
                <span>
                  Self-marked: <b>{scoreText(result.selfMarked)}</b>
                </span>
              ) : null}
            </p>
            {change ? (
              <p className="gd-res__change">
                {change.delta === 0 ? "The same as" : change.delta > 0 ? `Up ${change.delta} ${change.delta === 1 ? "mark" : "marks"} from` : `${-change.delta} ${change.delta === -1 ? "mark" : "marks"} fewer than`} the
                earlier attempt of this mock ({change.from.earned} of {change.from.available}, {change.source}, {whenText(change)})
              </p>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

/** Recently finished items: only the kinds whose own category is shared; the rest say "not shared" (owner decision, 18 Dec 2026). */
function Activity({ record, hidden, name }: { record: ChildRecord; hidden: Hidden; name: string }) {
  const days = recentActivity(record);
  const sources = hiddenFinishedSources(hidden);
  const notShared = <FinishedNotShared name={name} sources={sources} />;
  if (sources.length === new Set(Object.values(ACTIVITY_SOURCE)).size) return notShared;
  if (!days.length) {
    return (
      <>
        <p className="gd-empty">{sources.length ? `Nothing finished yet in what ${name} shares with you.` : "Nothing finished yet."}</p>
        {notShared}
      </>
    );
  }
  return (
    <>
      <ul className="gd-days">
        {days.map((day) => (
          <li key={day.day} className="gd-day">
            <h3 className="gd-day__date">{whenLong(day)}</h3>
            <ul className="gd-day__items">
              {day.items.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      {notShared}
    </>
  );
}

/** Words a parent may not know, explained once (1D.1 §12), behind a disclosure. */
function AboutFigures() {
  return (
    <details className="gd-more">
      <summary>About these figures</summary>
      <dl className="gd-about">
        <div>
          <dt>Answer key</dt>
          <dd>Marked automatically against the correct answers, for example multiple-choice questions.</dd>
        </div>
        <div>
          <dt>Self-marked</dt>
          <dd>Your child marked their own answer against the mark scheme. These marks are always shown apart from answer-key marks.</dd>
        </div>
        <div>
          <dt>Topic words</dt>
          <dd>
            The same words your child sees. Needs practice: under half the marks. Developing: half to three quarters. Stronger: three quarters or more. Not enough practice yet: fewer than three questions
            marked. They describe practice, never a grade or a prediction.
          </dd>
        </div>
        <div>
          <dt>What isn’t here</dt>
          <dd>Answers, notes, study assistant conversations, their study plan and purchases stay with your child. Study is shown by day, never by time of day or how long.</dd>
        </div>
      </dl>
    </details>
  );
}

function Overview({ link, record, hidden }: { link: ChildLink; record: ChildRecord | null; hidden: Hidden }) {
  const { view } = useParentUi();
  return (
    <div className="gd-overview">
      <Notices />
      <PageHead
        eyebrow={`${link.board} · ${link.level}`}
        title={link.name}
        tags={<SampleTag />}
        lede={link.subjects.length ? link.subjects.map((subject) => `${subject.name} ${subject.code}`).join(" · ") : "No subjects added yet"}
      >
        <p className="gd-head__links">
          <Link href={childPageHref(link.id, "access")}>What you can see</Link>
        </p>
      </PageHead>
      {record ? (
        <>
          <DataSection id="gd-week" title="This week" skeletonRows={2}>
            {() => <WeekFigures record={record} hidden={hidden} name={link.name} />}
          </DataSection>
          <div className="gd-grid">
            <DataSection id="gd-subjects" title="Subjects" failsInPreview>
              {() => <Subjects linkId={link.id} record={record} hidden={hidden} />}
            </DataSection>
            <DataSection id="gd-attention" title="May need attention" skeletonRows={2}>
              {() => (hidden.has("practice") ? <NotShared name={link.name} what="Practice" /> : <Attention record={record} />)}
            </DataSection>
          </div>
          <DataSection id="gd-results" title="Recent results" failsInPreview>
            {() => (hidden.has("results") ? <NotShared name={link.name} what="Results" /> : <Results linkId={link.id} record={record} />)}
          </DataSection>
          <DataSection id="gd-activity" title="Recent activity">
            {() => (hidden.has("finished") ? <NotShared name={link.name} what="What they finished" /> : <Activity record={record} hidden={hidden} name={link.name} />)}
          </DataSection>
          <AboutFigures />
        </>
      ) : (
        <>
          <DataSection id="gd-week" title="This week" skeletonRows={1}>
            {() =>
              hidden.has("days") ? (
                <NotShared name={link.name} what="Study days" />
              ) : (
                <div className="state gd-nostudy">
                  <p className="state__title">No study recorded yet</p>
                  <p>When {link.name} practises on PapaCambridge, you’ll see the days they studied, how each topic is going and their results here.</p>
                </div>
              )
            }
          </DataSection>
          <DataSection id="gd-subjects" title="Subjects" skeletonRows={2}>
            {() =>
              link.subjects.length ? (
                <ul className="gd-rows">
                  {link.subjects.map((subject) => (
                    <li key={subject.code} className="gd-subj">
                      <h3 className="gd-subj__name">
                        <Link className="gd-subj__link" href={subjectHref(link.id, subject)}>
                          {subject.name} <span className="gd-subj__code">{subject.code}</span>
                        </Link>
                      </h3>
                      <p className="gd-subj__meta">{hidden.has("practice") ? "Practice not shared" : "No practice yet"}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="gd-empty">{link.name} hasn’t added any subjects yet.</p>
              )
            }
          </DataSection>
        </>
      )}
      <PracticeNote>{view.note ? <span className="gd-note__sample">{view.note}</span> : null}</PracticeNote>
    </div>
  );
}

/** S7: one child's overview, in the approved order (1D.1 §8). Upcoming exams are absent: no approved timetable (G23). */
export function ChildOverview({ linkId }: { linkId: string }) {
  const { childAccess } = useParentUi();
  const access = childAccess(linkId);
  const name = access.status === "ready" ? access.link.name : null;
  usePortalTitle(name ? portalTitle("Overview", name) : null);
  if (access.status === "unavailable") return <NotAvailable />;
  if (access.status === "loading") {
    return (
      <div className="gd-overview" aria-busy="true">
        <ChildHeadSkeleton />
        <SectionSkeleton rows={3} label="the overview" />
      </div>
    );
  }
  return <Overview link={access.link} record={access.record} hidden={access.hidden} />;
}
