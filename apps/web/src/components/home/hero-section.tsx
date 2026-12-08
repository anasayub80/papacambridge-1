"use client";

import { useBoard } from "@/context/board-provider";
import { useSearch } from "@/context/search-provider";
import type { SearchableItem } from "@/data/synthetic-catalog";
import { ArrowRight, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { runSyntheticSearch } from "../search/search-engine";
import { BoardDiscoverySection } from "./board-discovery";
import { PREVIEW_INFO, ProductPreview, type PreviewName } from "./product-preview";
import { ThemeArt, type ArtName } from "./theme-art";

const QUICK_SEARCH_CHIPS = [
  { label: "0610 Biology", query: "0610" },
  { label: "0580/42/M/J/26", query: "0580/42/M/J/26" },
  { label: "Edexcel 4BI1", query: "Edexcel 4BI1" },
  { label: "Crash Courses", query: "Crash Course" },
] as const;

const SUGGESTIONS_ID = "hero-search-suggestions";
const SEARCH_ALL_OPTION_ID = "hero-opt-search-all";

/*
 * Five sample previews around the headline. Wide screens place them in percentages of the hero
 * (lg, then md at 1240px and below), widths in vw. At 1060px and below they sit in bands above
 * and below the copy; phones (720px and below) drop the top band so the headline, search and
 * board picker come first. Previews are never in the way: they sit behind the copy and come
 * after it in the tab order. One tile is artwork from the asset pack (study resources) rather than
 * a sample screen; it is labelled as an illustration, never as a product preview.
 */
type Tile = {
  preview: PreviewName;
  /** Shows this asset-pack illustration instead of the sample screen. */
  art?: ArtName;
  lg: [x: number, y: number, w: number];
  md: [x: number, y: number, w: number];
  sm?: { x: number; w: number; top?: number; bottom?: number };
  depth: number;
  float: [duration: number, delay: number, dir: 1 | -1];
};

const TILES: Tile[] = [
  { preview: "finder", lg: [2, 10, 18], md: [2, 10, 19], sm: { x: 4, w: 44, top: 16 }, depth: 0, float: [9, 0, 1] },
  { preview: "compare", lg: [80, 9, 18], md: [79, 8, 19], sm: { x: 52, w: 44, top: 40 }, depth: 0.1, float: [12, -1.7, -1] },
  { preview: "pro", lg: [80, 67, 18], md: [80, 70, 18], sm: { x: 52, w: 44, bottom: 16 }, depth: 0.2, float: [10, -3.4, 1] },
  { preview: "resources", art: "studyBooks", lg: [2, 64, 18], md: [2, 68, 18], sm: { x: 4, w: 44, bottom: 40 }, depth: 0.05, float: [13, -5.1, -1] },
  { preview: "course", lg: [86, 38, 12], md: [83, 37, 15], depth: 0.15, float: [11, -6.8, 1] },
];

/** What a tile is called and what its lightbox caption says. */
function tileInfo(tile: Tile): { label: string; caption: string; kind: string } {
  if (tile.art) {
    return {
      label: "Study resources",
      caption: "Past papers, revision books and video lessons",
      kind: "Illustration, not a product screen.",
    };
  }
  return { ...PREVIEW_INFO[tile.preview], kind: "Sample preview, not a live feature." };
}

function TileMedia({ tile }: { tile: Tile }) {
  if (tile.art) {
    return (
      <span className="gx__art" aria-hidden="true">
        <ThemeArt name={tile.art} />
      </span>
    );
  }
  return <ProductPreview name={tile.preview} />;
}

const TITLE = ["Your", "exams.", "Your", "preparation."];
const SUBTITLE: { w: string; b?: boolean }[] = [
  ..."Find past papers, notes and courses for".split(" ").map((w) => ({ w })),
  ..."your exam board,".split(" ").map((w) => ({ w, b: true })),
  ..."by subject or syllabus code.".split(" ").map((w) => ({ w })),
];

const EASE = "cubic-bezier(.2, 0, 0, 1)";
const DURATION = 600;

type Rect = { left: number; top: number; width: number; height: number };

/** The largest 16:10 box that fits between the caption, the close button and the controls. */
function stageRect(): Rect {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const small = vw <= 720;
  const [top, side, bottom] = small ? [80, 16, 24] : [96, 120, 32];
  const controls = 40 + 24;
  const availW = Math.min(vw - side * 2, 1440);
  const availH = vh - top - bottom - controls;
  const width = Math.max(0, Math.min(availW, availH * 1.6));
  const height = width / 1.6;
  return { left: (vw - width) / 2, top: top + (availH - height) / 2, width, height };
}

const px = (r: Rect) => ({ left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
const reducedMotion = () =>
  typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Floating previews plus the full-size lightbox. The dialog is only in the page while open. */
function HeroPreviews({ rootRef }: { rootRef: React.RefObject<HTMLElement | null> }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const busy = useRef(false);
  const [active, setActive] = useState<number | null>(null);
  const [phase, setPhase] = useState<"idle" | "open" | "closing">("idle");
  const [swap, setSwap] = useState(0);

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
    return r ? { left: r.left, top: r.top, width: r.width, height: r.height } : stageRect();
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
    busy.current = false;
    if (index !== null) items.current[index]?.focus({ preventScroll: true });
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
      Object.assign(s.style, px(stageRect()));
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
      const to = stageRect();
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
    if (!s || reducedMotion() || typeof s.animate !== "function") {
      finish(active);
      return;
    }
    busy.current = true;
    setPhase("closing");
    const from = s.getBoundingClientRect();
    animateStage(s, from, tileRect(active), "forwards", (a) => {
      finish(active);
      a.cancel();
    });
  }, [active, finish]);

  const step = (d: number) => {
    if (active === null || busy.current) return;
    setActive((active + d + TILES.length) % TILES.length);
    setSwap((n) => n + 1);
  };

  // Keep the stage centred if the window changes size while it is open.
  useEffect(() => {
    if (phase !== "open") return;
    const onResize = () => {
      if (stage.current) Object.assign(stage.current.style, px(stageRect()));
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [phase]);

  // Never leave the page scroll-locked if the hero unmounts mid-animation.
  useEffect(
    () => () => {
      document.documentElement.style.overflow = "";
    },
    [],
  );

  const current = active === null ? null : TILES[active];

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
              key={t.preview}
              ref={(el) => {
                items.current[i] = el;
              }}
              type="button"
              className={cls}
              style={style}
              onClick={() => open(i)}
              aria-label={`${t.art ? "View illustration" : "View sample preview"}: ${tileInfo(t).label}`}
              aria-haspopup="dialog"
            >
              <span className="gx__enter">
                <span className="gx__float">
                  <span className="gx__media">
                    <TileMedia tile={t} />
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
          aria-label="Sample previews"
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
              step(e.key === "ArrowLeft" ? -1 : 1);
            }
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <p className="gx__caption" id="gx-caption">
            <b>{tileInfo(current).label}</b> · {tileInfo(current).kind} {tileInfo(current).caption}.
          </p>
          <div className="gx__stage" ref={stage}>
            <div className={`gx__pan${swap ? " is-swap" : ""}`} key={`${current.preview}-${swap}`}>
              <TileMedia tile={current} />
            </div>
          </div>
          <div className="gx__controls">
            <button type="button" className="gx__ctl" aria-label="Previous preview" onClick={() => step(-1)}>
              <ChevronLeft width={20} height={20} strokeWidth={2} aria-hidden="true" />
            </button>
            <span className="gx__count" aria-live="polite">
              {`${(active ?? 0) + 1} / ${TILES.length}`}
            </span>
            <button type="button" className="gx__ctl" aria-label="Next preview" onClick={() => step(1)}>
              <ChevronRight width={20} height={20} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
          <button type="button" className="gx__close" aria-label="Close preview" onClick={close}>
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
  const { boardSlug, setBoardSlug } = useBoard();
  const [inlineQuery, setInlineQuery] = useState("");
  const [inlineFocused, setInlineFocused] = useState(false);
  // Escape hides the suggestions without leaving the field; typing or arrows bring them back.
  const [suggestionsDismissed, setSuggestionsDismissed] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const { openSearch } = useSearch();

  const inlineResults = useMemo(() => {
    if (!inlineQuery.trim()) return [];
    return runSyntheticSearch({
      query: inlineQuery,
      activeBoard: boardSlug,
      limit: 5,
    });
  }, [inlineQuery, boardSlug]);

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
    setBoardSlug(item.boardSlug);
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
              placeholder="Search subjects, papers or syllabus codes…"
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
                      <span className="gx__opt-board">{item.boardCode}</span>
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
                  <span>No matches for &ldquo;{inlineQuery}&rdquo;.</span>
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

        <div className="gx__popular">
          <span>Popular:</span>
          {QUICK_SEARCH_CHIPS.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => {
                updateQuery(chip.query);
                openSearch(chip.query);
              }}
            >
              {chip.label}
            </button>
          ))}
        </div>

        <BoardDiscoverySection />
      </div>

      <HeroPreviews rootRef={rootRef} />
    </section>
  );
}
