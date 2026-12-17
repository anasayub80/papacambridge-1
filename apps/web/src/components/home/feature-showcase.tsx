"use client";

/*
 * Homepage feature showcase (owner brief, 17 Dec 2026): real captures of implemented features
 * around the hero, each opening its own demo in the hero lightbox.
 *
 * Media lives in `public/showcase/{id}/`, one set per theme, and only the active theme's files
 * are fetched:
 * - thumb-{theme}-{400|640|960}.{avif|webp}: the hero tile (16:9, under the tile's address bar);
 * - demo-{theme}.mp4: the desktop demo (1440×900 window, H.264, no sound), with poster-{theme}.webp;
 * - phone-{theme}-{n}.webp: one 390×844 phone screen per step, for phones and portrait tablets.
 * Everything is recorded from the prototype on synthetic content (see SHOWCASE_DISCLOSURE).
 */

import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import type { ShowcaseFeature, ShowcaseId, ShowcaseTheme } from "./showcase-data";

const THEMES: readonly ShowcaseTheme[] = ["light", "dark"];
const THUMB_WIDTHS = [400, 640, 960] as const;
/** Tile widths from site.css (.gx__item): 44vw up to 1060px, about 18vw above. */
const THUMB_SIZES = "(max-width: 1060px) 44vw, 19vw";
/** How long a phone screen stays before the slideshow moves on, in ms. */
export const SLIDE_MS = 3600;
/** Phone captures are 390×844 CSS pixels. */
export const SLIDE_ASPECT = 390 / 844;
/** Desktop demos are 1440×900. */
export const VIDEO_ASPECT = 16 / 10;

const dir = (id: ShowcaseId) => `/showcase/${id}`;
export const showcaseMedia = {
  thumb: (id: ShowcaseId, theme: ShowcaseTheme, width: number, ext: "avif" | "webp") => `${dir(id)}/thumb-${theme}-${width}.${ext}`,
  video: (id: ShowcaseId, theme: ShowcaseTheme) => `${dir(id)}/demo-${theme}.mp4`,
  poster: (id: ShowcaseId, theme: ShowcaseTheme) => `${dir(id)}/poster-${theme}.webp`,
  slide: (id: ShowcaseId, theme: ShowcaseTheme, step: number) => `${dir(id)}/phone-${theme}-${step + 1}.webp`,
};

/**
 * The hero tile: the sample previews' address bar (now with the route the capture comes from and
 * a "Prototype" tag) over a real capture. Both themes are in the markup; CSS shows the active
 * one, and the hidden one is lazy and `display: none`, so the browser fetches only the visible.
 */
export function ShowcaseThumb({ feature }: { feature: ShowcaseFeature }) {
  return (
    <div className="pv pv--shot" aria-hidden="true">
      <div className="pv__bar">
        <span className="pv__dots">
          <i />
          <i />
          <i />
        </span>
        <span className="pv__url">papacambridge · {feature.path}</span>
        <span className="pv__tag">Prototype</span>
      </div>
      <div className="pv__shot">
        {THEMES.map((theme) => (
          <picture key={theme} className={`art art--${theme}`}>
            <source
              type="image/avif"
              srcSet={THUMB_WIDTHS.map((w) => `${showcaseMedia.thumb(feature.id, theme, w, "avif")} ${w}w`).join(", ")}
              sizes={THUMB_SIZES}
            />
            {/* Plain markup: images.unoptimized, so next/image would only add runtime JS. */}
            <img
              src={showcaseMedia.thumb(feature.id, theme, 640, "webp")}
              srcSet={THUMB_WIDTHS.map((w) => `${showcaseMedia.thumb(feature.id, theme, w, "webp")} ${w}w`).join(", ")}
              sizes={THUMB_SIZES}
              width={960}
              height={540}
              alt=""
              loading="lazy"
              decoding="async"
              fetchPriority="low"
            />
          </picture>
        ))}
      </div>
    </div>
  );
}

/** Which step a time in the demo video belongs to, and how far through it (0–1). */
export function stepAt(feature: ShowcaseFeature, theme: ShowcaseTheme, time: number): { step: number; progress: number } {
  const { steps, duration } = feature.timing[theme];
  let step = 0;
  for (let i = 0; i < steps.length; i++) if (time >= steps[i]!.start) step = i;
  const start = step === 0 ? 0 : steps[step]!.start;
  const end = step + 1 < steps.length ? steps[step + 1]!.start : duration;
  return { step, progress: Math.min(1, Math.max(0, (time - start) / Math.max(0.1, end - start))) };
}

export type SeekRequest = { time: number; n: number };

/**
 * The demo inside the lightbox stage: the desktop video, or the phone slideshow. It never holds
 * the step itself: the lightbox does, so the controls and the keyboard drive both kinds alike.
 */
export function ShowcaseMedia({
  feature,
  theme,
  portrait,
  step,
  playing,
  seek,
  onTime,
  onFail,
}: {
  feature: ShowcaseFeature;
  theme: ShowcaseTheme;
  portrait: boolean;
  step: number;
  playing: boolean;
  seek: SeekRequest | null;
  onTime: (step: number, progress: number) => void;
  onFail: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const onTimeRef = useRef(onTime);
  useEffect(() => {
    onTimeRef.current = onTime;
  }, [onTime]);

  // Play and pause follow the controls. A browser may refuse to start (data saver, policies):
  // the demo then simply stays paused on its frame and the play button still works.
  useEffect(() => {
    const v = video.current;
    if (!v || portrait) return;
    if (playing) {
      const started = v.play?.();
      if (started && typeof started.catch === "function") started.catch(() => {});
    } else {
      v.pause?.();
    }
  }, [playing, portrait]);

  // A layout effect, so the frame loop below never reads the old time after a step was chosen.
  useLayoutEffect(() => {
    const v = video.current;
    if (!v || portrait || !seek) return;
    try {
      v.currentTime = seek.time;
    } catch {
      /* not seekable yet: the metadata handler below places it */
    }
  }, [seek, portrait]);

  // While the video plays, report its step and progress every frame (the dock fills its segment).
  useEffect(() => {
    if (portrait || !playing) return;
    let frame = 0;
    const tick = () => {
      const v = video.current;
      if (v) {
        const at = stepAt(feature, theme, v.currentTime);
        onTimeRef.current(at.step, at.progress);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [portrait, playing, feature, theme]);

  // The next phone screen is fetched while this one shows, so the change never waits.
  useEffect(() => {
    if (!portrait) return;
    const next = (step + 1) % feature.steps.length;
    const img = new Image();
    img.src = showcaseMedia.slide(feature.id, theme, next);
  }, [portrait, step, feature, theme]);

  if (portrait) {
    return (
      <div className="gx__slides" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={`${theme}-${step}`}
          className="gx__slide"
          src={showcaseMedia.slide(feature.id, theme, step)}
          width={780}
          height={1688}
          alt=""
          decoding="async"
          onError={onFail}
        />
      </div>
    );
  }

  return (
    <video
      ref={video}
      key={`${feature.id}-${theme}`}
      className="gx__video"
      src={showcaseMedia.video(feature.id, theme)}
      poster={showcaseMedia.poster(feature.id, theme)}
      muted
      playsInline
      loop
      preload="auto"
      aria-hidden="true"
      tabIndex={-1}
      disablePictureInPicture
      onLoadedMetadata={(e) => {
        // Paused (reduced motion, or the browser would not autoplay): show the step's result.
        const v = e.currentTarget;
        if (seek) v.currentTime = seek.time;
        else if (!playing) v.currentTime = feature.timing[theme].steps[step]?.still ?? 0;
      }}
      onError={onFail}
    />
  );
}

/** The demo's own controls: play or pause, previous and next step, one segment per step. */
export function ShowcaseControls({
  feature,
  step,
  playing,
  portrait,
  onToggle,
  onStep,
  onPrev,
  onNext,
  onSlideEnd,
}: {
  feature: ShowcaseFeature;
  step: number;
  playing: boolean;
  portrait: boolean;
  onToggle: () => void;
  onStep: (step: number) => void;
  onPrev: () => void;
  onNext: () => void;
  onSlideEnd: () => void;
}) {
  const total = feature.steps.length;
  return (
    <div className="gx__controls gx__controls--demo">
      <button type="button" className="gx__ctl" aria-label={playing ? "Pause demo" : "Play demo"} onClick={onToggle}>
        {playing ? (
          <Pause width={18} height={18} strokeWidth={2} aria-hidden="true" />
        ) : (
          <Play width={18} height={18} strokeWidth={2} aria-hidden="true" />
        )}
      </button>
      <button type="button" className="gx__ctl" aria-label="Previous step" onClick={onPrev}>
        <ChevronLeft width={20} height={20} strokeWidth={2} aria-hidden="true" />
      </button>
      <span className="gx__segs">
        {feature.steps.map((title, i) => (
          <button
            key={title}
            type="button"
            className={`gx__seg${i < step ? " is-done" : ""}${i === step ? " is-on" : ""}`}
            aria-label={`Step ${i + 1} of ${total}: ${title}`}
            aria-current={i === step ? "step" : undefined}
            onClick={() => onStep(i)}
          >
            <span className="gx__seg-bar">
              {i === step ? (
                <span
                  key={portrait ? `slide-${step}` : "video"}
                  className={`gx__seg-fill${portrait ? " is-timed" : ""}`}
                  style={portrait ? { animationDuration: `${SLIDE_MS}ms`, animationPlayState: playing ? "running" : "paused" } : undefined}
                  onAnimationEnd={portrait ? onSlideEnd : undefined}
                />
              ) : null}
            </span>
          </button>
        ))}
      </span>
      <button type="button" className="gx__ctl" aria-label="Next step" onClick={onNext}>
        <ChevronRight width={20} height={20} strokeWidth={2} aria-hidden="true" />
      </button>
    </div>
  );
}

/** Phones and portrait tablets get the phone screens; wider windows get the desktop video. */
const PORTRAIT_QUERY = "(max-width: 720px), (orientation: portrait) and (max-width: 1060px)";

function subscribePortrait(callback: () => void): () => void {
  if (typeof window.matchMedia !== "function") return () => {};
  const mq = window.matchMedia(PORTRAIT_QUERY);
  mq.addEventListener?.("change", callback);
  return () => mq.removeEventListener?.("change", callback);
}

export function usePortraitStage(): boolean {
  return useSyncExternalStore(
    subscribePortrait,
    () => typeof window.matchMedia === "function" && window.matchMedia(PORTRAIT_QUERY).matches,
    () => false,
  );
}
