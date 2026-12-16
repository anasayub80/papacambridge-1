"use client";

import type { ChildLink, ChildRecord, ChildSubject, ShareCategory, SubjectRecord } from "@/data/parent/model";
import { MIN_QUESTIONS } from "@/lib/progress/aggregate";
import { useRadioGroup } from "@papacambridge/ui";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { ChildHeadSkeleton, NotAvailable } from "./child-overview";
import { childHref, portalTitle, subjectHref, subjectSegment } from "./nav-config";
import {
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  markedText,
  mixText,
  notesText,
  progressSummary,
  subjectView,
  topicsAcross,
  videosText,
  type Category,
  type SubjectView,
  type TopicView,
} from "./overview-model";
import { useParentUi } from "./parent-context";
import { CategoryBar, CategoryTag, CourseMeter, DataSection, NotShared, PageHead, PracticeNote, SampleTag, SectionSkeleton, usePortalTitle } from "./parts";

/*
 * Progress (S8) and one subject (S9), Phase 1D.4. Every figure comes from the one derivation model
 * (overview-model.ts), so the overview, Progress, a subject and Activity agree; the record is already
 * scoped to what the student shares with this guardian (G21), and a category they keep to themselves
 * reads "Not shared", never a zero, an empty bar or a filter. No overall score, grade, prediction,
 * ranking or trend; practice categories are evidence, never grades (1D.1 §5).
 */

type Hidden = ReadonlySet<ShareCategory>;

const sourceMarks = (label: string, marks?: { earned: number; available: number; questions: number }) =>
  marks ? `${label}: ${marks.earned} of ${marks.available} marks, ${marks.questions} ${marks.questions === 1 ? "question" : "questions"}` : null;

/** A topic's evidence by marking source, never added together; or why there is no category yet. */
function topicEvidence(topic: TopicView): string {
  if (!topic.questions) return "No practice yet";
  return [sourceMarks("Answer key", topic.answerKey), sourceMarks("Self-marked", topic.selfMarked)].filter(Boolean).join(" · ");
}

/** The child's eyebrow and page loading or "not available" handling, shared by Progress and a subject. */
function useChild(linkId: string, title: (name: string) => string) {
  const { childAccess } = useParentUi();
  const access = childAccess(linkId);
  usePortalTitle(access.status === "ready" ? title(access.link.name) : null);
  return access;
}

function Loading({ label }: { label: string }) {
  return (
    <div className="gd-progress" aria-busy="true">
      <ChildHeadSkeleton />
      <SectionSkeleton rows={3} label={label} />
    </div>
  );
}

/** A linked child with no subjects chosen yet: always-shown information, so never "not shared". */
function NoSubjects({ name }: { name: string }) {
  return (
    <div className="state gd-nostudy">
      <p className="state__title">No subjects yet</p>
      <p>{name} hasn’t added any subjects to their account. When they do, each subject’s progress shows here.</p>
    </div>
  );
}

/** Linked, with subjects, but nothing recorded yet: no zeros or empty bars. */
function NoStudyYet({ name }: { name: string }) {
  return (
    <div className="state gd-nostudy">
      <p className="state__title">No practice recorded yet</p>
      <p>When {name} practises on PapaCambridge, you’ll see how each topic is going here, in the same words they see.</p>
    </div>
  );
}

/** Words a parent may not know, explained once (1D.1 §12). */
function AboutProgress({ name }: { name: string }) {
  return (
    <details className="gd-more">
      <summary>About these figures</summary>
      <dl className="gd-about">
        <div>
          <dt>Topic words</dt>
          <dd>
            The same words {name} sees. Needs practice: under half the marks. Developing: half to three quarters. Stronger: three quarters or more. They describe practice on
            PapaCambridge, never a grade, a prediction or mastery.
          </dd>
        </div>
        <div>
          <dt>Not enough practice yet</dt>
          <dd>Fewer than three questions marked in a topic. That is too little to say how it is going, so no category is given, however the answers went.</dd>
        </div>
        <div>
          <dt>Questions marked</dt>
          <dd>
            Multiple-choice and written practice questions, each counted once. Mocks and practice tests are results, shown apart.
          </dd>
        </div>
        <div>
          <dt>Answer key and self-marked</dt>
          <dd>
            Answer key: marked automatically against the correct answers. Self-marked: {name} marked their own answer against the mark scheme. The two are always shown apart, never added
            together.
          </dd>
        </div>
        <div>
          <dt>Courses, videos and notes</dt>
          <dd>
            A lesson or video counts as watched once most of it has played; a topic note once every section is read. A percentage shows only when the number of lessons is known.
            Watching or reading shows effort, not mastery.
          </dd>
        </div>
      </dl>
    </details>
  );
}

/* ---------- Progress (S8) ---------- */

function PracticeSoFar({ record, name, hidden }: { record: ChildRecord; name: string; hidden: Hidden }) {
  if (hidden.has("practice")) return <NotShared name={name} what="Practice" />;
  const summary = progressSummary(record);
  const marked = markedText(summary);
  return (
    <>
      <p className="gd-sentence">
        {summary.attention ? `${summary.attention} ${summary.attention === 1 ? "topic" : "topics"} may need practice.` : "No topic with enough practice is in Needs practice."}
      </p>
      <dl className="gd-key gd-key--mix">
        <div className="gd-fact">
          <dt>Topics</dt>
          <dd>
            <span className="gd-fact__v">{summary.topics}</span>
            <span className="gd-fact__sub">across {summary.subjects} {summary.subjects === 1 ? "subject" : "subjects"}</span>
            {summary.mix.length ? <CategoryBar mix={summary.mix} /> : null}
            <span className="gd-fact__note">{mixText(summary.mix)}</span>
          </dd>
        </div>
        <div className="gd-fact">
          <dt>Questions marked so far</dt>
          <dd>
            {marked ? (
              <>
                <span className="gd-fact__v">{summary.answerKey + summary.selfMarked}</span>
                <span className="gd-fact__sub">{summary.answerKey + summary.selfMarked === 1 ? "question" : "questions"}</span>
                <span className="gd-fact__note">{summary.answerKey} by answer key · {summary.selfMarked} self-marked</span>
              </>
            ) : (
              <span className="gd-fact__note">No questions marked yet</span>
            )}
          </dd>
        </div>
        <div className="gd-fact">
          <dt>May need practice</dt>
          <dd>
            <span className="gd-fact__v">{summary.attention}</span>
            <span className="gd-fact__sub">{summary.attention === 1 ? "topic" : "topics"}</span>
            <span className="gd-fact__note">In Needs practice, with at least three questions marked</span>
          </dd>
        </div>
      </dl>
      <p className="gd-caption">
        {topicsAcross(summary)}, from everything marked so far. <SampleTag />
      </p>
    </>
  );
}

function SubjectRow({ linkId, subject, hidden }: { linkId: string; subject: SubjectRecord; hidden: Hidden }) {
  const view = subjectView(subject);
  const practice = !hidden.has("practice");
  const marked = markedText(view);
  return (
    <li className="gd-prow">
      <div className="gd-prow__top">
        <h3 className="gd-prow__name">
          <Link className="gd-prow__link" href={subjectHref(linkId, subject)}>
            {subject.name} <span className="gd-subj__code">{subject.code}</span>
          </Link>
        </h3>
        {practice && view.mix.length ? <CategoryBar mix={view.mix} /> : null}
      </div>
      {practice ? (
        <>
          {view.mix.length ? <p className="gd-subj__mix">{mixText(view.mix)}</p> : null}
          <p className="gd-subj__meta">{marked ? `Questions marked: ${marked}` : "No questions marked yet"}</p>
          {view.attention.length ? (
            <p className="gd-prow__att">
              <b>May need practice:</b> {view.attention.map((topic) => topic.name).join(", ")}
            </p>
          ) : null}
        </>
      ) : (
        <p className="gd-subj__meta">Practice not shared</p>
      )}
      {hidden.has("completion") ? (
        <p className="gd-subj__meta">Course progress not shared</p>
      ) : view.course ? (
        <p className="gd-prow__course">
          <span className="gd-prow__k">Course</span> <CourseMeter course={view.course} />
        </p>
      ) : null}
      <span className="gd-kid__open gd-prow__open" aria-hidden="true">
        Topics
        <ArrowRight width={18} height={18} strokeWidth={2} />
      </span>
    </li>
  );
}

function Subjects({ linkId, record, hidden, name }: { linkId: string; record: ChildRecord; hidden: Hidden; name: string }) {
  return (
    <ul className="gd-prows" aria-label={`${name}’s subjects`}>
      {record.subjects.map((subject) => (
        <SubjectRow key={subject.code} linkId={linkId} subject={subject} hidden={hidden} />
      ))}
    </ul>
  );
}

/** Course lessons, topic videos and topic notes per subject (the "completion" category). */
function Completion({ subjects, name, hidden }: { subjects: readonly SubjectRecord[]; name: string; hidden: Hidden }) {
  if (hidden.has("completion")) return <NotShared name={name} what="Course progress" />;
  return (
    <ul className="gd-rows">
      {subjects.map((subject) => {
        const view = subjectView(subject);
        return (
          <li key={subject.code} className="gd-done">
            <h3 className="gd-done__name">
              {subject.name} <span className="gd-subj__code">{subject.code}</span>
            </h3>
            <dl className="gd-done__facts">
              <div>
                <dt>Course</dt>
                <dd>{view.course ? <CourseMeter course={view.course} /> : "Not following a course"}</dd>
              </div>
              <div>
                <dt>Topic videos</dt>
                <dd>{videosText(view.resources?.videosWatched ?? 0)}</dd>
              </div>
              <div>
                <dt>Topic notes</dt>
                <dd>{notesText(view.resources?.notesCompleted ?? 0)}</dd>
              </div>
            </dl>
          </li>
        );
      })}
    </ul>
  );
}

function Progress({ link, record, hidden }: { link: ChildLink; record: ChildRecord | null; hidden: Hidden }) {
  const { view } = useParentUi();
  return (
    <div className="gd-progress">
      <PageHead
        eyebrow={`${link.name} · ${link.board} · ${link.level}`}
        title="Progress"
        tags={<SampleTag />}
        lede={`How practice is going in each subject, in the same words ${link.name} sees. It describes practice on PapaCambridge, never a grade.`}
      />
      {link.subjects.length === 0 ? (
        <DataSection id="gd-psubjects" title="Subjects" skeletonRows={1}>
          {() => <NoSubjects name={link.name} />}
        </DataSection>
      ) : record ? (
        <>
          <DataSection id="gd-psofar" title="Practice so far" skeletonRows={2}>
            {() => <PracticeSoFar record={record} name={link.name} hidden={hidden} />}
          </DataSection>
          <DataSection id="gd-psubjects" title="Subjects" failsInPreview>
            {() => <Subjects linkId={link.id} record={record} hidden={hidden} name={link.name} />}
          </DataSection>
          <DataSection id="gd-pdone" title="Courses, videos and notes" skeletonRows={2}>
            {() => <Completion subjects={record.subjects} name={link.name} hidden={hidden} />}
          </DataSection>
          <AboutProgress name={link.name} />
        </>
      ) : (
        <DataSection id="gd-psubjects" title="Subjects" skeletonRows={2}>
          {() => (
            <>
              {hidden.has("practice") ? <NotShared name={link.name} what="Practice" /> : <NoStudyYet name={link.name} />}
              <ul className="gd-prows gd-prows--plain" aria-label={`${link.name}’s subjects`}>
                {link.subjects.map((subject) => (
                  <li key={subject.code} className="gd-prow">
                    <h3 className="gd-prow__name">
                      <Link className="gd-prow__link" href={subjectHref(link.id, subject)}>
                        {subject.name} <span className="gd-subj__code">{subject.code}</span>
                      </Link>
                    </h3>
                  </li>
                ))}
              </ul>
            </>
          )}
        </DataSection>
      )}
      <PracticeNote>{view.note ? <span className="gd-note__sample">{view.note}</span> : null}</PracticeNote>
    </div>
  );
}

/** S8: one child's progress by subject (1D.1 §8). */
export function ChildProgress({ linkId }: { linkId: string }) {
  const access = useChild(linkId, (name) => portalTitle("Progress", name));
  if (access.status === "unavailable") return <NotAvailable />;
  if (access.status === "loading") return <Loading label="progress" />;
  return <Progress link={access.link} record={access.record} hidden={access.hidden} />;
}

/* ---------- One subject (S9) ---------- */

type Show = "all" | Category;

/** The topic filter's value from the address: a category, or everything. Anything else is ignored. */
function showFrom(value: string | null): Show {
  return value && (CATEGORY_ORDER as readonly string[]).includes(value) ? (value as Category) : "all";
}

/** Keeps the filter in the address without a navigation, so a reload or a shared link keeps it. */
function writeShow(show: Show) {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (show === "all") url.searchParams.delete("show");
  else url.searchParams.set("show", show);
  if (url.href === window.location.href) return;
  try {
    window.history.replaceState(null, "", url);
  } catch {
    /* throttled by the browser: the page's own state is still right */
  }
}

function TopicFilter({ view, show, onChange }: { view: SubjectView; show: Show; onChange: (next: Show) => void }) {
  const values: Show[] = ["all", ...view.mix.map((part) => part.category)];
  const radio = useRadioGroup({ values, value: show, onChange });
  const count = (value: Show) => (value === "all" ? view.topics : (view.mix.find((part) => part.category === value)?.topics ?? 0));
  return (
    <div className="gd-filter" role="radiogroup" aria-label="Show topics">
      {values.map((value) => {
        const label = value === "all" ? "All topics" : CATEGORY_LABELS[value];
        const topics = count(value);
        // The visible name comes first in the spoken one: "Needs practice, 2 topics".
        return (
          <button key={value} type="button" className="gd-chip" {...radio(value)} aria-label={`${label}, ${topics} ${topics === 1 ? "topic" : "topics"}`} onClick={() => onChange(value)}>
            {label}
            <span className="gd-chip__n" aria-hidden="true">
              {topics}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function TopicRow({ topic }: { topic: TopicView }) {
  return (
    <li className="gd-topic gd-topic--page">
      <span className="gd-topic__name">{topic.name}</span>
      <CategoryTag category={topic.category} />
      <span className="gd-topic__ev">
        {topicEvidence(topic)}
        {topic.category === "insufficient" && topic.questions > 0 ? ` · A topic needs at least ${MIN_QUESTIONS} questions marked before it gets a category` : null}
      </span>
    </li>
  );
}

function Topics({ view, initial }: { view: SubjectView; initial: Show }) {
  // A category the subject has no topics in (or a stale address) shows everything.
  const [show, setShow] = useState<Show>(view.mix.some((part) => part.category === initial) ? initial : "all");
  const change = (next: Show) => {
    setShow(next);
    writeShow(next);
  };
  const shown = show === "all" ? view.topicViews : view.topicViews.filter((topic) => topic.category === show);
  return (
    <>
      {view.mix.length > 1 ? <TopicFilter view={view} show={show} onChange={change} /> : null}
      <ul className="gd-topics__list gd-topics__list--page" aria-label={show === "all" ? `Topics in ${view.name}` : `${CATEGORY_LABELS[show]} topics in ${view.name}`}>
        {shown.map((topic) => (
          <TopicRow key={topic.name} topic={topic} />
        ))}
      </ul>
    </>
  );
}

function SubjectFigures({ view }: { view: SubjectView }) {
  const marks = [
    view.marks.answerKey ? `Answer key: ${view.marks.answerKey.earned} of ${view.marks.answerKey.available} marks` : null,
    view.marks.selfMarked ? `Self-marked: ${view.marks.selfMarked.earned} of ${view.marks.selfMarked.available} marks` : null,
  ].filter((line): line is string => Boolean(line));
  return (
    <dl className="gd-key gd-key--mix">
      <div className="gd-fact">
        <dt>Topics</dt>
        <dd>
          <span className="gd-fact__v">{view.topics}</span>
          {view.mix.length ? <CategoryBar mix={view.mix} /> : null}
          <span className="gd-fact__note">{mixText(view.mix)}</span>
        </dd>
      </div>
      <div className="gd-fact">
        <dt>Questions marked so far</dt>
        <dd>
          <span className="gd-fact__v">{view.answerKey + view.selfMarked}</span>
          <span className="gd-fact__sub">{view.answerKey + view.selfMarked === 1 ? "question" : "questions"}</span>
          <span className="gd-fact__note">
            {view.answerKey} by answer key · {view.selfMarked} self-marked
          </span>
        </dd>
      </div>
      <div className="gd-fact">
        <dt>Marks by marking source</dt>
        <dd>
          {marks.length ? (
            <span className="gd-fact__lines">
              {marks.map((line) => (
                <span key={line}>{line}</span>
              ))}
            </span>
          ) : (
            <span className="gd-fact__note">No marks yet</span>
          )}
        </dd>
      </div>
    </dl>
  );
}

function SubjectCompletion({ view, name, hidden }: { view: SubjectView; name: string; hidden: Hidden }) {
  if (hidden.has("completion")) return <NotShared name={name} what="Course progress" />;
  return (
    <dl className="gd-done__facts gd-done__facts--page">
      <div>
        <dt>Course</dt>
        <dd>{view.course ? <CourseMeter course={view.course} /> : `${name} isn’t following a course in ${view.name}`}</dd>
      </div>
      <div>
        <dt>Topic videos</dt>
        <dd>{videosText(view.resources?.videosWatched ?? 0)}</dd>
      </div>
      <div>
        <dt>Topic notes</dt>
        <dd>{notesText(view.resources?.notesCompleted ?? 0)}</dd>
      </div>
    </dl>
  );
}

function SubjectPage({ link, subject, record, hidden }: { link: ChildLink; subject: ChildSubject; record: SubjectRecord | null; hidden: Hidden }) {
  const { view: ui } = useParentUi();
  const params = useSearchParams();
  const title = `${subject.name} ${subject.code}`;
  const view = record ? subjectView(record) : null;
  const practice = !hidden.has("practice");
  return (
    <div className="gd-progress gd-subject">
      <PageHead
        eyebrow={`${link.name} · ${link.board} · ${link.level}`}
        title={title}
        tags={<SampleTag />}
        lede={`Topic by topic, from the questions ${link.name} marked. Practice on PapaCambridge, never a grade.`}
      >
        <p className="gd-head__links">
          <Link href={childHref(link.id, "progress")}>All of {link.name}’s subjects</Link>
        </p>
      </PageHead>
      {view ? (
        <>
          <DataSection id="gd-ssofar" title="Practice so far" skeletonRows={2}>
            {() =>
              !practice ? (
                <NotShared name={link.name} what="Practice" />
              ) : view.answerKey + view.selfMarked === 0 ? (
                <p className="gd-empty">No questions marked yet in {title}.</p>
              ) : (
                <SubjectFigures view={view} />
              )
            }
          </DataSection>
          <DataSection id="gd-stopics" title="Topics" failsInPreview>
            {() => (practice ? <Topics view={view} initial={showFrom(params.get("show"))} /> : <NotShared name={link.name} what="Practice" />)}
          </DataSection>
          <DataSection id="gd-sdone" title="Course, videos and notes" skeletonRows={2}>
            {() => <SubjectCompletion view={view} name={link.name} hidden={hidden} />}
          </DataSection>
          <AboutProgress name={link.name} />
        </>
      ) : (
        <DataSection id="gd-stopics" title="Topics" skeletonRows={2}>
          {() => (practice ? <NoStudyYet name={link.name} /> : <NotShared name={link.name} what="Practice" />)}
        </DataSection>
      )}
      <PracticeNote>{ui.note ? <span className="gd-note__sample">{ui.note}</span> : null}</PracticeNote>
    </div>
  );
}

/** A subject address that isn't one of the child's subjects: calm, with the way back. */
function NotTheirSubject({ link }: { link: ChildLink }) {
  return (
    <div className="gd-center">
      <PageHead eyebrow={`${link.name} · ${link.board} · ${link.level}`} title="This subject isn’t here" lede={`It isn’t one of ${link.name}’s subjects. Their subjects are listed on Progress.`}>
        <p className="gd-head__cta">
          <Link className="btn btn--primary" href={childHref(link.id, "progress")}>
            {link.name}’s progress
          </Link>
        </p>
      </PageHead>
    </div>
  );
}

/** S9: one subject's topics and completion for one child. `subject` is its address segment ("mathematics-0580"). */
export function SubjectProgress({ linkId, subject }: { linkId: string; subject: string }) {
  const { childAccess } = useParentUi();
  const access = childAccess(linkId);
  const link = access.status === "ready" ? access.link : null;
  const known = link?.subjects.find((item) => subjectSegment(item) === subject) ?? null;
  usePortalTitle(link ? portalTitle(...(known ? [`${known.name} ${known.code}`] : []), "Progress", link.name) : null);
  if (access.status === "unavailable") return <NotAvailable />;
  if (access.status === "loading") return <Loading label="this subject" />;
  if (!known) return <NotTheirSubject link={access.link} />;
  const record = access.record?.subjects.find((item) => item.code === known.code && item.name === known.name) ?? null;
  // Keyed by child and subject: a topic filter never follows to another subject or another child.
  return <SubjectPage key={`${linkId}/${subject}`} link={access.link} subject={known} record={record} hidden={access.hidden} />;
}
