"use client";

import { useBoard } from "@/context/board-provider";
import { useSearch } from "@/context/search-provider";
import { useTheme } from "@/context/theme-provider";
import type { SearchableItem } from "@/data/synthetic-catalog";
import { ArrowRight, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { runSyntheticSearch } from "../search/search-engine";
import { searchExamples } from "../search/search-shared";
import { BoardDiscoverySection } from "./board-discovery";
import {
  ShowcaseControls,
  ShowcaseMedia,
  ShowcaseThumb,
  SLIDE_ASPECT,
  VIDEO_ASPECT,
  usePortraitStage,
  type SeekRequest,
} from "./feature-showcase";
import { SHOWCASE, SHOWCASE_DISCLOSURE, type ShowcaseFeature, type ShowcaseId } from "./showcase-data";

const SUGGESTIONS_ID = "hero-search-suggestions";
const SEARCH_ALL_OPTION_ID = "hero-opt-search-all";

/*
 * Five feature previews around the headline: real captures of implemented features (owner brief,
 * 17 Dec 2026), in the places the sample screens had. Wide screens place them in percentages of
 * the hero (lg, then md at 1240px and below), widths in vw. At 1060px and below they sit in bands
 * above and below the copy; phones (720px and below) drop the top band so the headline, search
 * and board picker come first. Previews are never in the way: they sit behind the copy and come
 * after it in the tab order. Each opens its own demo in the lightbox.
 */
type Tile = {
  feature: ShowcaseId;
  lg: [x: number, y: number, w: number];
  md: [x: number, y: number, w: number];
  sm?: { x: number; w: number; top?: number; bottom?: number };
  depth: number;
  float: [duration: number, delay: number, dir: 1 | -1];
};

const TILES: Tile[] = [
  { feature: "finder", lg: [2, 10, 18], md: [2, 10, 19], sm: { x: 4, w: 44, top: 16 }, depth: 0, float: [9, 0, 1] },
  { feature: "viewer", lg: [80, 9, 18], md: [79, 8, 19], sm: { x: 52, w: 44, top: 40 }, depth: 0.1, float: [12, -1.7, -1] },
  { feature: "answer", lg: [80, 67, 18], md: [80, 70, 18], sm: { x: 52, w: 44, bottom: 16 }, depth: 0.2, float: [10, -3.4, 1] },
  { feature: "mcq", lg: [2, 64, 18], md: [2, 68, 18], sm: { x: 4, w: 44, bottom: 40 }, depth: 0.05, float: [13, -5.1, -1] },
  { feature: "course", lg: [86, 38, 12], md: [83, 37, 15], depth: 0.15, float: [11, -6.8, 1] },
];

const FEATURES = new Map<ShowcaseId, ShowcaseFeature>(SHOWCASE.map((f) => [f.id, f]));
const featureOf = (tile: Tile): ShowcaseFeature => FEATURES.get(tile.feature)!;

const TITLE = ["Your", "exams.", "Your", "preparation."];
const SUBTITLE: { w: string; b?: boolean }[] = [
  ..."Find past papers, notes and courses for".split(" ").map((w) => ({ w })),
  ..."your exam board,".split(" ").map((w) => ({ w, b: true })),
  ..."by subject or syllabus code.".split(" ").map((w) => ({ w })),
];

const EASE = "cubic-bezier(.2, 0, 0, 1)";
const DURATION = 600;

type Rect = { left: number; top: number; width: number; height: number };

/** The largest box of the demo's shape that fits between the caption, the close button and the
 * controls (both measured, so a longer description or wrapped controls never overlap it). */
function stageRect(aspect: number, dialog: HTMLElement | null): Rect {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const small = vw <= 720;
  const side = small ? 16 : vw <= 1060 ? 32 : 120;
  const gap = small ? 12 : 20;
  const cap = dialog?.querySelector(".gx__caption")?.getBoundingClientRect();
  const dock = dialog?.querySelector(".gx__dock")?.getBoundingClientRect();
  const top = (cap && cap.height ? cap.bottom : small ? 64 : 84) + gap;
  const bottom = (dock && dock.height ? dock.top : vh - (small ? 96 : 112)) - gap;
  const availW = Math.min(vw - side * 2, 1440);
  const availH = Math.max(0, bottom - top);
  const width = Math.max(0, Math.min(availW, availH * aspect));
  const height = width / aspect;
  return { left: (vw - width) / 2, top: top + (availH - height) / 2, width, height };
}

const px = (r: Rect) => ({ left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
const reducedMotion = () =>
  typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
/** A tile can be hidden by the layout (the top band on phones, the course tile below 1060px). */
const shown = (el: HTMLElement | null | undefined): el is HTMLElement =>
  Boolean(el) && window.getComputedStyle(el!).display !== "none";

/** Floating previews plus the full-size lightbox. The dialog is only in the page while open. */
function HeroPreviews({ rootRef }: { rootRef: React.RefObject<HTMLElement | null> }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const busy = useRef(false);
  const opener = useRef(0);
  const [active, setActive] = useState<number | null>(null);
  const [phase, setPhase] = useState<"idle" | "open" | "closing">("idle");
  const [swap, setSwap] = useState(0);
  // The demo: which step shows, whether it plays, and where the video should jump to.
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [seek, setSeek] = useState<SeekRequest | null>(null);
  const [failed, setFailed] = useState<"none" | "video" | "all">("none");
  const { resolved: theme } = useTheme();
  const portraitStage = usePortraitStage();
  // Phones and portrait tablets get the phone screens; so does a desktop whose video will not load.
  const slides = portraitStage || failed !== "none";
  const aspect = slides ? SLIDE_ASPECT : VIDEO_ASPECT;

  // The hero section carries the open/closing state so its CSS can fade the copy and tiles.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    root.classList.toggle("open", phase === "open");
    root.classList.toggle("closing", phase === "closing");
  }, [phase, rootRef]);

  // The close button becomes visible with the open state; that is when it can take focus.
  useEffect(() => {
    if (phase === "open") dialog.current?.querySelector<HTMLButtonElement>(".gx__close")?.focus({ preventScroll: true });
  }, [phase]);

  // Each preview drifts up at its own depth while the page scrolls (one rAF per frame at most).
  useEffect(() => {
    const root = rootRef.current;
    if (!root || reducedMotion()) return;
    let frame = 0;
    const update = () => {
      const y = window.scrollY;
      if (y < window.innerHeight * 1.5) root.style.setProperty("--scroll", String(Math.round(y)));
    };
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, [rootRef]);

  const tileRect = (i: number): Rect => {
    const media = items.current[i]?.querySelector(".gx__media");
    const r = media?.getBoundingClientRect();
    return r ? { left: r.left, top: r.top, width: r.width, height: r.height } : stageRect(aspect, dialog.current);
  };

  const finish = useCallback((index: number | null) => {
    const d = dialog.current;
    if (d?.open) {
      if (typeof d.close === "function") d.close();
      else d.removeAttribute("open");
    }
    document.documentElement.style.overflow = "";
    setPhase("idle");
    setActive(null);
    setSwap(0);
    setPlaying(false);
    setSeek(null);
    setFailed("none");
    busy.current = false;
    if (index !== null) {
      // Focus goes back to the demo's tile, or to the one that opened the lightbox when the
      // layout hides that tile.
      const tile = items.current[index];
      (shown(tile) ? tile : items.current[opener.current])?.focus({ preventScroll: true });
    }
  }, []);

  /** Runs the stage animation and calls `done` once: when it finishes, or after a short timer if
   * the browser pauses animations (a hidden tab), so the lightbox can never get stuck. */
  const animateStage = (s: HTMLElement, from: Rect, to: Rect, fill: FillMode, done: (a: Animation) => void) => {
    const a = s.animate([px(from), px(to)], { duration: DURATION, easing: EASE, fill });
    let ended = false;
    const end = () => {
      if (ended) return;
      ended = true;
      window.clearTimeout(timer);
      done(a);
    };
    const timer = window.setTimeout(end, DURATION + 250);
    a.onfinish = end;
  };

  const open = (i: number) => {
    if (busy.current || active !== null) return;
    busy.current = true;
    opener.current = i;
    setStep(0);
    setSeek(null);
    setFailed("none");
    // Demos play by themselves, except with reduced motion: then nothing moves until asked.
    setPlaying(!reducedMotion());
    setActive(i);
  };

  // Once the dialog is in the page: show it modally, then grow the stage out of the tile.
  useLayoutEffect(() => {
    if (active === null || phase !== "idle") return;
    const d = dialog.current;
    const s = stage.current;
    if (!d || !s) return;
    if (!d.open) {
      if (typeof d.showModal === "function") d.showModal();
      else d.setAttribute("open", "");
    }
    document.documentElement.style.overflow = "hidden";
    // Without motion the stage is simply placed and the lightbox is ready at once.
    if (reducedMotion() || typeof s.animate !== "function") {
      Object.assign(s.style, px(stageRect(aspect, d)));
      busy.current = false;
      setPhase("open");
      return;
    }
    // Otherwise wait a frame so the stage holds the new preview before it moves (with a timer in
    // case frames are paused).
    let started = false;
    const start = () => {
      if (started) return;
      started = true;
      setPhase("open");
      const from = tileRect(active);
      const to = stageRect(aspect, d);
      Object.assign(s.style, px(to));
      animateStage(s, from, to, "none", () => {
        busy.current = false;
      });
    };
    const frame = requestAnimationFrame(start);
    const timer = window.setTimeout(start, 120);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
    // Runs once per opening; `phase` moves on to "open" inside the frame.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  const close = useCallback(() => {
    if (busy.current || active === null) return;
    const s = stage.current;
    // A hidden tile has no place to shrink into: the lightbox then just closes.
    if (!s || reducedMotion() || typeof s.animate !== "function" || !shown(items.current[active])) {
      finish(active);
      return;
    }
    busy.current = true;
    setPhase("closing");
    setPlaying(false);
    const from = s.getBoundingClientRect();
    animateStage(s, from, tileRect(active), "forwards", (a) => {
      finish(active);
      a.cancel();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, finish, aspect]);

  const current = active === null ? null : featureOf(TILES[active]!);
  const steps = current?.steps.length ?? 0;

  /** Show one step: the video jumps to it (to its start while playing, else to its result). */
  const goStep = (i: number, feature = current, keepPlaying = playing) => {
    if (!feature) return;
    const timing = feature.timing[theme].steps[i];
    setStep(i);
    // Paused, the video shows the step's result, so its segment reads as complete.
    dock.current?.style.setProperty("--seg", keepPlaying ? "0" : "1");
    if (timing) setSeek((prev) => ({ time: keepPlaying ? (i === 0 ? 0 : timing.start) : timing.still, n: (prev?.n ?? 0) + 1 }));
  };

  /** Another feature's demo; `last` opens it on its last step (going back from a first step). */
  const stepFeature = (d: number, last = false) => {
    if (active === null || busy.current) return;
    const next = (active + d + TILES.length) % TILES.length;
    const feature = featureOf(TILES[next]!);
    setActive(next);
    setSwap((n) => n + 1);
    setFailed("none");
    if (last) goStep(feature.steps.length - 1, feature);
    else {
      setStep(0);
      setSeek(null);
      dock.current?.style.setProperty("--seg", "0");
    }
  };

  const nextStep = () => (step + 1 < steps ? goStep(step + 1) : stepFeature(1));
  const prevStep = () => (step > 0 ? goStep(step - 1) : stepFeature(-1, true));

  // The video reports its time; the dock's segment follows it without re-rendering the page.
  const onTime = useCallback((at: number, progress: number) => {
    setStep((prev) => (prev === at ? prev : at));
    dock.current?.style.setProperty("--seg", String(progress));
  }, []);

  // Keep the stage centred and sized when the window, the demo or its caption changes.
  useLayoutEffect(() => {
    if (phase !== "open") return;
    const place = () => {
      if (stage.current) Object.assign(stage.current.style, px(stageRect(aspect, dialog.current)));
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [phase, aspect, active]);

  // Never leave the page scroll-locked if the hero unmounts mid-animation.
  useEffect(
    () => () => {
      document.documentElement.style.overflow = "";
    },
    [],
  );

  return (
    <>
      <div className="gx__floaters">
        {TILES.map((t, i) => {
          const style = {
            "--x": t.lg[0],
            "--y": t.lg[1],
            "--w": t.lg[2],
            "--x-md": t.md[0],
            "--y-md": t.md[1],
            "--w-md": t.md[2],
            "--x-sm": t.sm?.x ?? 0,
            "--w-sm": t.sm?.w ?? 0,
            "--top-sm": t.sm?.top === undefined ? "auto" : `${t.sm.top}px`,
            "--bottom-sm": t.sm?.bottom === undefined ? "auto" : `${t.sm.bottom}px`,
            "--enter-delay": `${300 + i * 120}ms`,
            "--float-duration": `${t.float[0]}s`,
            "--float-delay": `${t.float[1]}s`,
            "--float-x": t.float[2],
            "--depth": t.depth,
          } as React.CSSProperties;
          const cls = [
            "gx__item",
            active === i ? "is-active" : "",
            t.sm ? "" : "gx__item--lg",
            t.sm?.top !== undefined ? "gx__item--top" : "",
          ]
            .filter(Boolean)
            .join(" ");
          return (
            <button
              key={t.feature}
              ref={(el) => {
                items.current[i] = el;
              }}
              type="button"
              className={cls}
              style={style}
              onClick={() => open(i)}
              aria-label={`View feature demo: ${featureOf(t).label}`}
              aria-haspopup="dialog"
            >
              <span className="gx__enter">
                <span className="gx__float">
                  <span className="gx__media">
                    <ShowcaseThumb feature={featureOf(t)} />
                  </span>
                  <span className="gx__expand" aria-hidden="true">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M14 4h6v6M10 20H4v-6M20 4l-6.5 6.5M4 20l6.5-6.5" />
                    </svg>
                  </span>
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {current ? (
        <dialog
          ref={dialog}
          className="gx__lightbox"
          aria-label="Feature demos"
          aria-describedby="gx-caption"
          onCancel={(e) => {
            e.preventDefault();
            close();
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              close();
            } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
              e.preventDefault();
              if (e.key === "ArrowLeft") prevStep();
              else nextStep();
            } else if (e.key === " " && !(e.target instanceof HTMLButtonElement)) {
              // Space plays or pauses, except on a button, where it presses that button.
              e.preventDefault();
              setPlaying((p) => !p);
            }
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <div className="gx__caption" id="gx-caption">
            <p>
              <b>{current.label}</b> · {current.description}
            </p>
            <p className="gx__note">{SHOWCASE_DISCLOSURE}</p>
          </div>
          <div className={`gx__stage${slides ? " gx__stage--phone" : ""}`} ref={stage}>
            <div className={`gx__pan${swap ? " is-swap" : ""}`} key={`${current.id}-${swap}`}>
              {failed === "all" ? (
                <p className="gx__fail">This demo could not load. {current.description}</p>
              ) : (
                <ShowcaseMedia
                  feature={current}
                  theme={theme}
                  portrait={slides}
                  step={step}
                  playing={playing && phase !== "closing"}
                  seek={seek}
                  onTime={onTime}
                  onFail={() => setFailed((f) => (f === "none" && !portraitStage ? "video" : "all"))}
                />
              )}
            </div>
          </div>
          <div className="gx__dock" ref={dock}>
            <p className="gx__step" aria-live={playing ? "off" : "polite"}>
              <span>
                Step {step + 1} of {steps}
              </span>{" "}
              · {current.steps[step]}
            </p>
            <div className="gx__bar">
              <ShowcaseControls
                feature={current}
                step={step}
                playing={playing}
                portrait={slides}
                onToggle={() => setPlaying((p) => !p)}
                onStep={(i) => goStep(i)}
                onPrev={prevStep}
                onNext={nextStep}
                onSlideEnd={() => goStep((step + 1) % steps)}
              />
              <div className="gx__controls">
                <button type="button" className="gx__ctl" aria-label="Previous feature" onClick={() => stepFeature(-1)}>
                  <ChevronLeft width={20} height={20} strokeWidth={2} aria-hidden="true" />
                </button>
                <span className="gx__count" aria-live="polite">
                  {`${(active ?? 0) + 1} / ${TILES.length}`}
                </span>
                <button type="button" className="gx__ctl" aria-label="Next feature" onClick={() => stepFeature(1)}>
                  <ChevronRight width={20} height={20} strokeWidth={2} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
          <button type="button" className="gx__close" aria-label="Close feature demo" onClick={close}>
            <X width={20} height={20} strokeWidth={2} aria-hidden="true" />
          </button>
        </dialog>
      ) : null}
    </>
  );
}

export function HeroSection() {
  const router = useRouter();
  const rootRef = useRef<HTMLElement>(null);
  const { selectedBoard, selectedBoardSlug } = useBoard();
  const [inlineQuery, setInlineQuery] = useState("");
  const [inlineFocused, setInlineFocused] = useState(false);
  // Escape hides the suggestions without leaving the field; typing or arrows bring them back.
  const [suggestionsDismissed, setSuggestionsDismissed] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const { openSearch } = useSearch();

  // Suggestions come from the chosen board only; with no board chosen there are none, and the
  // search dialog asks for the board first.
  const inlineResults = useMemo(() => {
    if (!inlineQuery.trim() || !selectedBoardSlug) return [];
    return runSyntheticSearch({
      query: inlineQuery,
      board: selectedBoardSlug,
      limit: 5,
    });
  }, [inlineQuery, selectedBoardSlug]);

  const hasQuery = inlineQuery.trim().length > 0;
  const listOpen = inlineFocused && hasQuery && !suggestionsDismissed;
  // Options are the matches followed by one "search everything" option that opens the dialog.
  const optionCount = inlineResults.length + 1;
  const clampedIndex = Math.min(activeIndex, optionCount - 1);
  const optionId = (index: number) => {
    const item = inlineResults[index];
    return item ? `hero-opt-${item.id}` : SEARCH_ALL_OPTION_ID;
  };

  const updateQuery = (next: string) => {
    setInlineQuery(next);
    setActiveIndex(0);
    setSuggestionsDismissed(false);
  };

  const handleSelectInline = (item: SearchableItem) => {
    setInlineFocused(false);
    router.push(item.href);
  };

  const activateOption = (index: number) => {
    const item = inlineResults[index];
    if (item) {
      handleSelectInline(item);
    } else {
      openSearch(inlineQuery);
    }
  };

  const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (!hasQuery) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const stepBy = event.key === "ArrowDown" ? 1 : -1;
      if (!listOpen) {
        setSuggestionsDismissed(false);
        setActiveIndex(stepBy === 1 ? 0 : optionCount - 1);
        return;
      }
      setActiveIndex((clampedIndex + stepBy + optionCount) % optionCount);
    } else if (event.key === "Escape" && listOpen) {
      // Keep the typed query; a second Escape falls through to the browser's clear.
      event.preventDefault();
      setSuggestionsDismissed(true);
    }
  };

  const optionMouseProps = (index: number) => ({
    // Keep focus in the input so the list stays open until the click lands.
    onMouseDown: (event: React.MouseEvent) => event.preventDefault(),
    onMouseEnter: () => setActiveIndex(index),
    onClick: () => activateOption(index),
  });

  return (
    <section className="gx" ref={rootRef} aria-labelledby="hero-heading">
      {/* The copy comes first in the page so keyboard and screen reader users reach the search
          and board picker before any preview. */}
      <div className="gx__content">
        <h1 id="hero-heading" className="gx__title">
          {/* Screen readers get the sentence once; the animated words are hidden from them. */}
          <span className="sr-only">{TITLE.join(" ")}</span>
          <span className="gx__line" aria-hidden="true">
            {TITLE.slice(0, 2).map((w, i) => (
              <span key={`${w}-${i}`} style={{ "--i": i } as React.CSSProperties}>
                {w}
              </span>
            )).flatMap((el, i) => (i ? [" ", el] : [el]))}
          </span>{" "}
          <span className="gx__line gx__accent" aria-hidden="true">
            {TITLE.slice(2).map((w, i) => (
              <span key={`${w}-${i}`} style={{ "--i": i + 2 } as React.CSSProperties}>
                {w}
              </span>
            )).flatMap((el, i) => (i ? [" ", el] : [el]))}
          </span>
        </h1>
        <p className="gx__subtitle">
          <span className="sr-only">{SUBTITLE.map(({ w }) => w).join(" ")}</span>
          {SUBTITLE.map(({ w, b }, i) => {
            const word = (
              <span key={i} style={{ "--i": i } as React.CSSProperties} aria-hidden="true">
                {w}
              </span>
            );
            return [i ? " " : null, b ? <strong key={`b${i}`}>{word}</strong> : word];
          })}
        </p>

        {/* Search-first: inline suggestions anchor to the field, the shared dialog handles the rest.
            Keyboard users stay in the input: Up/Down move the active option
            (aria-activedescendant), Enter opens it, Escape hides the list. */}
        <form
          className="gx__search"
          role="search"
          aria-label="Search PapaCambridge"
          onSubmit={(e) => {
            e.preventDefault();
            if (listOpen) {
              activateOption(clampedIndex);
            } else {
              openSearch(inlineQuery);
            }
          }}
        >
          <div className="gx__field">
            <label htmlFor="hero-global-search" className="sr-only">
              Search subjects, syllabus codes, past papers or courses
            </label>
            <Search width={20} height={20} strokeWidth={2} aria-hidden="true" />
            <input
              id="hero-global-search"
              type="search"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={listOpen}
              aria-controls={listOpen ? SUGGESTIONS_ID : undefined}
              aria-activedescendant={listOpen ? optionId(clampedIndex) : undefined}
              value={inlineQuery}
              autoComplete="off"
              enterKeyHint="search"
              onFocus={() => {
                setInlineFocused(true);
                setSuggestionsDismissed(false);
              }}
              onBlur={() => {
                window.setTimeout(() => setInlineFocused(false), 160);
              }}
              onChange={(e) => updateQuery(e.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder={selectedBoard ? `Search ${selectedBoard.code} subjects, papers or codes…` : "Search subjects, papers or syllabus codes…"}
            />
            {inlineQuery ? (
              <button type="button" className="gx__clear" aria-label="Clear search" onClick={() => updateQuery("")}>
                <X width={18} height={18} strokeWidth={2} aria-hidden="true" />
              </button>
            ) : (
              <kbd className="kbd gx__kbd" aria-hidden="true" onClick={() => openSearch(inlineQuery)}>
                ⌘K
              </kbd>
            )}
            <button type="submit" className="gx__submit">
              <Search className="gx__submit-ic" width={18} height={18} strokeWidth={2.2} aria-hidden="true" />
              <span>Search</span>
            </button>
          </div>

          {listOpen ? (
            <div className="gx__suggest float-surface">
              {inlineResults.length > 0 ? (
                <div id={SUGGESTIONS_ID} role="listbox" aria-label="Quick search suggestions">
                  {inlineResults.map((item, idx) => (
                    <button
                      key={item.id}
                      id={optionId(idx)}
                      type="button"
                      role="option"
                      aria-selected={idx === clampedIndex}
                      tabIndex={-1}
                      {...optionMouseProps(idx)}
                      className="gx__opt"
                    >
                      <span className="min-w-0">
                        <span className="gx__opt-title">{item.title}</span>
                        <span className="gx__opt-sub">{item.subtitle}</span>
                      </span>
                    </button>
                  ))}
                  <button
                    id={SEARCH_ALL_OPTION_ID}
                    type="button"
                    role="option"
                    aria-selected={clampedIndex === inlineResults.length}
                    tabIndex={-1}
                    {...optionMouseProps(inlineResults.length)}
                    className="gx__opt gx__opt--all"
                  >
                    <span>View all results for &ldquo;{inlineQuery}&rdquo;</span>
                    <ArrowRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <div className="gx__nomatch">
                  <span>
                    {selectedBoard ? <>No {selectedBoard.code} matches for &ldquo;{inlineQuery}&rdquo;.</> : <>Choose your exam board below to search.</>}
                  </span>
                  <div id={SUGGESTIONS_ID} role="listbox" aria-label="Quick search suggestions">
                    <button
                      id={SEARCH_ALL_OPTION_ID}
                      type="button"
                      role="option"
                      aria-selected={true}
                      tabIndex={-1}
                      {...optionMouseProps(0)}
                    >
                      Browse filters
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </form>

        {/* The chosen board's own examples (search never crosses boards); none until a board is chosen. */}
        {selectedBoard ? (
          <div className="gx__popular">
            <span>Try:</span>
            {searchExamples(selectedBoard)
              .slice(0, 4)
              .map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => {
                    updateQuery(example);
                    openSearch(example);
                  }}
                >
                  {example}
                </button>
              ))}
          </div>
        ) : null}

        <BoardDiscoverySection />
      </div>

      <HeroPreviews rootRef={rootRef} />
    </section>
  );
}
