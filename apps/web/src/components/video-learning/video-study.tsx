"use client";

import type { VideoPlayerHandle } from "@/components/video/video-player";
import { SAMPLE_CLIPS } from "@/data/course-model";
import { planCta, planDecided, planPhrase, planSentence } from "@/data/learner-access";
import { STUDENT_PLAN } from "@/data/pricing";
import { chapterEnd, type VideoChapter, type VideoResource } from "@/data/video/model";
import { clockTime, spokenTime } from "@/lib/media-time";
import { useStudyOwner } from "@/lib/owner";
import { routes } from "@/lib/routes";
import { videoAccess, type VideoAccess } from "@/lib/video/access";
import { resumePoint, useVideoRecord, watchedShare, type VideoSurface } from "@/lib/video/progress";
import { useVideoTracker } from "@/lib/video/tracker";
import { Check, ChevronDown, ChevronLeft, ChevronRight, LoaderCircle, Lock, Play } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useVideoViewer } from "./use-video-viewer";

/** The player and its media load only when the student presses Play: never with the page. */
export const loadVideoPlayer = () => import("@/components/video/video-player");
const VideoPlayer = dynamic(() => loadVideoPlayer().then((mod) => mod.VideoPlayer), {
  ssr: false,
  loading: () => (
    <div className="vp vp--loading" role="status">
      <LoaderCircle className="vp__spin" width={36} height={36} strokeWidth={2} aria-hidden="true" />
      <span className="sr-only">Loading the player</span>
    </div>
  ),
});
const Transcript = dynamic(() => import("@/components/video/transcript").then((mod) => mod.Transcript), {
  ssr: false,
  loading: () => (
    <p className="vtr-empty" role="status">
      Loading the transcript…
    </p>
  ),
});

export interface VideoStudyProps {
  video: VideoResource;
  /** Start from this chapter (a question's chapter). Changing it later moves the player there without playing. */
  chapterId?: string | null;
  surface: VideoSurface;
  /** The page that opens the video here again, kept for "Continue watching". */
  href: string;
  /** Where Sign in comes back to. */
  from: string;
  /** "panel": one narrow column (reader panel, dialog); "wide": chapters beside the player where there is room. */
  layout?: "panel" | "wide";
  /** Called when the chapter playing (or chosen) changes. */
  onChapterChange?: (chapter: VideoChapter | null) => void;
  /** Links to study next (a note section, practice, flashcards). */
  related?: ReactNode;
  /** A heading above the player ("h2" in a panel, none where the page already names the video). */
  heading?: "h2" | "h3" | null;
  /** What locked videos say they are part of. */
  feature?: "solving" | "revision";
}

/**
 * One video to study from (Phase 1B.6), the same on every surface: the reader's solution panel, the
 * MCQ and topical review dialogs and the topic workspace. A poster until the student presses Play
 * (no media is requested before), the player with chapter marks, the chapter list (current one
 * marked, watched ones ticked, previous/next), the timed-caption transcript and links to study
 * next. Choosing a chapter before playback sets where Play starts; during playback it seeks and
 * keeps playing or paused as it was. Locked and unavailable videos show why and the way on, with
 * the chapter titles still listed, and never a player.
 */
export function VideoStudy({ video, chapterId = null, surface, href, from, layout = "panel", onChapterChange, related, heading = "h2", feature }: VideoStudyProps) {
  const ids = useId();
  const viewer = useVideoViewer();
  const access = videoAccess(video, viewer);
  const { owner } = useStudyOwner();
  const record = useVideoRecord(owner, video.id);
  const chapters = video.chapters;
  const indexOf = (id: string | null) => (id ? chapters.findIndex((chapter) => chapter.id === id) : -1);

  const [selected, setSelected] = useState(() => indexOf(chapterId));
  const [seenChapterId, setSeenChapterId] = useState(chapterId);
  const [armed, setArmed] = useState<{ startAt: number } | null>(null);
  const [current, setCurrent] = useState(-1);
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [time, setTime] = useState(-1);
  const [announce, setAnnounce] = useState("");
  const player = useRef<VideoPlayerHandle>(null);
  const transcriptRef = useRef(transcriptOpen);
  useEffect(() => {
    transcriptRef.current = transcriptOpen;
  }, [transcriptOpen]);

  // A new chapter asked for from outside (the reader's question, a link): select it, or seek there.
  if (chapterId !== seenChapterId) {
    setSeenChapterId(chapterId);
    const index = indexOf(chapterId);
    if (index >= 0) {
      setSelected(index);
      if (armed) setCurrent(index);
    }
  }
  useEffect(() => {
    const index = chapterId ? chapters.findIndex((chapter) => chapter.id === chapterId) : -1;
    if (index >= 0) player.current?.seek(chapters[index]!.start);
  }, [chapterId, chapters]);

  const source = access.status === "open" ? access.source : "pro";
  const tracker = useVideoTracker({
    video,
    owner,
    source,
    surface,
    href,
    onChapter: (index) => {
      setCurrent(index);
      onChapterChange?.(chapters[index] ?? null);
    },
  });

  const clip = SAMPLE_CLIPS[video.media];
  const resumeAt = resumePoint(record);
  const shown = armed ? current : selected;
  const startAt = selected >= 0 ? chapters[selected]!.start : resumeAt;
  const watched = new Set(record?.chapters ?? []);
  const share = watchedShare(record);

  const jump = (index: number) => {
    const chapter = chapters[index];
    if (!chapter) return;
    if (armed) {
      player.current?.seek(chapter.start);
      setCurrent(index);
    } else {
      setSelected(index);
    }
    onChapterChange?.(chapter);
    setAnnounce(armed ? `${chapter.title}, from ${spokenTime(chapter.start)}` : `Play will start at ${chapter.title}`);
  };

  const play = () => {
    setCurrent(selected);
    setArmed({ startAt });
  };

  const Heading = heading;
  const stage = (
    <Stage
      access={access}
      video={video}
      armed={armed}
      startAt={startAt}
      resumeAt={resumeAt}
      selectedChapter={selected >= 0 ? chapters[selected]! : null}
      from={from}
      feature={feature ?? (video.kind === "topic-revision" ? "revision" : "solving")}
      onPlay={play}
      player={
        armed ? (
          <VideoPlayer
            key={video.id}
            ref={player}
            clip={clip}
            title={video.title}
            playOnLoad
            focusOnMount
            startAt={armed.startAt}
            chapters={chapters}
            onProgress={(at, duration) => {
              tracker.onProgress(at, duration);
              if (transcriptRef.current) setTime(at);
            }}
            onPlayingChange={tracker.onPlayingChange}
            onEnded={tracker.onEnded}
          />
        ) : null
      }
    />
  );

  const open = access.status === "open";
  const now = shown >= 0 ? chapters[shown]! : null;

  return (
    <div className="vst" data-layout={layout} data-state={access.status}>
      {Heading ? (
        <div className="vst__head">
          <Heading className="vst__title" id={`${ids}-title`}>
            {video.title}
          </Heading>
          <p className="vst__meta">
            <span className="pc-tabular">{clockTime(video.durationSec)}</span>
            {chapters.length ? <span>{chapters.length} chapters</span> : null}
            <span className="tag">Sample video</span>
          </p>
        </div>
      ) : null}

      <div className="vst__body">
        <div className="vst__stage">{stage}</div>

        <div className="vst__side">
          {chapters.length ? (
            <section className="vst__chapters" aria-labelledby={`${ids}-ch`}>
              <div className="vst__ch-head">
                <h3 className="vst__h" id={`${ids}-ch`}>
                  Chapters
                </h3>
                {open && record ? (
                  <span className="vst__progress pc-tabular">
                    {record.complete ? "Watched" : `${watched.size} of ${chapters.length} watched`}
                    <span className="sr-only"> ({Math.round(share * 100)}% of the video played)</span>
                  </span>
                ) : null}
                {open ? (
                  <span className="vst__step">
                    <button
                      type="button"
                      className="vst__ibtn"
                      aria-disabled={shown <= 0}
                      aria-label={shown > 0 ? `Previous chapter: ${chapters[shown - 1]!.title}` : "Previous chapter"}
                      onClick={() => shown > 0 && jump(shown - 1)}
                    >
                      <ChevronLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="vst__ibtn"
                      aria-disabled={shown >= chapters.length - 1}
                      aria-label={shown < chapters.length - 1 ? `Next chapter: ${chapters[shown + 1]!.title}` : "Next chapter"}
                      onClick={() => shown < chapters.length - 1 && jump(shown + 1)}
                    >
                      <ChevronRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
                    </button>
                  </span>
                ) : null}
              </div>
              {now && open ? (
                <p className="vst__now">
                  <span className="vst__now-k">{armed ? "Now playing" : "Starts at"}</span> {now.title}
                </p>
              ) : null}
              <ol className="vst__list">
                {chapters.map((chapter, index) => {
                  const end = chapterEnd(chapters, index, video.durationSec);
                  const isCurrent = index === shown;
                  const done = watched.has(chapter.id);
                  const body = (
                    <>
                      <span className="vst__at pc-tabular">{clockTime(chapter.start)}</span>
                      <span className="vst__ct">{chapter.title}</span>
                      {done && open ? (
                        <span className="vst__done">
                          <Check width={16} height={16} strokeWidth={2.4} aria-hidden="true" />
                          <span className="sr-only">, watched</span>
                        </span>
                      ) : null}
                    </>
                  );
                  return (
                    <li key={chapter.id}>
                      {open ? (
                        <button
                          type="button"
                          className="vst__chapter"
                          aria-current={isCurrent ? "true" : undefined}
                          aria-label={`${chapter.title}, ${clockTime(chapter.start)} to ${clockTime(end)}${done ? ", watched" : ""}`}
                          onClick={() => jump(index)}
                        >
                          {body}
                        </button>
                      ) : (
                        <span className="vst__chapter vst__chapter--static">{body}</span>
                      )}
                    </li>
                  );
                })}
              </ol>
              <p className="sr-only" aria-live="polite">
                {announce}
              </p>
            </section>
          ) : null}

          {open && video.captions && video.transcript === "captions" ? (
            <section className="vst__tr">
              <h3 className="vst__h">
                <button
                  type="button"
                  className="vst__disclose"
                  aria-expanded={transcriptOpen}
                  aria-controls={`${ids}-tr`}
                  onClick={() => setTranscriptOpen((was) => !was)}
                >
                  Transcript
                  <ChevronDown className="vst__chev" width={18} height={18} strokeWidth={2} aria-hidden="true" />
                </button>
              </h3>
              <div id={`${ids}-tr`} hidden={!transcriptOpen}>
                {transcriptOpen ? (
                  <Transcript
                    src={video.captions}
                    time={armed ? time : -1}
                    onSeek={(at) => {
                      if (armed) player.current?.seek(at);
                      else setArmed({ startAt: at });
                    }}
                    note={null}
                  />
                ) : null}
              </div>
            </section>
          ) : null}

          {related ? <div className="vst__related">{related}</div> : null}

          <p className="sample-note vst__note">
            Sample video: a synthetic clip shared by several videos in this prototype. The titles and chapters show what a real
            recording would cover; the picture and captions don&rsquo;t.
            {open && record ? " Your progress stays in this tab." : ""}
          </p>
        </div>
      </div>
    </div>
  );
}

function Stage({
  access,
  video,
  armed,
  startAt,
  resumeAt,
  selectedChapter,
  from,
  feature,
  onPlay,
  player,
}: {
  access: VideoAccess;
  video: VideoResource;
  armed: { startAt: number } | null;
  startAt: number;
  resumeAt: number;
  selectedChapter: VideoChapter | null;
  from: string;
  feature: "solving" | "revision";
  onPlay: () => void;
  player: ReactNode;
}) {
  const poster = (
    // eslint-disable-next-line @next/next/no-img-element -- a fixed-size local poster; no optimiser needed
    <img className="vst__poster" src={video.thumbnail} alt="" width={960} height={540} decoding="async" loading="lazy" />
  );
  if (access.status === "open" && armed) return <>{player}</>;
  if (access.status === "open") {
    const label = selectedChapter
      ? `Play from ${selectedChapter.title} · ${clockTime(startAt)}`
      : resumeAt
        ? `Resume from ${clockTime(resumeAt)}`
        : "Play video";
    return (
      <button type="button" className="vst__play" onClick={onPlay} onPointerEnter={() => void loadVideoPlayer()} onFocus={() => void loadVideoPlayer()}>
        {poster}
        <span className="vst__play-ic" aria-hidden="true">
          <Play width={26} height={26} strokeWidth={2} />
        </span>
        <span className="vst__play-label">
          {label}
          <span className="sr-only">: {video.title}</span>
        </span>
      </button>
    );
  }
  if (access.status === "checking") {
    return (
      <div className="vst__frame" role="status">
        {poster}
        <span className="sr-only">Checking access to this video</span>
      </div>
    );
  }
  if (access.status === "unavailable") {
    return (
      <div className="vst__frame vst__frame--msg">
        <p>This video is no longer available.</p>
      </div>
    );
  }
  const what = feature === "revision" ? "Topic videos" : "Solution videos";
  const lesson = video.lessons.find((entry) => entry.course === access.course);
  return (
    <>
      <div className="vst__frame vst__frame--locked">
        {poster}
        <span className="vst__frame-tag">
          <Lock width={16} height={16} strokeWidth={2.2} aria-hidden="true" />
          {access.label}
        </span>
      </div>
      <div className="vst__lock">
        <p className="vst__lock-t">
          {!access.pro || !access.feature
            ? lesson
              ? `This is lesson ${lesson.number} of ${lesson.courseTitle}, which is sold separately.`
              : "This video is part of a course."
            : access.reason === "expired"
            ? `Your sample ${STUDENT_PLAN} has ended, so videos are locked. What you watched stays in this tab.`
            : `${what} are part of ${planPhrase(access.feature)}${access.reason === "guest" ? ", which belongs to an account" : ""}.${
                planDecided(access.feature) ? "" : ` ${planSentence(access.feature)}`
              }`}
        </p>
        <div className="vst__lock-ctas">
          {access.reason === "guest" ? (
            <Link className="btn btn--primary btn--sm" href={routes.signIn(from)}>
              Sign in
            </Link>
          ) : null}
          {access.pro && access.feature ? (
            <Link className={`btn ${access.reason === "guest" ? "btn--neutral" : "btn--primary"} btn--sm`} href={planCta(access.feature).href}>
              {planCta(access.feature).label}
            </Link>
          ) : null}
        </div>
        {!access.pro && lesson ? (
          <div className="vst__lock-ctas">
            <Link className="btn btn--primary btn--sm" href={routes.course(lesson.course)}>
              See the course
            </Link>
          </div>
        ) : null}
        {access.pro && lesson ? (
          <p className="vst__lock-also">
            Also lesson {lesson.number} of <Link href={routes.course(lesson.course)}>{lesson.courseTitle}</Link>, sold separately.
          </p>
        ) : null}
      </div>
    </>
  );
}
