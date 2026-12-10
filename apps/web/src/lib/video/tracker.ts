import { useCallback, useEffect, useRef } from "react";
import { chapterEnd, chapterIndexAt, type VideoResource } from "@/data/video/model";
import type { VideoSource } from "./access";
import { addWatched, isPlaybackStep, isWatched, videoRecords, type VideoRecord, type VideoSurface } from "./progress";

/*
 * Records what one player plays into the video's progress record (Phase 1B.6). It keeps the played
 * stretches of this viewing in memory and writes them, merged with what other surfaces recorded,
 * at a few moments only: when playback pauses or ends, when the chapter changes, every
 * WRITE_EVERY seconds of playback, and when the player goes away or the page is hidden. Nothing is
 * written before the student first presses Play.
 */

const WRITE_EVERY_MS = 10_000;

export interface TrackerOptions {
  readonly video: VideoResource;
  readonly owner: string;
  readonly source: VideoSource;
  readonly surface: VideoSurface;
  /** The page that opens the video here again ("Continue watching"). */
  readonly href: string;
  /** Called when the playing chapter changes (index into the video's chapters, -1 for none). */
  readonly onChapter?: (index: number) => void;
}

export interface Tracker {
  onProgress: (time: number, duration: number) => void;
  onPlayingChange: (playing: boolean) => void;
  onEnded: () => void;
}

/** Merges this viewing into the stored record (pure, for tests). */
export function mergeViewing(
  current: VideoRecord | null,
  viewing: { owner: string; video: VideoResource; ranges: readonly (readonly [number, number])[]; position: number; duration: number; chapter: string | null; source: VideoSource; surface: VideoSurface; href: string; now: number },
): VideoRecord {
  const { video, duration } = viewing;
  // A new version of the video starts over: old stretches would point at other content.
  const base = current && current.version === video.version ? current : null;
  let watched = base?.watched ?? [];
  for (const [from, to] of viewing.ranges) watched = addWatched(watched, Math.max(0, from), Math.min(duration, to));
  const chapters = new Set(base?.chapters ?? []);
  video.chapters.forEach((chapter, index) => {
    if (isWatched(watched, chapter.start, chapterEnd(video.chapters, index, duration))) chapters.add(chapter.id);
  });
  return {
    owner: viewing.owner,
    id: video.id,
    updatedAt: viewing.now,
    version: video.version,
    subjectKey: video.subjectKey,
    kind: video.kind,
    title: video.title,
    position: Math.min(Math.max(0, viewing.position), duration),
    duration,
    watched,
    chapters: video.chapters.filter((chapter) => chapters.has(chapter.id)).map((chapter) => chapter.id),
    chapter: viewing.chapter,
    // Once watched, it stays watched (rewatching or moving back never undoes it).
    complete: Boolean(base?.complete) || isWatched(watched, 0, duration),
    source: viewing.source,
    surface: viewing.surface,
    href: viewing.href,
  };
}

export function useVideoTracker(options: TrackerOptions): Tracker {
  const latest = useRef(options);
  useEffect(() => {
    latest.current = options;
  });
  const state = useRef({
    started: false,
    playing: false,
    last: null as { time: number; at: number } | null,
    pending: [] as (readonly [number, number])[],
    position: 0,
    duration: options.video.durationSec,
    chapter: -2,
    dirty: false,
    lastWrite: 0,
  });

  const write = useCallback(() => {
    const s = state.current;
    if (!s.started || !s.dirty) return;
    const { video, owner, source, surface, href } = latest.current;
    const ranges = s.pending;
    s.pending = [];
    s.dirty = false;
    s.lastWrite = Date.now();
    const chapter = s.chapter >= 0 ? (video.chapters[s.chapter]?.id ?? null) : null;
    videoRecords.update(owner, video.id, (current) =>
      mergeViewing(current, { owner, video, ranges, position: s.position, duration: s.duration, chapter, source, surface, href, now: Date.now() }),
    );
  }, []);

  // Write what is left when the player goes away or the page is hidden.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") write();
    };
    window.addEventListener("pagehide", write);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", write);
      document.removeEventListener("visibilitychange", onHide);
      write();
    };
  }, [write]);

  const onProgress = useCallback(
    (time: number, duration: number) => {
      const s = state.current;
      const now = performance.now();
      if (Number.isFinite(duration) && duration > 0) s.duration = Math.min(duration, latest.current.video.durationSec + 1);
      if (s.playing && s.last && isPlaybackStep(time - s.last.time, (now - s.last.at) / 1000)) {
        s.pending.push([s.last.time, time]);
      }
      s.last = { time, at: now };
      if (Math.abs(time - s.position) >= 0.5) s.dirty = s.dirty || s.started;
      s.position = time;
      const index = chapterIndexAt(latest.current.video.chapters, time, s.duration);
      if (index !== s.chapter) {
        const first = s.chapter === -2;
        s.chapter = index;
        latest.current.onChapter?.(index);
        if (!first) {
          s.dirty = s.dirty || s.started;
          write();
        }
      }
      if (s.playing && Date.now() - s.lastWrite >= WRITE_EVERY_MS) write();
    },
    [write],
  );

  const onPlayingChange = useCallback(
    (playing: boolean) => {
      const s = state.current;
      s.playing = playing;
      s.last = null;
      if (playing) {
        if (!s.started) s.lastWrite = Date.now();
        s.started = true;
        s.dirty = true;
      } else {
        write();
      }
    },
    [write],
  );

  const onEnded = useCallback(() => {
    const s = state.current;
    s.playing = false;
    s.last = null;
    // The next visit starts from the beginning; the watched stretches stay.
    s.position = 0;
    s.dirty = s.started;
    write();
  }, [write]);

  return { onProgress, onPlayingChange, onEnded };
}
