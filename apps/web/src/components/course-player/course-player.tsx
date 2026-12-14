"use client";

import { planTag } from "@/data/learner-access";
import { useVideoViewer } from "@/components/video-learning/use-video-viewer";
import { Transcript } from "@/components/video/transcript";
import type { VideoPlayerHandle, VideoPlayerProps } from "@/components/video/video-player";
import {
  formatDuration,
  LESSON_TYPES,
  SAMPLE_CLIPS,
  type Course,
  type CourseSection,
  type Lesson,
  type SampleClipId,
} from "@/data/course-model";
import { clockTime, spokenTime } from "@/lib/media-time";
import { routes } from "@/lib/routes";
import { replaceSearchParams } from "@/lib/url-state";
import { useStudyOwner } from "@/lib/owner";
import { videoAccess } from "@/lib/video/access";
import { topicSlugOf } from "@/lib/video/links";
import { addWatched, isPlaybackStep, isWatched, useVideoRecords } from "@/lib/video/progress";
import { useVideoTracker } from "@/lib/video/tracker";
import type { VideoResource } from "@/data/video/model";
import { ModalDialog } from "@papacambridge/ui";
// Subpath import: the menu code ships with this route only.
import { Menu, MenuItem, MenuLinkItem } from "@papacambridge/ui/menu";
import {
  ArrowLeft,
  BookOpenText,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CirclePlay,
  LoaderCircle,
  MoreHorizontal,
  PanelRightClose,
  PanelRightOpen,
  PencilLine,
  Play,
  RotateCcw,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";
import { useCourseProgress } from "./progress-store";
import { AssistantHost, AssistantLauncher } from "@/components/workspace/assistant/assistant-host";
import { assistantUi, useAssistantUi } from "@/components/workspace/assistant/assistant-session";
import { chapterAt, videoSession } from "@/components/workspace/assistant/video-session";

/** The player loads only when a lesson is played: the page itself ships no player code. */
const loadPlayer = () => import("@/components/video/video-player");
const VideoPlayer = dynamic(() => loadPlayer().then((mod) => mod.VideoPlayer), {
  ssr: false,
  loading: () => (
    <div className="vp vp--loading" role="status">
      <LoaderCircle className="vp__spin" width={36} height={36} strokeWidth={2} aria-hidden="true" />
      <span className="sr-only">Loading the player</span>
    </div>
  ),
});

const ICONS: Record<Lesson["type"], LucideIcon> = {
  video: CirclePlay,
  walkthrough: CirclePlay,
  practice: PencilLine,
  reading: BookOpenText,
};

/**
 * Prototype only: most lessons have no media of their own (locked lessons never carry any), so this
 * workspace plays the three synthetic sample clips in turn. A lesson mapped to a video resource
 * (1B.6) plays that resource's clip, chapters and real length instead. Production lessons would
 * stream from short-lived signed links that the server issues after checking the learner's access.
 */
const ROTATION: readonly SampleClipId[] = ["command-words", "show-working", "course-demo"];
const NO_VIDEOS: Readonly<Record<string, VideoResource>> = {};

interface Entry {
  readonly lesson: Lesson;
  readonly section: CourseSection;
  readonly sectionIndex: number;
  /** 1-based position in the course. */
  readonly number: number;
  readonly clip: SampleClipId | null;
}

function buildEntries(course: Course, videos: Readonly<Record<string, VideoResource>>): Entry[] {
  const entries: Entry[] = [];
  let playable = 0;
  course.sections.forEach((section, sectionIndex) => {
    for (const lesson of section.lessons) {
      // A lesson mapped to a video resource (1B.6) plays that resource's clip with its chapters.
      const mapped = videos[lesson.id];
      const clip = !LESSON_TYPES[lesson.type].playable ? null : mapped ? mapped.media : (lesson.preview ?? ROTATION[playable++ % ROTATION.length]!);
      entries.push({ lesson, section, sectionIndex, number: entries.length + 1, clip });
    }
  });
  return entries;
}

type Range = readonly [number, number];
interface Coverage {
  id: string;
  ranges: Range[];
  last: { time: number; at: number } | null;
}

/** Adds what played since the last progress event (an event handler's work, never render's). */
function advanceCoverage(cover: Coverage, at: number, playing: boolean): void {
  const now = performance.now();
  if (playing && cover.last && isPlaybackStep(at - cover.last.time, (now - cover.last.at) / 1000)) {
    cover.ranges = addWatched(cover.ranges, cover.last.time, at);
  }
  cover.last = playing ? { time: at, at: now } : null;
}

/** A mapped lesson's player: also records the viewing in the shared video progress (1B.6). */
function TrackedPlayer({ video, owner, source, href, ...props }: VideoPlayerProps & { video: VideoResource; owner: string; source: "purchase" | "pro-included" | "pro"; href: string; ref?: Ref<VideoPlayerHandle> }) {
  const tracker = useVideoTracker({ video, owner, source, surface: "course", href });
  return (
    <VideoPlayer
      {...props}
      chapters={video.chapters.map((chapter) => ({ start: chapter.start, title: chapter.title }))}
      onProgress={(time, duration) => {
        tracker.onProgress(time, duration);
        props.onProgress?.(time, duration);
      }}
      onPlayingChange={(playing) => {
        tracker.onPlayingChange(playing);
        props.onPlayingChange?.(playing);
      }}
      onEnded={() => {
        tracker.onEnded();
        props.onEnded?.();
      }}
    />
  );
}

export interface SubjectAvailability {
  readonly pastPapers: boolean;
  readonly topical: boolean;
  /** Topic slugs with a written sample note (Phase 1B.4); there is no list of a subject's notes. */
  readonly notedTopics: readonly string[];
  readonly syllabus: boolean;
}

type TabId = "content" | "overview" | "notes" | "resources" | "transcript";
const TABS: ReadonlyArray<{ id: TabId; label: string }> = [
  { id: "content", label: "Course content" },
  { id: "overview", label: "Overview" },
  { id: "notes", label: "Notes" },
  { id: "resources", label: "Resources" },
  { id: "transcript", label: "Transcript" },
];

const WIDE = "(min-width: 1024px)";
function subscribeWide(callback: () => void) {
  const query = window.matchMedia?.(WIDE);
  query?.addEventListener("change", callback);
  return () => query?.removeEventListener("change", callback);
}

interface Armed {
  readonly id: string;
  readonly startAt: number;
}

interface LinkItem {
  readonly href: string;
  readonly label: string;
  readonly kicker: string;
}

function lessonLinks(course: Course, lesson: Lesson, has: SubjectAvailability, video: VideoResource | null = null): LinkItem[] {
  const { board, qualification, subject } = course;
  const links: LinkItem[] = [];
  // A mapped lesson (1B.6) links to the study resources its video belongs to; flashcards and
  // practice come back here ("Back to your course").
  if (video) {
    const from = routes.coursePlayer(course.slug, lesson.id);
    const topic = video.topic ? topicSlugOf(video.topic.topicId) : null;
    if (video.paper) {
      links.push({
        href: routes.paper(board.slug, qualification.slug, subject.slug, video.paper.item, { watch: "1" }),
        label: "The paper with its solution videos",
        kicker: "Open in the reader",
      });
    }
    if (topic) {
      links.push({
        href: routes.learnTopic(board.slug, qualification.slug, subject.slug, topic),
        label: "Notes, topic video and questions",
        kicker: "Topic workspace",
      });
      if (video.related.deck) {
        links.push({ href: routes.learnFlashcards(board.slug, qualification.slug, subject.slug, topic, { from }), label: "Flashcards for this topic", kicker: "Flashcards" });
      }
      if (video.related.questions?.length) {
        links.push({ href: routes.learnPractice(board.slug, qualification.slug, subject.slug, topic, { from }), label: "Practise questions on this topic", kicker: `Topical questions · ${planTag("topic-questions")}` });
      }
    }
  }
  if (lesson.paper) {
    links.push({
      href: routes.paper(board.slug, qualification.slug, subject.slug, lesson.paper.item, lesson.paper.doc ? { doc: lesson.paper.doc } : {}),
      label: lesson.paper.label,
      kicker: "Open in the reader",
    });
  }
  if (lesson.topicSlug && has.topical) {
    links.push({
      href: routes.topic(board.slug, qualification.slug, subject.slug, lesson.topicSlug),
      label: "Past-paper questions on this topic",
      kicker: "Topical papers",
    });
  }
  if (lesson.topicSlug && has.notedTopics.includes(lesson.topicSlug)) {
    links.push({
      href: routes.note(board.slug, qualification.slug, subject.slug, lesson.topicSlug),
      label: "Revision notes for this topic",
      kicker: "Revision notes",
    });
  }
  return links;
}

/**
 * Lesson-player prototype (Phase 1A.5C): a full-window workspace for one course. The player,
 * the lesson's title and controls, and tabs for the course content (phones, or with the sidebar
 * hidden), overview, notes, resources and transcript; on desktop the course content sits in a
 * collapsible sidebar. Every lesson opens here as if the learner had access: real access needs
 * accounts and server checks. Progress lives in this tab only (see progress-store).
 */
export function CoursePlayer({
  course,
  initialLessonId,
  has,
  videos = NO_VIDEOS,
}: {
  course: Course;
  initialLessonId: string | null;
  has: SubjectAvailability;
  /** Lessons mapped to a video resource (1B.6), by lesson id: their clip, chapters and real length. */
  videos?: Readonly<Record<string, VideoResource>>;
}) {
  const entries = useMemo(() => buildEntries(course, videos), [course, videos]);
  const { owner } = useStudyOwner();
  const viewer = useVideoViewer();
  const videoRecords = useVideoRecords(owner);
  const byId = useMemo(() => new Map(entries.map((entry) => [entry.lesson.id, entry])), [entries]);

  const { progress, setCompleted, setLast, setPosition, addNote, removeNote, reset } = useCourseProgress(course.slug);
  const [chosen, setChosen] = useState<string | null>(initialLessonId);
  const [armed, setArmed] = useState<Armed | null>(null);
  const [time, setTime] = useState(0);
  const [tab, setTab] = useState<TabId>("overview");
  const [sideOpen, setSideOpen] = useState(true);
  const [sectionOverrides, setSectionOverrides] = useState<Readonly<Record<string, boolean>>>({});
  const [confirmReset, setConfirmReset] = useState(false);
  const [announce, setAnnounce] = useState("");
  const isWide = useSyncExternalStore(subscribeWide, () => Boolean(window.matchMedia?.(WIDE).matches), () => false);

  const player = useRef<VideoPlayerHandle>(null);
  const stage = useRef<HTMLDivElement>(null);
  const playing = useRef(false);
  const saved = useRef({ id: "", at: -10 });
  const latestTime = useRef(0);
  // What has actually played of the current lesson (1B.6): completion needs WATCHED_SHARE of it,
  // so seeking to the end never completes a lesson. A mapped lesson starts from its video record.
  const coverage = useRef<Coverage>({ id: "", ranges: [], last: null });

  // Which lesson: the link's, else where the learner left off in this tab, else the first.
  const currentId =
    (chosen && byId.has(chosen) && chosen) || (progress.last && byId.has(progress.last) && progress.last) || entries[0]!.lesson.id;
  const current = byId.get(currentId)!;
  const { lesson, section, clip: clipId } = current;
  const clip = clipId ? SAMPLE_CLIPS[clipId] : null;
  const prev = entries[current.number - 2] ?? null;
  const next = entries[current.number] ?? null;
  const done = new Set(progress.completed);
  const doneCount = entries.filter((entry) => done.has(entry.lesson.id)).length;
  const isDone = done.has(lesson.id);
  const mounted = armed?.id === lesson.id;
  // One right-hand column: the course content steps aside while the study assistant is open (1B.7E).
  const assistUi = useAssistantUi();
  const assistOpen = assistUi.open && Boolean(videos[lesson.id]);
  const sideShown = isWide && sideOpen && !assistOpen;
  const activeTab: TabId = tab === "content" && sideShown ? "overview" : tab;
  const notes = progress.notes[lesson.id] ?? [];
  const savedAt = progress.positions[lesson.id] ?? 0;
  const resumeAt = clip && savedAt > 3 && savedAt < clip.durationSec - 3 ? savedAt : 0;

  // Keep the lesson in the address bar, so refresh and shared links open it (Back leaves the player).
  useEffect(() => {
    replaceSearchParams({ lesson: currentId });
  }, [currentId]);

  const savePosition = (id: string, at: number) => {
    saved.current = { id, at };
    setPosition(id, at);
  };

  const arm = (id: string, startAt: number) => {
    setArmed({ id, startAt });
    setLast(id);
  };

  /** Go to a lesson. A lesson starts by itself only if the last one was playing, or on "Play next". */
  const selectLesson = (id: string, options: { play?: boolean; fromList?: boolean } = {}) => {
    const target = byId.get(id);
    if (!target) return;
    if (playing.current && mounted) savePosition(lesson.id, latestTime.current);
    const keepPlaying = (options.play ?? playing.current) && target.clip !== null;
    playing.current = false;
    setChosen(id);
    setLast(id);
    setTime(0);
    latestTime.current = 0;
    setArmed(keepPlaying ? { id, startAt: 0 } : null);
    setSectionOverrides((was) => {
      if (!(target.section.id in was)) return was;
      const rest = { ...was };
      delete rest[target.section.id];
      return rest;
    });
    setAnnounce(`Lesson ${target.number} of ${entries.length}: ${target.lesson.title}`);
    if (options.fromList && !isWide) stage.current?.scrollIntoView?.({ block: "nearest" });
  };

  const seekTo = (at: number) => {
    if (!clip) return;
    if (mounted) {
      player.current?.seek(at);
      player.current?.play();
    } else {
      arm(lesson.id, at);
    }
  };

  const lessonVideo = videos[lesson.id] ?? null;
  const onProgress = (at: number, duration: number) => {
    setTime(at);
    latestTime.current = at;
    if (Math.abs(at - saved.current.at) >= 3 || saved.current.id !== lesson.id) savePosition(lesson.id, at);
    const c = coverage.current;
    if (c.id !== lesson.id) {
      const record = lessonVideo ? videoRecords.find((item) => item.id === lessonVideo.id && item.version === lessonVideo.version) : undefined;
      coverage.current = { id: lesson.id, ranges: record ? [...record.watched] : [], last: null };
    }
    const cover = coverage.current;
    advanceCoverage(cover, at, playing.current);
    if (!isDone && Number.isFinite(duration) && duration > 0 && isWatched(cover.ranges, 0, duration)) setCompleted(lesson.id, true);
  };

  const onPlayingChange = (value: boolean) => {
    playing.current = value;
    if (coverage.current.id === lesson.id) coverage.current.last = null;
    if (!value) savePosition(lesson.id, latestTime.current);
  };

  // The end starts the next visit from the beginning; it doesn't complete the lesson by itself.
  const onEnded = () => {
    savePosition(lesson.id, 0);
  };
  const lessonHref = routes.coursePlayer(course.slug, lesson.id);
  const lessonSource = (() => {
    if (!lessonVideo) return "purchase" as const;
    const access = videoAccess({ ...lessonVideo, access: lessonVideo.access.filter((route) => route.kind === "course" && route.course === course.slug) }, viewer);
    return access.status === "open" ? access.source : ("purchase" as const);
  })();

  const links = lessonLinks(course, lesson, has, lessonVideo);

  // The study assistant (1B.7E): lessons with a mapped video, about the chapter playing. It is a
  // Pro tool: buying this course doesn't include it (the assistant shows that, not this page).
  const topicSlug = lessonVideo?.topic ? topicSlugOf(lessonVideo.topic.topicId) : null;
  const assistant = lessonVideo
    ? videoSession({
        kind: "course-lesson",
        video: lessonVideo,
        title: lesson.title,
        detail: `${course.title} · lesson ${current.number}`,
        chapter: chapterAt(lessonVideo, clip ? (mounted ? time : resumeAt) : 0),
        links: topicSlug
          ? {
              note: routes.learnTopic(course.board.slug, course.qualification.slug, course.subject.slug, topicSlug, { view: "notes" }),
              questions: lessonVideo.related.questions?.length ? routes.learnPractice(course.board.slug, course.qualification.slug, course.subject.slug, topicSlug, { from: routes.coursePlayer(course.slug, lesson.id) }) : undefined,
            }
          : {},
        questionHref: (id) => (topicSlug ? routes.learnPractice(course.board.slug, course.qualification.slug, course.subject.slug, topicSlug, { q: id, from: routes.coursePlayer(course.slug, lesson.id) }) : null),
        lesson: { course: course.slug, lesson: lesson.id },
        backLabel: "Back to the lesson",
      })
    : null;
  const { board, qualification, subject } = course;
  const noteAt = clip ? (mounted ? time : resumeAt) : null;

  const sectionOpen = (id: string) => sectionOverrides[id] ?? id === section.id;
  const toggleSection = (id: string) => setSectionOverrides((was) => ({ ...was, [id]: !sectionOpen(id) }));

  const list = (prefix: string) => (
    <LessonList
      prefix={prefix}
      sections={course.sections}
      byId={byId}
      currentId={lesson.id}
      done={done}
      isOpen={sectionOpen}
      onToggleSection={toggleSection}
      onSelect={(id) => selectLesson(id, { fromList: true })}
      onToggleDone={(id, value) => setCompleted(id, value)}
    />
  );

  return (
    <div className="cpl" data-side={sideOpen && !assistOpen ? "open" : "closed"}>
      <header className="cpl-head">
        <Link className="cpl-back" href={routes.course(course.slug)}>
          <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
          <span className="cpl-back__txt">Course page</span>
        </Link>
        <div className="cpl-head__title">
          <p className="cpl-head__course">
            <span className="cpl-head__name">{course.title}</span>
            <span className="cpl-head__tag">Prototype</span>
          </p>
          <p className="cpl-head__sub">
            {board.code} {qualification.name} · {subject.name}
            {subject.code ? ` ${subject.code}` : ""}
          </p>
        </div>
        <div
          className="cpl-prog"
          role="progressbar"
          aria-label="Course progress"
          aria-valuemin={0}
          aria-valuemax={entries.length}
          aria-valuenow={doneCount}
          aria-valuetext={`${doneCount} of ${entries.length} lessons complete`}
        >
          <span className="cpl-prog__txt pc-tabular" aria-hidden="true">
            {doneCount}/{entries.length}
            <span className="cpl-prog__long"> complete</span>
          </span>
          <span className="cpl-prog__bar" aria-hidden="true">
            <span style={{ width: `${(doneCount / entries.length) * 100}%` }} />
          </span>
        </div>
        <button
          type="button"
          className="cpl-hbtn cpl-side-toggle"
          aria-expanded={sideOpen && !assistOpen}
          aria-controls="cpl-side"
          onClick={() => {
            if (assistOpen) {
              assistantUi.close();
              setSideOpen(true);
            } else setSideOpen((was) => !was);
          }}
        >
          {sideOpen && !assistOpen ? (
            <PanelRightClose width={18} height={18} strokeWidth={2} aria-hidden="true" />
          ) : (
            <PanelRightOpen width={18} height={18} strokeWidth={2} aria-hidden="true" />
          )}
          <span>Course content</span>
        </button>
        {assistant ? <AssistantLauncher small label="Assistant" className="cpl-asst" /> : null}
        <Menu
          trigger={
            <button type="button" className="cpl-ibtn" aria-label="More options">
              <MoreHorizontal width={18} height={18} strokeWidth={2} aria-hidden="true" />
            </button>
          }
        >
          <MenuItem onClick={() => setConfirmReset(true)}>
            <RotateCcw width={18} height={18} strokeWidth={2} aria-hidden="true" />
            <span>Reset progress…</span>
          </MenuItem>
          <MenuLinkItem href={routes.course(course.slug)}>
            <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
            <span>Back to the course page</span>
          </MenuLinkItem>
        </Menu>
      </header>

      <div className="cpl-body">
        <div className="cpl-main">
          <div className="cpl-stage" ref={stage} data-kind={clip ? "video" : "doc"}>
            <div className="cpl-frame">
              {clip ? (
                mounted ? (
                  lessonVideo ? (
                    <TrackedPlayer
                      key={lesson.id}
                      ref={player}
                      video={lessonVideo}
                      owner={owner}
                      source={lessonSource}
                      href={lessonHref}
                      clip={clip}
                      title={lesson.title}
                      playOnLoad
                      focusOnMount
                      startAt={armed.startAt}
                      onProgress={onProgress}
                      onEnded={onEnded}
                      onPlayingChange={onPlayingChange}
                      endOverlay={<EndOverlay course={course} next={next} onNext={(play) => next && selectLesson(next.lesson.id, { play })} />}
                    />
                  ) : (
                    <VideoPlayer
                      key={lesson.id}
                      ref={player}
                      clip={clip}
                      title={lesson.title}
                      playOnLoad
                      focusOnMount
                      startAt={armed.startAt}
                      onProgress={onProgress}
                      onEnded={onEnded}
                      onPlayingChange={onPlayingChange}
                      endOverlay={<EndOverlay course={course} next={next} onNext={(play) => next && selectLesson(next.lesson.id, { play })} />}
                    />
                  )
                ) : (
                  <button
                    type="button"
                    className="cpl-poster"
                    onClick={() => arm(lesson.id, resumeAt)}
                    onPointerEnter={() => void loadPlayer()}
                    onFocus={() => void loadPlayer()}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- a fixed-size local poster; no optimiser needed */}
                    <img src={clip.poster} alt="" width={960} height={540} decoding="async" />
                    <span className="cpl-poster__play" aria-hidden="true">
                      <Play width={28} height={28} strokeWidth={2} />
                    </span>
                    <span className="cpl-poster__label">
                      {resumeAt ? `Resume from ${clockTime(resumeAt)}` : "Play lesson"}
                      <span className="sr-only">: {lesson.title}</span>
                    </span>
                  </button>
                )
              ) : (
                <LessonDoc lesson={lesson} links={links} />
              )}
            </div>
            {mounted && armed.startAt > 0 ? (
              <ResumeChip key={lesson.id} at={armed.startAt} onStartOver={() => player.current?.seek(0)} />
            ) : null}
          </div>

          <div className="cpl-bar">
            <div className="cpl-bar__text">
              <p className="cpl-kicker">
                Section {current.sectionIndex + 1}: {section.title} · Lesson {current.number} of {entries.length}
              </p>
              <h1 className="cpl-h1">{lesson.title}</h1>
            </div>
            <div className="cpl-bar__actions">
              <label className="cpl-done">
                <input type="checkbox" checked={isDone} onChange={(event) => setCompleted(lesson.id, event.target.checked)} />
                <span>Lesson complete</span>
              </label>
              {/* At either end the step stays focusable (aria-disabled): a disabled button would drop
                  the focus of someone who just pressed it to reach the first or last lesson. */}
              <span className="cpl-step">
                <button
                  type="button"
                  className="cpl-hbtn"
                  aria-disabled={!prev}
                  onClick={() => prev && selectLesson(prev.lesson.id)}
                  aria-label={prev ? `Previous lesson: ${prev.lesson.title}` : "Previous lesson"}
                >
                  <ChevronLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
                  <span className="cpl-step__txt">Previous</span>
                </button>
                <button
                  type="button"
                  className="cpl-hbtn"
                  aria-disabled={!next}
                  onClick={() => next && selectLesson(next.lesson.id)}
                  aria-label={next ? `Next lesson: ${next.lesson.title}` : "Next lesson"}
                >
                  <span className="cpl-step__txt">Next</span>
                  <ChevronRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
                </button>
              </span>
            </div>
          </div>
          <p className="sr-only" aria-live="polite">
            {announce}
          </p>

          <Tabs
            active={activeTab}
            onChange={setTab}
            hidden={sideShown ? ["content"] : []}
            counts={{ notes: notes.length }}
            panels={{
              content: list("tab"),
              overview: (
                <Overview course={course} entry={current} totalLessons={entries.length} clipTitle={clip?.title ?? null} video={lessonVideo} />
              ),
              notes: (
                <Notes
                  key={lesson.id}
                  notes={notes}
                  at={noteAt}
                  onAdd={(text) => addNote(lesson.id, noteAt === null ? null : Math.round(noteAt), text)}
                  onRemove={(id) => removeNote(lesson.id, id)}
                  onSeek={seekTo}
                />
              ),
              resources: <Resources course={course} links={links} has={has} />,
              transcript: clip ? (
                <Transcript src={clip.captions} time={mounted ? time : -1} onSeek={seekTo} />
              ) : (
                <p className="cpl-empty">This lesson has no video, so there is no transcript.</p>
              ),
            }}
          />
        </div>

        <aside className="cpl-side" id="cpl-side" aria-labelledby="cpl-side-h" hidden={!sideOpen || assistOpen}>
          <div className="cpl-side__head">
            <h2 id="cpl-side-h" className="cpl-side__h">
              Course content
            </h2>
            <button type="button" className="cpl-ibtn" aria-label="Hide course content" onClick={() => setSideOpen(false)}>
              <PanelRightClose width={18} height={18} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
          <p className="cpl-side__note">Prototype: every lesson is open here. Progress stays in this tab.</p>
          {list("side")}
        </aside>
      </div>

      <ModalDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title="Reset progress?"
        description="Completed lessons, resume points and notes for this course will be cleared from this tab."
      >
        <div className="cpl-confirm">
          <button type="button" className="btn btn--neutral" onClick={() => setConfirmReset(false)}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => {
              reset();
              setArmed(null);
              setChosen(entries[0]!.lesson.id);
              setConfirmReset(false);
              setAnnounce("Progress reset.");
            }}
          >
            Reset progress
          </button>
        </div>
      </ModalDialog>
      <AssistantHost session={assistant} />
    </div>
  );
}

const RESUME_NOTICE_MS = 8000;

/** A notice over the picture, so it leaves after a few seconds (Home or the seek bar also start
 *  over), but never while it holds the focus. */
function ResumeChip({ at, onStartOver }: { at: number; onStartOver: () => void }) {
  const [shown, setShown] = useState(true);
  const box = useRef<HTMLParagraphElement>(null);
  const expired = useRef(false);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      expired.current = true;
      if (!box.current?.contains(document.activeElement)) setShown(false);
    }, RESUME_NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, []);
  if (!shown) return null;
  return (
    <p
      ref={box}
      className="cpl-resume"
      role="status"
      onBlur={(event) => {
        if (expired.current && !event.currentTarget.contains(event.relatedTarget as Node | null)) setShown(false);
      }}
    >
      <span>Resumed at {clockTime(at)}</span>
      <button
        type="button"
        className="cpl-resume__btn"
        onClick={() => {
          onStartOver();
          setShown(false);
        }}
      >
        Start over
      </button>
    </p>
  );
}

function EndOverlay({ course, next, onNext }: { course: Course; next: Entry | null; onNext: (play: boolean) => void }) {
  if (!next) {
    return (
      <div className="cpl-end">
        <p className="cpl-end__k">End of the course</p>
        <Link className="btn btn--primary btn--sm" href={routes.course(course.slug)}>
          Back to the course page
        </Link>
      </div>
    );
  }
  const playable = next.clip !== null;
  return (
    <div className="cpl-end">
      <p className="cpl-end__k">Up next</p>
      <p className="cpl-end__t">{next.lesson.title}</p>
      <button type="button" className="btn btn--primary btn--sm" onClick={() => onNext(playable)}>
        {playable ? "Play next" : "Go to next lesson"}
      </button>
    </div>
  );
}

/** Lessons without video: what to do, and where (never a fake player). */
function LessonDoc({ lesson, links }: { lesson: Lesson; links: readonly LinkItem[] }) {
  const Icon = ICONS[lesson.type];
  return (
    <div className="cpl-doc">
      <Icon className="cpl-doc__ic" width={28} height={28} strokeWidth={1.8} aria-hidden="true" />
      <p className="cpl-doc__type">
        {LESSON_TYPES[lesson.type].label}
        {lesson.durationSec ? ` · about ${formatDuration(lesson.durationSec)}` : ""}
      </p>
      <p className="cpl-doc__sum">{lesson.summary}</p>
      {links.length ? (
        <ul className="cpl-doc__links">
          {links.map((link, index) => (
            <li key={link.href}>
              <Link className={`btn ${index === 0 ? "btn--primary" : "btn--neutral"} cpl-doc__btn`} href={link.href}>
                {link.label}
                <ChevronRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <span className="tag tag--amber">Prototype: this lesson&rsquo;s text isn&rsquo;t written yet</span>
      )}
    </div>
  );
}

function LessonList({
  prefix,
  sections,
  byId,
  currentId,
  done,
  isOpen,
  onToggleSection,
  onSelect,
  onToggleDone,
}: {
  prefix: string;
  sections: readonly CourseSection[];
  byId: ReadonlyMap<string, Entry>;
  currentId: string;
  done: ReadonlySet<string>;
  isOpen: (sectionId: string) => boolean;
  onToggleSection: (sectionId: string) => void;
  onSelect: (lessonId: string) => void;
  onToggleDone: (lessonId: string, done: boolean) => void;
}) {
  const baseId = useId();
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    root.current?.querySelector('[aria-current="true"]')?.scrollIntoView?.({ block: "nearest" });
  }, [currentId]);
  return (
    <div className="cpl-list" ref={root}>
      {sections.map((sec, index) => {
        const open = isOpen(sec.id);
        const panelId = `${baseId}-${prefix}-${sec.id}`;
        const finished = sec.lessons.filter((item) => done.has(item.id)).length;
        const seconds = sec.lessons.reduce((total, item) => total + (item.durationSec ?? 0), 0);
        return (
          <section key={sec.id} className="cpl-sec" data-open={open ? "" : undefined}>
            <h3 className="cpl-sec__h">
              <button type="button" className="cpl-sec__toggle" aria-expanded={open} aria-controls={panelId} onClick={() => onToggleSection(sec.id)}>
                <span className="cpl-sec__title">{`Section ${index + 1}: ${sec.title}`}</span>
                <span className="cpl-sec__meta pc-tabular">
                  <span className="sr-only">, </span>
                  {`${finished}/${sec.lessons.length}`}
                  <span className="sr-only"> lessons complete</span>
                  {seconds ? ` · ${formatDuration(seconds)}` : ""}
                </span>
                <ChevronDown className="cpl-sec__chev" width={20} height={20} strokeWidth={2} aria-hidden="true" />
              </button>
            </h3>
            <ol className="cpl-lessons" id={panelId} hidden={!open}>
              {sec.lessons.map((item) => {
                const entry = byId.get(item.id)!;
                const Icon = ICONS[item.type];
                const isCurrent = item.id === currentId;
                return (
                  <li key={item.id} className="cpl-l" data-current={isCurrent ? "" : undefined}>
                    <input
                      type="checkbox"
                      className="cpl-l__check"
                      checked={done.has(item.id)}
                      onChange={(event) => onToggleDone(item.id, event.target.checked)}
                      aria-label={`Lesson ${entry.number} complete`}
                    />
                    <button
                      type="button"
                      className="cpl-l__btn"
                      aria-current={isCurrent ? "true" : undefined}
                      aria-label={`${entry.number}. ${item.title}, ${LESSON_TYPES[item.type].label}${item.durationSec ? `, ${formatDuration(item.durationSec)}` : ""}`}
                      onClick={() => onSelect(item.id)}
                    >
                      <span className="cpl-l__title">
                        <span className="pc-tabular">{entry.number}.</span> {item.title}
                      </span>
                      <span className="cpl-l__meta pc-tabular">
                        <Icon width={16} height={16} strokeWidth={2} aria-hidden="true" />
                        {LESSON_TYPES[item.type].label}
                        {item.durationSec ? ` · ${formatDuration(item.durationSec)}` : ""}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </div>
  );
}

/** ARIA tabs: arrow keys, Home and End move between tabs; the selected tab's panel follows. */
function Tabs({
  active,
  onChange,
  hidden,
  counts,
  panels,
}: {
  active: TabId;
  onChange: (tab: TabId) => void;
  hidden: readonly TabId[];
  counts: Partial<Record<TabId, number>>;
  panels: Record<TabId, ReactNode>;
}) {
  const baseId = useId();
  const list = useRef<HTMLDivElement>(null);
  const visible = TABS.filter((tab) => !hidden.includes(tab.id));
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = visible.findIndex((tab) => tab.id === active);
    let target = -1;
    if (event.key === "ArrowRight") target = (index + 1) % visible.length;
    else if (event.key === "ArrowLeft") target = (index - 1 + visible.length) % visible.length;
    else if (event.key === "Home") target = 0;
    else if (event.key === "End") target = visible.length - 1;
    if (target === -1) return;
    event.preventDefault();
    const id = visible[target]!.id;
    onChange(id);
    list.current?.querySelector<HTMLButtonElement>(`[data-tab="${id}"]`)?.focus();
  };
  return (
    <div className="cpl-tabs">
      <div className="cpl-tablist" role="tablist" aria-label="Lesson details" ref={list} onKeyDown={onKeyDown}>
        {visible.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`${baseId}-tab-${tab.id}`}
            data-tab={tab.id}
            aria-selected={tab.id === active}
            aria-controls={`${baseId}-panel-${tab.id}`}
            tabIndex={tab.id === active ? 0 : -1}
            className="cpl-tab"
            aria-label={counts[tab.id] ? `${tab.label} (${counts[tab.id]})` : undefined}
            onClick={() => onChange(tab.id)}
          >
            {tab.label}
            {counts[tab.id] ? <span className="cpl-tab__n pc-tabular"> {counts[tab.id]}</span> : null}
          </button>
        ))}
      </div>
      <div
        className="cpl-panel"
        role="tabpanel"
        id={`${baseId}-panel-${active}`}
        aria-labelledby={`${baseId}-tab-${active}`}
        tabIndex={0}
      >
        {panels[active]}
      </div>
    </div>
  );
}

function Overview({
  course,
  entry,
  totalLessons,
  clipTitle,
  video,
}: {
  course: Course;
  entry: Entry;
  totalLessons: number;
  clipTitle: string | null;
  /** The lesson's video resource (1B.6): its real length and chapters replace the sample values. */
  video: VideoResource | null;
}) {
  const { lesson } = entry;
  const { board, qualification, subject } = course;
  return (
    <div className="cpl-overview">
      <section aria-labelledby="ov-lesson">
        <h2 id="ov-lesson" className="cpl-h2">
          About this lesson
        </h2>
        <p className="cpl-p">{lesson.summary}</p>
        <dl className="cpl-facts">
          <div>
            <dt>Type</dt>
            <dd>{LESSON_TYPES[lesson.type].label}</dd>
          </div>
          {video ? (
            <>
              <div>
                <dt>Length</dt>
                <dd className="pc-tabular">{clockTime(video.durationSec)}</dd>
              </div>
              <div>
                <dt>Chapters</dt>
                <dd className="pc-tabular">{video.chapters.length}</dd>
              </div>
            </>
          ) : lesson.durationSec ? (
            <div>
              <dt>Length</dt>
              <dd className="pc-tabular">{formatDuration(lesson.durationSec)} (sample value)</dd>
            </div>
          ) : null}
          <div>
            <dt>Position</dt>
            <dd className="pc-tabular">
              Lesson {entry.number} of {totalLessons}
            </dd>
          </div>
        </dl>
        {video ? (
          <p className="sample-note">
            The video is a synthetic sample (&ldquo;{video.title}&rdquo;) with real chapter times for its clip. Watching it here
            also counts in your topic and library.
          </p>
        ) : clipTitle ? (
          <p className="sample-note">
            The video is a synthetic sample clip (&ldquo;{clipTitle}&rdquo;) shared by several lessons in this prototype.
          </p>
        ) : null}
      </section>
      <section aria-labelledby="ov-course">
        <h2 id="ov-course" className="cpl-h2">
          About this course
        </h2>
        <p className="cpl-p">
          <Link href={routes.course(course.slug)}>{course.title}</Link>, for {board.code} {qualification.name}{" "}
          {subject.name}
          {subject.code ? ` (${subject.code})` : ""}. {course.summary}
        </p>
      </section>
      <section className="cpl-proto" aria-labelledby="ov-proto">
        <h2 id="ov-proto" className="cpl-h2">
          How this prototype works
        </h2>
        <ul className="cpl-proto__list">
          <li>
            Every lesson opens here as if you had access. In the product, the server checks access before any lesson
            video is sent; the locks on the course page are display only.
          </li>
          <li>
            The videos are three synthetic sample clips reused across lessons. Real lessons would stream from short-lived
            signed links issued after that check.
          </li>
          <li>
            Progress, resume points and notes stay in this browser tab and are cleared when it closes. Real progress
            would be saved to the learner&rsquo;s account.
          </li>
        </ul>
      </section>
    </div>
  );
}

function Notes({
  notes,
  at,
  onAdd,
  onRemove,
  onSeek,
}: {
  notes: readonly { id: string; at: number | null; text: string }[];
  at: number | null;
  onAdd: (text: string) => void;
  onRemove: (id: string) => void;
  onSeek: (at: number) => void;
}) {
  const fieldId = useId();
  const [text, setText] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const value = text.trim();
    if (!value) return;
    onAdd(value);
    setText("");
  };
  return (
    <div className="cpl-notes">
      <form className="cpl-notes__form" onSubmit={submit}>
        <label htmlFor={fieldId} className="cpl-notes__label">
          {at === null ? "Add a note to this lesson" : `Add a note at ${clockTime(at)}`}
        </label>
        <textarea
          id={fieldId}
          className="cpl-notes__field"
          rows={3}
          maxLength={1000}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <div className="cpl-notes__row">
          <p className="sample-note">Notes stay in this browser tab only.</p>
          <button type="submit" className="btn btn--primary btn--sm" disabled={!text.trim()}>
            Save note
          </button>
        </div>
      </form>
      {notes.length ? (
        <ul className="cpl-notes__list" aria-label="Your notes for this lesson">
          {notes.map((note) => (
            <li key={note.id} className="cpl-note">
              {note.at !== null ? (
                <button type="button" className="cpl-note__at pc-tabular" onClick={() => onSeek(note.at!)}>
                  {clockTime(note.at)}
                  <span className="sr-only">: play from {spokenTime(note.at)}</span>
                </button>
              ) : null}
              <p className="cpl-note__text">{note.text}</p>
              <button
                type="button"
                className="cpl-ibtn cpl-note__del"
                aria-label={note.at !== null ? `Delete note at ${clockTime(note.at)}` : "Delete note"}
                onClick={() => onRemove(note.id)}
              >
                <Trash2 width={16} height={16} strokeWidth={2} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="cpl-empty">No notes for this lesson yet.</p>
      )}
    </div>
  );
}

function Resources({ course, links, has }: { course: Course; links: readonly LinkItem[]; has: SubjectAvailability }) {
  const { board, qualification, subject } = course;
  const b = board.slug;
  const q = qualification.slug;
  const s = subject.slug;
  const forSubject: LinkItem[] = [
    ...(has.pastPapers ? [{ href: routes.pastPapers(b, q, s), label: `${subject.name} past papers`, kicker: "Past papers" }] : []),
    ...(has.topical ? [{ href: routes.topical(b, q, s), label: `${subject.name} topical papers`, kicker: "Topical papers" }] : []),
    ...(has.syllabus ? [{ href: routes.syllabus(b, q, s), label: `${subject.name} outline`, kicker: "Syllabus" }] : []),
  ];
  return (
    <div className="cpl-res">
      {links.length ? (
        <section aria-labelledby="res-lesson">
          <h2 id="res-lesson" className="cpl-h2">
            For this lesson
          </h2>
          <ResourceLinks items={links} />
        </section>
      ) : null}
      <section aria-labelledby="res-subject">
        <h2 id="res-subject" className="cpl-h2">
          For {subject.name}
        </h2>
        {forSubject.length ? <ResourceLinks items={forSubject} /> : <p className="cpl-empty">No sample resources for this subject yet.</p>}
      </section>
      <p className="sample-note">Downloads and worksheets for lessons aren&rsquo;t part of this prototype.</p>
    </div>
  );
}

function ResourceLinks({ items }: { items: readonly LinkItem[] }) {
  return (
    <ul className="cpl-links">
      {items.map((item) => (
        <li key={item.href}>
          <Link className="cpl-link" href={item.href}>
            <span className="cpl-link__k">{item.kicker}</span>
            <span className="cpl-link__t">{item.label}</span>
            <ChevronRight className="cpl-link__ic" width={18} height={18} strokeWidth={2} aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

