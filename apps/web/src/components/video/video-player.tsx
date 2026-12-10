"use client";

import type { SampleClip } from "@/data/course-model";
import { clockTime, spokenTime } from "@/lib/media-time";
import { Select } from "@papacambridge/ui/select";
import {
  Captions,
  LoaderCircle,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  TriangleAlert,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from "react";

export interface VideoPlayerHandle {
  seek: (seconds: number) => void;
  play: () => void;
  pause: () => void;
}

export interface VideoPlayerProps {
  clip: SampleClip;
  /** What is playing, for the player's accessible name ("Video player: …"). */
  title: string;
  /** Start once loaded. Only pass it after an explicit request (a click on Play or on a lesson):
   *  nothing ever starts on its own. */
  playOnLoad?: boolean;
  /** Resume position, in seconds. */
  startAt?: number;
  onProgress?: (time: number, duration: number) => void;
  onEnded?: () => void;
  onPlayingChange?: (playing: boolean) => void;
  /** Shown over the frame when the video ends (for example "Next lesson"). Replay is always offered. */
  endOverlay?: ReactNode;
  /** Take focus on mount if focus fell to the page, for a player shown in place of the control that
   *  started it (a poster's Play, "Play next"). */
  focusOnMount?: boolean;
  /** Chapters (Phase 1B.6): marked on the seek bar, and the current one named beside the time. */
  chapters?: readonly PlayerChapter[];
  ref?: Ref<VideoPlayerHandle>;
}

export interface PlayerChapter {
  readonly start: number;
  readonly title: string;
}

/** The chapter at a time: the last one that has started (chapters are sorted by start). */
function chapterAt(chapters: readonly PlayerChapter[] | undefined, time: number): PlayerChapter | null {
  if (!chapters) return null;
  let found: PlayerChapter | null = null;
  for (const chapter of chapters) if (time >= chapter.start) found = chapter;
  return found;
}

export const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;
const RATE_OPTIONS = PLAYBACK_RATES.map((rate) => ({ value: String(rate), label: `${rate}×` }));
const PREFS_KEY = "pc_player_prefs";
const SEEK_STEP = 5;

interface Prefs {
  muted: boolean;
  volume: number;
  rate: number;
  captions: boolean;
}

const DEFAULT_PREFS: Prefs = { muted: false, volume: 1, rate: 1, captions: false };

/** Volume, speed and captions carry from one video to the next in this tab only. */
function readPrefs(): Prefs {
  try {
    const raw = JSON.parse(window.sessionStorage.getItem(PREFS_KEY) ?? "null") as Partial<Prefs> | null;
    if (!raw) return DEFAULT_PREFS;
    return {
      muted: raw.muted === true,
      volume: typeof raw.volume === "number" ? Math.min(1, Math.max(0, raw.volume)) : 1,
      rate: PLAYBACK_RATES.includes(raw.rate as (typeof PLAYBACK_RATES)[number]) ? raw.rate! : 1,
      captions: raw.captions === true,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function writePrefs(prefs: Prefs) {
  try {
    window.sessionStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Storage unavailable: preferences last for this video only.
  }
}

const subscribeFullscreen = (cb: () => void) => {
  document.addEventListener("fullscreenchange", cb);
  return () => document.removeEventListener("fullscreenchange", cb);
};

/**
 * The video player for course demos, free previews and the lesson-player prototype: the native
 * <video> element with its own controls (no player framework). Play/pause, seek, volume and mute,
 * speed, captions and full screen where the browser allows it, all reachable by keyboard
 * (Space/K, ←/→ 5 s, J/L 10 s, M, C, F, Home/End). It never starts by itself, shows the poster
 * before playback, and has its own loading, error and ended states.
 */
export function VideoPlayer({
  clip,
  title,
  playOnLoad = false,
  startAt,
  onProgress,
  onEnded,
  onPlayingChange,
  endOverlay,
  focusOnMount = false,
  chapters,
  ref,
}: VideoPlayerProps) {
  const root = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const hideTimer = useRef<number | undefined>(undefined);
  const waitTimer = useRef<number | undefined>(undefined);
  /** Metadata handled for the current load (reset when the element starts a new one). */
  const metaHandled = useRef(false);
  const [prefs, setPrefs] = useState<Prefs>(readPrefs);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [ended, setEnded] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [failed, setFailed] = useState(false);
  const [time, setTime] = useState(startAt ?? 0);
  const [duration, setDuration] = useState<number>(clip.durationSec);
  const [buffered, setBuffered] = useState(0);
  const [idle, setIdle] = useState(false);
  const [cue, setCue] = useState("");
  const isFullscreen = useSyncExternalStore(
    subscribeFullscreen,
    () => document.fullscreenElement !== null && document.fullscreenElement === root.current,
    () => false,
  );
  const [canFullscreen, setCanFullscreen] = useState(false);

  const updatePrefs = useCallback((patch: Partial<Prefs>) => {
    setPrefs((was) => {
      const next = { ...was, ...patch };
      writePrefs(next);
      return next;
    });
  }, []);

  const play = useCallback(() => {
    const el = video.current;
    if (!el) return;
    setFailed(false);
    // Browsers may refuse (no user gesture): then the big Play button simply stays.
    el.play()?.catch(() => setPlaying(false));
  }, []);
  const pause = useCallback(() => video.current?.pause(), []);
  const seek = useCallback((seconds: number) => {
    const el = video.current;
    if (!el) return;
    const max = Number.isFinite(el.duration) ? el.duration : clip.durationSec;
    el.currentTime = Math.min(Math.max(0, seconds), max);
    setTime(el.currentTime);
    setEnded(false);
  }, [clip.durationSec]);
  const toggle = useCallback(() => {
    const el = video.current;
    if (!el) return;
    if (el.paused || el.ended) play();
    else pause();
  }, [play, pause]);

  useImperativeHandle(ref, () => ({ seek, play, pause }), [seek, play, pause]);

  // Apply preferences to the element (and captions to its text track).
  useEffect(() => {
    const el = video.current;
    if (!el) return;
    el.muted = prefs.muted;
    el.volume = prefs.volume;
    el.playbackRate = prefs.rate;
  }, [prefs]);

  // A cached clip can load its metadata before React has attached the player, and React then drops
  // the event: replay it, so the resume position, captions and a requested play still apply.
  useLayoutEffect(() => {
    const el = video.current;
    if (el && el.readyState >= HTMLMediaElement.HAVE_METADATA) el.dispatchEvent(new Event("loadedmetadata"));
  }, []);

  useEffect(() => {
    if (!focusOnMount) return;
    const active = document.activeElement;
    if (!active || active === document.body) root.current?.focus({ preventScroll: true });
  }, [focusOnMount]);

  // Captions are drawn by the player (above the control bar, which would cover native cues): the
  // track is "hidden" (set once metadata loads), so the browser loads it and reports the active
  // cue without drawing it.
  useEffect(() => {
    const track = video.current?.textTracks?.[0];
    if (!track) return;
    const onCueChange = () => {
      const active = track.activeCues;
      const text = active
        ? Array.from(active, (item) => (item as VTTCue).text.replace(/<[^>]+>/g, "")).join("\n")
        : "";
      setCue(text);
    };
    track.addEventListener("cuechange", onCueChange);
    return () => track.removeEventListener("cuechange", onCueChange);
  }, []);

  useEffect(() => {
    const el = root.current as (HTMLDivElement & { webkitRequestFullscreen?: unknown }) | null;
    const v = video.current as (HTMLVideoElement & { webkitEnterFullscreen?: unknown }) | null;
    setCanFullscreen(
      Boolean(
        (document.fullscreenEnabled && typeof el?.requestFullscreen === "function") ||
          typeof v?.webkitEnterFullscreen === "function",
      ),
    );
    return () => {
      window.clearTimeout(hideTimer.current);
      window.clearTimeout(waitTimer.current);
    };
  }, []);

  const toggleFullscreen = useCallback(() => {
    const el = root.current;
    const v = video.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen?.();
    } else if (document.fullscreenEnabled && el.requestFullscreen) {
      el.requestFullscreen().catch(() => undefined);
    } else {
      // iPhone Safari: only the video element itself can go full screen (native controls there).
      v?.webkitEnterFullscreen?.();
    }
  }, []);

  /** Controls show on any activity and hide after 2.5 s of playback without it. */
  const wake = useCallback(() => {
    setIdle(false);
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => {
      const el = video.current;
      // The open speed list lives in a portal, outside the bar: the controls stay while it is open.
      const focusInside =
        root.current?.querySelector(".vp__bar")?.contains(document.activeElement) ||
        root.current?.querySelector('.vp__bar [aria-expanded="true"]');
      if (el && !el.paused && !focusInside) setIdle(true);
    }, 2500);
  }, []);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    const tag = target.tagName;
    if (tag === "SELECT" || tag === "TEXTAREA" || (tag === "INPUT" && (target as HTMLInputElement).type !== "range")) return;
    // The speed list (a themed select) keeps its own keys: arrows, Home/End, Space, letters.
    if (target.closest('[role="combobox"], [role="listbox"]')) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const onRange = tag === "INPUT";
    const onButton = tag === "BUTTON";
    const el = video.current;
    if (!el) return;
    let handled = true;
    switch (event.key) {
      case " ":
        if (onButton) return; // a focused button activates itself
        toggle();
        break;
      case "k":
      case "K":
        toggle();
        break;
      case "ArrowLeft":
        if (onRange) return;
        seek(el.currentTime - SEEK_STEP);
        break;
      case "ArrowRight":
        if (onRange) return;
        seek(el.currentTime + SEEK_STEP);
        break;
      case "j":
      case "J":
        seek(el.currentTime - 10);
        break;
      case "l":
      case "L":
        seek(el.currentTime + 10);
        break;
      case "Home":
        if (onRange) return;
        seek(0);
        break;
      case "End":
        if (onRange) return;
        seek(el.duration);
        break;
      case "m":
      case "M":
        updatePrefs({ muted: !prefs.muted });
        break;
      case "c":
      case "C":
        updatePrefs({ captions: !prefs.captions });
        break;
      case "f":
      case "F":
        if (canFullscreen) toggleFullscreen();
        break;
      default:
        handled = false;
    }
    if (handled) {
      event.preventDefault();
      wake();
    }
  };

  /** A tap on the picture shows hidden controls first; a click toggles playback. */
  const onSurface = (event: PointerEvent<HTMLVideoElement>) => {
    if (event.pointerType === "touch" && idle) {
      wake();
      return;
    }
    toggle();
  };

  const total = Number.isFinite(duration) && duration > 0 ? duration : clip.durationSec;
  const percent = Math.min(100, (time / total) * 100);
  const bufferedPercent = Math.min(100, (buffered / total) * 100);
  const showBigPlay = !playing && !waiting && !failed && !ended;
  const chapter = chapterAt(chapters, time);

  return (
    <div
      ref={root}
      className="vp"
      role="group"
      aria-label={`Video player: ${title}`}
      tabIndex={-1}
      data-playing={playing ? "" : undefined}
      data-started={started ? "" : undefined}
      data-idle={idle && playing ? "" : undefined}
      data-fullscreen={isFullscreen ? "" : undefined}
      onKeyDown={onKeyDown}
      onPointerMove={wake}
      onFocus={wake}
    >
      <video
        ref={video}
        className="vp__video"
        src={clip.src}
        poster={clip.poster}
        preload="metadata"
        playsInline
        onPointerUp={onSurface}
        onEmptied={() => {
          metaHandled.current = false;
        }}
        onLoadedMetadata={(event) => {
          if (metaHandled.current) return;
          metaHandled.current = true;
          const el = event.currentTarget;
          if (Number.isFinite(el.duration)) setDuration(el.duration);
          el.muted = prefs.muted;
          el.volume = prefs.volume;
          el.playbackRate = prefs.rate;
          const track = el.textTracks?.[0];
          if (track && track.mode !== "hidden") track.mode = "hidden";
          if (startAt && startAt > 0 && startAt < el.duration - 1) {
            el.currentTime = startAt;
            setTime(startAt);
          }
          if (playOnLoad) play();
        }}
        onTimeUpdate={(event) => {
          const el = event.currentTarget;
          setTime(el.currentTime);
          onProgress?.(el.currentTime, el.duration);
        }}
        onProgress={(event) => {
          const el = event.currentTarget;
          if (el.buffered.length) setBuffered(el.buffered.end(el.buffered.length - 1));
        }}
        onPlay={() => {
          setPlaying(true);
          setStarted(true);
          setEnded(false);
          onPlayingChange?.(true);
          wake();
        }}
        onPause={() => {
          setPlaying(false);
          setIdle(false);
          onPlayingChange?.(false);
        }}
        onEnded={() => {
          setEnded(true);
          setPlaying(false);
          setIdle(false);
          onEnded?.();
        }}
        onWaiting={() => {
          window.clearTimeout(waitTimer.current);
          // A short stall isn't worth a spinner.
          waitTimer.current = window.setTimeout(() => setWaiting(true), 300);
        }}
        onPlaying={() => {
          window.clearTimeout(waitTimer.current);
          setWaiting(false);
        }}
        onCanPlay={() => {
          window.clearTimeout(waitTimer.current);
          setWaiting(false);
        }}
        onError={() => {
          window.clearTimeout(waitTimer.current);
          setWaiting(false);
          setPlaying(false);
          setFailed(true);
        }}
        onVolumeChange={(event) => {
          const el = event.currentTarget;
          if (el.muted !== prefs.muted || el.volume !== prefs.volume) updatePrefs({ muted: el.muted, volume: el.volume });
        }}
      >
        <track kind="captions" src={clip.captions} srcLang="en" label="English (synthetic captions)" />
      </video>

      {prefs.captions && cue ? (
        <div className="vp__cc">
          <span>{cue}</span>
        </div>
      ) : null}

      {showBigPlay ? (
        <button type="button" className="vp__big" onClick={play} aria-label={`${started ? "Play" : "Play video"}: ${title}`}>
          <Play width={28} height={28} strokeWidth={2} aria-hidden="true" />
        </button>
      ) : null}

      {waiting && !failed ? (
        <div className="vp__wait" role="status">
          <LoaderCircle className="vp__spin" width={36} height={36} strokeWidth={2} aria-hidden="true" />
          <span className="sr-only">Loading video</span>
        </div>
      ) : null}

      {failed ? (
        <div className="vp__msg" role="alert">
          <TriangleAlert width={28} height={28} strokeWidth={1.8} aria-hidden="true" />
          <p>This sample video couldn&rsquo;t load.</p>
          <button
            type="button"
            className="btn btn--sm vp__msg-btn"
            onClick={() => {
              setFailed(false);
              video.current?.load();
            }}
          >
            Try again
          </button>
        </div>
      ) : null}

      {ended && !failed ? (
        <div className="vp__msg vp__msg--end">
          {endOverlay}
          <button
            type="button"
            className="btn btn--sm vp__msg-btn vp__msg-btn--quiet"
            onClick={() => {
              seek(0);
              play();
            }}
          >
            <RotateCcw width={16} height={16} strokeWidth={2} aria-hidden="true" />
            Replay
          </button>
        </div>
      ) : null}

      <div className="vp__bar">
        <div className="vp__seekbox">
          <input
            type="range"
            className="vp__seek"
            aria-label="Seek"
            min={0}
            max={total}
            step={0.1}
            value={Math.min(time, total)}
            aria-valuetext={`${spokenTime(time)} of ${spokenTime(total)}${chapter ? `, ${chapter.title}` : ""}`}
            style={{ ["--p" as string]: `${percent}%`, ["--b" as string]: `${bufferedPercent}%` }}
            onChange={(event) => seek(Number(event.target.value))}
          />
          {chapters?.map((item) =>
            item.start > 0 && item.start < total ? (
              <span key={item.start} className="vp__tick" style={{ left: `${(item.start / total) * 100}%` }} aria-hidden="true" />
            ) : null,
          )}
        </div>
        <div className="vp__row">
          <button type="button" className="vp__btn" onClick={toggle} aria-label={playing ? "Pause" : "Play"}>
            {playing ? (
              <Pause width={20} height={20} strokeWidth={2} aria-hidden="true" />
            ) : (
              <Play width={20} height={20} strokeWidth={2} aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            className="vp__btn"
            onClick={() => updatePrefs({ muted: !prefs.muted })}
            aria-label={prefs.muted ? "Unmute" : "Mute"}
          >
            {prefs.muted || prefs.volume === 0 ? (
              <VolumeX width={20} height={20} strokeWidth={2} aria-hidden="true" />
            ) : (
              <Volume2 width={20} height={20} strokeWidth={2} aria-hidden="true" />
            )}
          </button>
          <input
            type="range"
            className="vp__vol"
            aria-label="Volume"
            min={0}
            max={1}
            step={0.05}
            value={prefs.muted ? 0 : prefs.volume}
            aria-valuetext={`${Math.round((prefs.muted ? 0 : prefs.volume) * 100)}%`}
            style={{ ["--p" as string]: `${(prefs.muted ? 0 : prefs.volume) * 100}%` }}
            onChange={(event) => {
              const volume = Number(event.target.value);
              updatePrefs({ volume, muted: volume === 0 });
            }}
          />
          <span className="vp__time pc-tabular" aria-hidden="true">
            {clockTime(time)} / {clockTime(total)}
          </span>
          {chapter ? (
            <span className="vp__chap" aria-hidden="true">
              {chapter.title}
            </span>
          ) : null}
          <span className="vp__fill" />
          <Select
            className="vp__rate"
            aria-label="Playback speed"
            value={String(prefs.rate)}
            options={RATE_OPTIONS}
            align="end"
            onValueChange={(rate) => updatePrefs({ rate: Number(rate) })}
          >
            <span>{prefs.rate}×</span>
          </Select>
          <button
            type="button"
            className="vp__btn"
            aria-pressed={prefs.captions}
            onClick={() => updatePrefs({ captions: !prefs.captions })}
            aria-label="Captions"
          >
            <Captions width={20} height={20} strokeWidth={2} aria-hidden="true" />
          </button>
          {canFullscreen ? (
            <button
              type="button"
              className="vp__btn"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? "Exit full screen" : "Full screen"}
            >
              {isFullscreen ? (
                <Minimize width={20} height={20} strokeWidth={2} aria-hidden="true" />
              ) : (
                <Maximize width={20} height={20} strokeWidth={2} aria-hidden="true" />
              )}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
