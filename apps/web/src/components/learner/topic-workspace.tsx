"use client";

import { STUDENT_PLAN } from "@/data/pricing";
import { studentBadges, toolBadges, type ToolBadge } from "@/data/learner-access";
import { resolveSubject, sampleSubtopicsDone, subjectLabel, type LearnerSubject } from "@/data/learner";
import type { SyllabusSubtopic, SyllabusTopic, SyllabusVersion } from "@/data/syllabus";
import {
  adjacentTopics,
  findSubtopic,
  findTopic,
  TOPIC_VIEWS,
  topicResources,
  type AiTopicContext,
  type SubjectResources,
  type TopicResource,
  type TopicView,
} from "@/data/topic-resources";
import type { TopicLearningData } from "@/data/learning/summary";
import { readSections } from "@/lib/learning/notes";
import { noteRecords, useOwnedRecords } from "@/lib/learning/records";
import { useMcqOwner } from "@/lib/mcq/attempt-store";
import { routes } from "@/lib/routes";
import { setStudyPrefs, useStudyPrefs } from "@/lib/learning/prefs";
import { useHydrated } from "@/lib/tab-store";
import { ModalDialog } from "@papacambridge/ui";
import { ArrowLeft, ArrowRight, ChevronDown, CirclePlay, Layers, ListChecks, ListTree, NotebookText, PanelLeftClose, PanelLeftOpen, X, type LucideIcon } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { AssistantHost, AssistantLauncher, openAssistant } from "@/components/workspace/assistant/assistant-host";
import { useLearner } from "./learner-context";
import { topicAssistantSession, type TopicAssistantInput } from "./topic-assistant";
import { Meter, SampleFootnote } from "./parts";
import { progressText, useTopicProgress } from "./topic-overview";

// Loaded only for topics that have a written note, a deck or questions (rendered on the server too).
const NoteReader = dynamic(() => import("@/components/learning/notes/note-reader").then((module) => module.NoteReader));
const NoteToolbar = dynamic(() => import("@/components/learning/notes/note-reader").then((module) => module.NoteToolbar));
const DeckEntry = dynamic(() => import("@/components/learning/flashcards/deck-entry").then((module) => module.DeckEntry));
const QuestionList = dynamic(() => import("@/components/learning/questions/question-list").then((module) => module.QuestionList));
// Only topics with a video load these (Phase 1B.6); the player itself loads on Play.
const TopicVideoView = dynamic(() => import("@/components/video-learning/topic-video").then((module) => module.TopicVideoView));
const TopicVideoStrip = dynamic(() => import("@/components/video-learning/topic-video").then((module) => module.TopicVideoStrip));

const VIEW_LABELS: Readonly<Record<TopicView, { label: string; Icon: LucideIcon; heading: string }>> = {
  notes: { label: "Notes", Icon: NotebookText, heading: "Notes and flashcards" },
  video: { label: "Video", Icon: CirclePlay, heading: "Videos" },
  questions: { label: "Questions", Icon: ListChecks, heading: "Questions" },
};

const isView = (value: string | null): value is TopicView => TOPIC_VIEWS.includes(value as TopicView);

export interface TopicWorkspaceProps {
  readonly subjectKey: string;
  readonly syllabus: SyllabusVersion;
  readonly topicSlug: string;
  /** What this subject has today, worked out on the server. */
  readonly have: SubjectResources;
  /** This topic's note, flashcard deck and question list (Phase 1B.4), when the prototype has them. */
  readonly learning: TopicLearningData;
}

type Href = (topic: SyllabusTopic, params?: { view?: TopicView; sub?: string | null }) => string;

/** The topic and subtopic list: each topic opens and closes its subtopics; links keep the view. */
function TopicNav({
  syllabus,
  current,
  sub,
  view,
  href,
  idPrefix,
  onNavigate,
}: {
  syllabus: SyllabusVersion;
  current: SyllabusTopic;
  sub: SyllabusSubtopic | null;
  view: TopicView;
  href: Href;
  idPrefix: string;
  onNavigate?: () => void;
}) {
  const [toggled, setToggled] = useState<Readonly<Record<string, boolean>>>({});
  const isOpen = (topic: SyllabusTopic) => toggled[topic.id] ?? topic.id === current.id;
  return (
    <ol className="ltnav">
      {syllabus.topics.map((topic) => {
        const open = isOpen(topic);
        const here = topic.id === current.id;
        const listId = `${idPrefix}-${topic.slug}`;
        return (
          <li key={topic.id} className="ltnav__item" data-current={here ? "" : undefined}>
            <div className="ltnav__row">
              <Link
                className="ltnav__topic"
                href={href(topic, { view })}
                aria-current={here && !sub ? "page" : undefined}
                onClick={onNavigate}
              >
                <span className="ltnav__n pc-tabular" aria-hidden="true">
                  {topic.order}
                </span>
                {topic.name}
              </Link>
              <button
                type="button"
                className="ltnav__toggle"
                aria-expanded={open}
                aria-controls={listId}
                aria-label={`${topic.name} subtopics`}
                onClick={() => setToggled((prev) => ({ ...prev, [topic.id]: !open }))}
              >
                <ChevronDown width={16} height={16} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
            <ul id={listId} className="ltnav__subs" hidden={!open}>
              {topic.subtopics.map((subtopic) => (
                <li key={subtopic.id}>
                  <Link
                    className="ltnav__sub"
                    href={href(topic, { view, sub: subtopic.slug })}
                    aria-current={here && sub?.id === subtopic.id ? "page" : undefined}
                    onClick={onNavigate}
                  >
                    {subtopic.name}
                  </Link>
                </li>
              ))}
            </ul>
          </li>
        );
      })}
    </ol>
  );
}

function badgesFor(resource: TopicResource, access: ReturnType<typeof useLearner>["accessState"]): ToolBadge[] {
  // Whether Pro includes any crash course is not decided (OWNERSHIP_RULES): say so, not "Included with Pro".
  const badges =
    resource.kind === "crash-course-lessons" ? [{ kind: "undecided" as const, label: "Plan or course access: not decided" }] : toolBadges(resource.feature, access);
  if (resource.status.state === "planned" && !badges.some((badge) => badge.kind === "planned")) {
    badges.unshift({ kind: "planned", label: `Planned · ${resource.status.phase}` });
  }
  return studentBadges(badges);
}

function ResourceRow({ resource, access }: { resource: TopicResource; access: ReturnType<typeof useLearner>["accessState"] }) {
  const { status } = resource;
  return (
    <li className="ltres" data-state={status.state}>
      <div className="ltres__text">
        <p className="ltres__label">{resource.label}</p>
        <p className="ltres__desc">{status.state === "none" ? status.reason : resource.description}</p>
        <p className="lws__badges">
          {badgesFor(resource, access).map((badge) => (
            <span key={badge.label} className="tag" data-kind={badge.kind}>
              {badge.label}
            </span>
          ))}
        </p>
      </div>
      {status.state === "available" ? (
        <Link className="btn btn--neutral btn--sm ltres__go" href={status.href}>
          Open<span className="sr-only"> {resource.label.toLowerCase()}</span>
          <ArrowRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
        </Link>
      ) : (status.state === "planned" || status.state === "none") && status.related ? (
        <Link className="lws__related ltres__related" href={status.related.href}>
          {status.related.label}
        </Link>
      ) : null}
    </li>
  );
}

/**
 * The topic workspace (Phase 1B.2): one topic of the subject's syllabus tree with its notes, videos
 * and questions in one place. Desktop: the learner sidebar (folded to the rail here, 1B.11F), a topic
 * and subtopic list the student can hide, and the content. Phones: one pane with a Topics drawer.
 * Above the content (1B.11F): the title, one switch for Notes / Video / Questions / Flashcards, one
 * toolbar (progress, Resume, the assistant, the note's menu) and the subtopics; the note follows.
 * The topic, subtopic and view live in the URL, so switching resources keeps the student's place.
 */
export function TopicWorkspace({ subjectKey, syllabus, topicSlug, have, learning }: TopicWorkspaceProps) {
  const { accessState } = useLearner();
  const params = useSearchParams();
  const [drawer, setDrawer] = useState(false);
  const { hideTopics } = useStudyPrefs();
  const showTopicsRef = useRef<HTMLButtonElement>(null);
  const hideTopicsRef = useRef<HTMLButtonElement>(null);
  // Hiding or showing the list moves focus to the button that undoes it, so keyboard users stay put.
  const setTopicsHidden = (hidden: boolean) => {
    setStudyPrefs({ hideTopics: hidden });
    requestAnimationFrame(() => (hidden ? showTopicsRef : hideTopicsRef).current?.focus());
  };
  // The note section the study assistant was asked about (1B.7); null: the whole note.
  const [focus, setFocus] = useState<string | null>(null);
  const subject: LearnerSubject | null = resolveSubject(subjectKey);
  const topic = findTopic(syllabus, topicSlug);
  const progressOf = useTopicProgress(subject);
  const { owner } = useMcqOwner();
  const hydrated = useHydrated();
  const noteRecord = useOwnedRecords(noteRecords, owner).find((item) => item.id === learning.note?.id) ?? null;
  if (!subject || !topic) return null;

  const viewParam = params.get("view");
  const view: TopicView = isView(viewParam) ? viewParam : "notes";
  const subParam = params.get("sub");
  const sub = findSubtopic(topic, subParam);
  const href: Href = (target, next = {}) =>
    routes.learnTopic(subject.board, subject.qualification.slug, subject.subject.slug, target.slug, {
      view: next.view && next.view !== "notes" ? next.view : null,
      sub: next.sub ?? null,
    });
  const { note, deck } = learning;
  const flashcardsHref = (subSlug: string | null, only: "learning" | null = null) =>
    routes.learnFlashcards(subject.board, subject.qualification.slug, subject.subject.slug, topic.slug, { sub: subSlug, only });
  const video = learning.video ?? null;
  const lesson = video?.lessons[0] ?? null;
  const videoView = (chapter: string | null = null) =>
    routes.learnTopic(subject.board, subject.qualification.slug, subject.subject.slug, topic.slug, { view: "video", sub: sub?.slug ?? null, chapter });
  // A subtopic opens the video at its first chapter; `?chapter=` names one directly.
  const chapterParam = params.get("chapter");
  const startChapter =
    video?.chapters.find((chapter) => chapter.id === chapterParam)?.id ??
    (sub ? (video?.chapters.find((chapter) => chapter.topic?.subtopicId === sub.id)?.id ?? null) : null);
  const topicHas = {
    note: note ? routes.note(subject.board, subject.qualification.slug, subject.subject.slug, topic.slug) : null,
    flashcards: deck ? flashcardsHref(sub?.slug ?? null) : null,
    questions: learning.questions.length ? href(topic, { view: "questions", sub: sub?.slug }) : null,
    video: video ? videoView() : null,
    lesson: lesson ? { label: `Lesson ${lesson.number}: ${lesson.lessonTitle}`, href: routes.coursePlayer(lesson.course, lesson.lesson) } : null,
  };
  const allResources = topicResources(have, topic, sub, topicHas);
  const resources = allResources.filter((resource) => resource.view === view);
  // A written note shows the student's own reading progress; other topics keep the sample figure.
  const noteIdentity = note ? { sectionIds: note.sections.map((section) => section.id) } : null;
  const readIds = new Set(noteIdentity && hydrated ? readSections(noteRecord, noteIdentity) : []);
  const progress = note ? (note.sections.length ? readIds.size / note.sections.length : 0) : progressOf(topic);
  const doneSubs = sampleSubtopicsDone(progress, topic.subtopics.length);
  const subDone = (subtopic: SyllabusSubtopic, index: number) => {
    if (!note) return progress !== null && index < doneSubs;
    const sections = note.sections.filter((section) => section.subtopicId === subtopic.id);
    return sections.length > 0 && sections.every((section) => readIds.has(section.id));
  };
  const relatedTopics = (note?.related ?? []).flatMap((entry) => {
    const other = findTopic(syllabus, entry.topicId);
    return other ? [{ topic: other, why: entry.why }] : [];
  });
  const { previous, next } = adjacentTopics(syllabus, topic);
  const assistantInput: TopicAssistantInput = {
    subjectKey,
    syllabusVersion: syllabus.id,
    subjectLabel: subjectLabel(subject.subject),
    topic: { id: topic.id, name: topic.name },
    subtopicId: sub?.id ?? null,
    view,
    note,
    video,
    focus: view === "notes" ? focus : null,
    onUnfocus: () => setFocus(null),
    chapter: startChapter,
    links: {
      note: note ? href(topic, { view: "notes" }) : undefined,
      flashcards: deck ? flashcardsHref(null) : undefined,
      questions: learning.questions.length ? href(topic, { view: "questions" }) : undefined,
      videos: video ? videoView() : undefined,
    },
    questionHref: (id) => routes.learnPractice(subject.board, subject.qualification.slug, subject.subject.slug, topic.slug, { q: id }),
  };
  const assistant = topicAssistantSession(assistantInput);
  const askSection = (sectionId: string) => {
    setFocus(sectionId);
    const key = topicAssistantSession({ ...assistantInput, focus: sectionId })?.context.key;
    openAssistant(key, { action: "explain-section", text: "Explain this section" });
  };
  const context: AiTopicContext = {
    ref: { subjectKey, syllabusVersion: syllabus.id, topicId: topic.id, subtopicId: sub?.id ?? null },
    subject: subjectLabel(subject.subject),
    board: subject.boardCode,
    qualification: subject.qualification.name,
    syllabus: syllabus.label,
    topic: topic.name,
    subtopic: sub?.name ?? null,
  };
  const where = [context.topic, context.subtopic].filter(Boolean).join(" › ");

  return (
    <div className="lpage ltw" data-topic-id={topic.id} data-subtopic-id={sub?.id ?? undefined} data-view={view}>
      <div className="ltw__grid" data-topics={hideTopics ? "hidden" : undefined}>
        <aside className="ltw__side" id="ltw-side" aria-labelledby="ltw-topics">
          <div className="ltw__side-head">
            <p className="ltw__side-h" id="ltw-topics">
              Topics
            </p>
            <button
              ref={hideTopicsRef}
              type="button"
              className="ltb__btn ltw__hide"
              aria-label="Hide topics"
              aria-expanded="true"
              aria-controls="ltw-side"
              title="Hide topics"
              onClick={() => setTopicsHidden(true)}
            >
              <PanelLeftClose width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
            </button>
          </div>
          <TopicNav syllabus={syllabus} current={topic} sub={sub} view={view} href={href} idPrefix="ltn" />
        </aside>

        <div className="ltw__main">
          <header className="ltw__head">
            <div className="ltw__title">
              <div className="ltw__title-text">
                <p className="lhead__eyebrow ltw__eyebrow">
                  Topic {topic.order} of {syllabus.topics.length}
                  {note ? <span className="tag tag--amber">Sample note</span> : null}
                </p>
                <h1 className="lhead__title" tabIndex={-1}>
                  {topic.name}
                </h1>
                {sub ? <p className="ltw__subname">{sub.name}</p> : null}
              </div>
              <button type="button" className="btn btn--neutral btn--sm ltw__drawer-btn" aria-haspopup="dialog" onClick={() => setDrawer(true)}>
                <ListTree width={16} height={16} strokeWidth={2} aria-hidden="true" />
                Topics
              </button>
              <button
                ref={showTopicsRef}
                type="button"
                className="btn btn--neutral btn--sm ltw__show-topics"
                aria-expanded="false"
                aria-controls="ltw-side"
                onClick={() => setTopicsHidden(false)}
              >
                <PanelLeftOpen width={16} height={16} strokeWidth={2} aria-hidden="true" />
                Show topics
              </button>
            </div>
            {subParam && !sub ? (
              <p className="ltw__notice" role="status">
                That subtopic isn&rsquo;t in {topic.name}, so the whole topic is shown.
              </p>
            ) : null}
          </header>

          <nav className="ltw__views" aria-label="Study view">
            <ul>
              {TOPIC_VIEWS.map((id) => {
                const { label, Icon } = VIEW_LABELS[id];
                return (
                  <li key={id}>
                    <Link className="ltw__view" href={href(topic, { view: id, sub: sub?.slug })} aria-current={id === view ? "page" : undefined}>
                      <Icon width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
                      {label}
                    </Link>
                  </li>
                );
              })}
              {/* Flashcards open their own focused page; they sit in the same switch (1B.11D). */}
              {deck ? (
                <li>
                  <Link className="ltw__view" href={flashcardsHref(sub?.slug ?? null)}>
                    <Layers width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
                    Flashcards
                  </Link>
                </li>
              ) : null}
            </ul>
          </nav>

          {/* One toolbar (1B.11F): progress, Resume, the assistant and, in the Notes view, the note's menu. */}
          <div className="ltw__bar">
            {note ? (
              <NoteToolbar
                note={note}
                here={href(topic, { view: "notes" })}
                sub={sub}
                saveContext={{ boardCode: subject.boardCode, context: `${subject.qualification.name} · ${subjectLabel(subject.subject)}` }}
                actions={view === "notes"}
              >
                {assistant ? <AssistantLauncher small /> : null}
              </NoteToolbar>
            ) : (
              <>
                {progress !== null ? (
                  <span className="ltw__progress">
                    <Meter value={progress} label={`${Math.round(progress * 100)}% of ${topic.name} (sample)`} />
                    {progressText(progress, topic)}
                    <span className="tag tag--amber">Sample</span>
                  </span>
                ) : (
                  <span className="ltw__progress">{topic.subtopics.length} subtopics</span>
                )}
                {assistant ? (
                  <span className="ltw__bar-end">
                    <AssistantLauncher small />
                  </span>
                ) : null}
              </>
            )}
          </div>

          <nav className="ltw__subs" aria-label={`${topic.name} subtopics`}>
            <ul>
              <li>
                <Link className="ltw__chip" href={href(topic, { view })} aria-current={!sub ? "page" : undefined}>
                  Whole topic
                </Link>
              </li>
              {topic.subtopics.map((subtopic, index) => (
                <li key={subtopic.id}>
                  <Link
                    className="ltw__chip"
                    href={href(topic, { view, sub: subtopic.slug })}
                    aria-current={sub?.id === subtopic.id ? "page" : undefined}
                    data-done={subDone(subtopic, index) ? "" : undefined}
                  >
                    {subtopic.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {view === "notes" && note ? (
            <section className="lsec ltw__panel" aria-labelledby="ltw-view-h">
              <h2 className="sr-only" id="ltw-view-h">
                Revision note: {where}
              </h2>
              <NoteReader
                note={note}
                topicNumber={topic.order}
                topicName={topic.name}
                subtopics={topic.subtopics}
                sub={sub}
                links={{
                  here: href(topic, { view: "notes" }),
                  whole: href(topic, { view: "notes" }),
                  questions: (subSlug) => href(topic, { view: "questions", sub: subSlug }),
                  flashcards: deck
                    ? (subtopicId) => flashcardsHref(topic.subtopics.find((entry) => entry.id === subtopicId)?.slug ?? null)
                    : null,
                  watch: video
                    ? (sectionId) => {
                        const chapter = video.chapters.find((entry) => entry.noteSection === sectionId);
                        return chapter ? videoView(chapter.id) : null;
                      }
                    : undefined,
                }}
                cardsBySubtopic={deck?.bySubtopic ?? {}}
                onAsk={askSection}
              />
              <div className="lnr__next">
                <h3 className="lnr__next-h">Keep going with {topic.name}</h3>
                {/* The video and the deck show the student's own progress here, after the note (1B.11F). */}
                {video ? <TopicVideoStrip video={video} href={videoView()} /> : null}
                {deck ? (
                  <DeckEntry
                    deck={deck}
                    subtopic={sub ? { id: sub.id, name: sub.name } : null}
                    href={(only) => flashcardsHref(sub?.slug ?? null, only)}
                    access={accessState}
                  />
                ) : null}
                <ul className="ltres-list">
                  {allResources
                    .filter((resource) => ["topical-questions", "mcq-practice", ...(video ? [] : ["topic-video"])].includes(resource.kind))
                    .map((resource) => (
                      <ResourceRow key={resource.kind} resource={resource} access={accessState} />
                    ))}
                </ul>
                {relatedTopics.length ? (
                  <>
                    <h3 className="lnr__next-h">Related notes</h3>
                    <ul className="lnr__related">
                      {relatedTopics.map(({ topic: other, why }) => (
                        <li key={other.id}>
                          <Link href={href(other, { view: "notes" })}>{other.name}</Link>
                          <span>{why}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : null}
              </div>
            </section>
          ) : view === "video" && video ? (
            <section className="lsec ltw__panel" aria-labelledby="ltw-view-h">
              <div className="lsec__head">
                <h2 className="lsec__title" id="ltw-view-h">
                  Topic video
                  <span className="sr-only">: {where}</span>
                </h2>
              </div>
              <TopicVideoView
                key={video.id}
                video={video}
                note={note}
                chapterId={startChapter}
                href={videoView(startChapter)}
                notesHref={href(topic, { view: "notes", sub: sub?.slug })}
              />
              <h3 className="lnr__next-h ltq__also">Also for {topic.name}</h3>
              <ul className="ltres-list">
                {allResources
                  .filter((resource) => resource.kind === "crash-course-lessons" || resource.kind === "topical-questions")
                  .map((resource) => (
                    <ResourceRow key={resource.kind} resource={resource} access={accessState} />
                  ))}
              </ul>
            </section>
          ) : view === "questions" && learning.questions.length ? (
            <section className="lsec ltw__panel" aria-labelledby="ltw-view-h">
              <div className="lsec__head">
                <h2 className="lsec__title" id="ltw-view-h">
                  Interactive questions
                  <span className="sr-only">: {where}</span>
                </h2>
              </div>
              <QuestionList
                questions={learning.questions}
                topicId={topic.id}
                topicName={topic.name}
                subtopics={topic.subtopics}
                sub={sub}
                access={accessState}
                practiceHref={(practice) => routes.learnPractice(subject.board, subject.qualification.slug, subject.subject.slug, topic.slug, practice)}
              />
              <h3 className="lnr__next-h ltq__also">Also for {topic.name}</h3>
              <ul className="ltres-list">
                {resources
                  .filter((resource) => resource.kind === "topical-papers" || resource.kind === "mcq-practice" || resource.kind === "custom-test")
                  .map((resource) => (
                    <ResourceRow key={resource.kind} resource={resource} access={accessState} />
                  ))}
              </ul>
            </section>
          ) : (
            <section className="lsec ltw__panel" aria-labelledby="ltw-view-h">
              <div className="lsec__head">
                <h2 className="lsec__title" id="ltw-view-h">
                  {VIEW_LABELS[view].heading}
                  <span className="sr-only">: {where}</span>
                </h2>
              </div>
              {/* A deck without a written note (the demo decks, 17 Dec 2026) keeps its counts and Resume here. */}
              {view === "notes" && deck ? (
                <DeckEntry
                  deck={deck}
                  subtopic={sub ? { id: sub.id, name: sub.name } : null}
                  href={(only) => flashcardsHref(sub?.slug ?? null, only)}
                  access={accessState}
                />
              ) : null}
              <ul className="ltres-list">
                {resources
                  .filter((resource) => !(view === "notes" && deck && resource.kind === "flashcards"))
                  .map((resource) => (
                    <ResourceRow key={resource.kind} resource={resource} access={accessState} />
                  ))}
              </ul>
            </section>
          )}

          <nav className="ltw__pager" aria-label="Other topics">
            {previous ? (
              <Link className="ltw__pg" href={href(previous, { view })}>
                <ArrowLeft width={16} height={16} strokeWidth={2} aria-hidden="true" />
                <span>
                  <small>Previous topic</small>
                  {previous.name}
                </span>
              </Link>
            ) : (
              <span />
            )}
            {next ? (
              <Link className="ltw__pg ltw__pg--next" href={href(next, { view })}>
                <span>
                  <small>Next topic</small>
                  {next.name}
                </span>
                <ArrowRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
              </Link>
            ) : null}
          </nav>

          <SampleFootnote>
            Prototype: {syllabus.official ? syllabus.label : `${syllabus.label}, not an official syllabus`}.{" "}
            {process.env.PC_FIXTURES === "1" ? (
              <>
                Where a topic has a written sample note, progress is your own reading, kept in this tab; elsewhere it is sample
                data. Notes, flashcards and questions are original synthetic content, not written or reviewed by a teacher or
                examiner. The study assistant (in every {STUDENT_PLAN}) gives sample replies rather than AI, and nothing is sent
                anywhere in this prototype. Plan labels follow the sample plan state; nothing is really granted or charged.
              </>
            ) : (
              <>
                Where a topic has a written sample note, progress is your own reading, kept in this tab. Notes, flashcards and
                questions are original synthetic content, not written or reviewed by a teacher or examiner. The study assistant
                isn&rsquo;t connected yet, and nothing is sent anywhere. Nothing is granted or charged.
              </>
            )}
          </SampleFootnote>
        </div>
      </div>

      <AssistantHost session={assistant} />

      <ModalDialog open={drawer} onOpenChange={setDrawer} title="Topics" hideHeader placement="drawer-left" className="ldr">
        <div className="ldr__body ltw__drawer">
          <div className="ltw__drawer-head">
            <p className="ltw__side-h">Topics · {subjectLabel(subject.subject)}</p>
            <button type="button" className="ltb__btn" aria-label="Close topics" onClick={() => setDrawer(false)}>
              <X width={20} height={20} strokeWidth={1.9} aria-hidden="true" />
            </button>
          </div>
          <TopicNav syllabus={syllabus} current={topic} sub={sub} view={view} href={href} idPrefix="ltd" onNavigate={() => setDrawer(false)} />
        </div>
      </ModalDialog>
    </div>
  );
}
