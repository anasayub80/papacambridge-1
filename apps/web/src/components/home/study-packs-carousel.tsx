"use client";

import { EXISTING_PRODUCT_CATEGORIES } from "@/data/synthetic-catalog";
import {
  BookMarked,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Layers,
  ListTree,
  PenLine,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ProductPreview, type PreviewName } from "./product-preview";

/** How each pack category is pictured: which sample screen, and which part of it the card shows. */
const CARD_ART: Record<string, { icon: LucideIcon; preview: PreviewName; w: number; x: number; y: number }> = {
  "predicted-papers": { icon: Sparkles, preview: "finder", w: 150, x: 22, y: 0 },
  "solved-papers": { icon: PenLine, preview: "compare", w: 140, x: 0, y: 0 },
  "topical-papers": { icon: ListTree, preview: "resources", w: 150, x: 22, y: 0 },
  "practice-papers": { icon: ClipboardCheck, preview: "compare", w: 160, x: 50, y: 0 },
  "compiled-yearly": { icon: Layers, preview: "finder", w: 135, x: 0, y: 0 },
  "notes-and-books": { icon: BookMarked, preview: "resources", w: 135, x: 0, y: 0 },
};

/*
 * Scroll-driven carousel: the section pins while the page scrolls, and that vertical scroll moves
 * the cards sideways. Once the last card is in view the pin releases and the page carries on.
 * Phones (720px and below) get a native swipe row with scroll snapping instead.
 */
const PHONE = "(max-width: 720px)";

export function StudyPacksCarousel() {
  const pin = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLUListElement>(null);
  const bar = useRef<HTMLElement>(null);
  const distance = useRef(0);
  const phone = useRef(false);
  const pinTop = useRef(0);
  const [height, setHeight] = useState<string | undefined>(undefined);
  const [edge, setEdge] = useState({ start: true, end: false });

  const render = useCallback(() => {
    const wrap = pin.current;
    const el = track.current;
    if (!wrap || !el) return;
    let p: number;
    if (phone.current) {
      const max = el.scrollWidth - el.clientWidth;
      p = max > 0 ? Math.min(1, Math.max(0, el.scrollLeft / max)) : 0;
    } else {
      const d = distance.current;
      p = d > 0 ? Math.min(1, Math.max(0, (pinTop.current - wrap.getBoundingClientRect().top) / d)) : 0;
      el.style.transform = `translate3d(${-p * d}px, 0, 0)`;
    }
    if (bar.current) bar.current.style.transform = `scaleX(${p})`;
    setEdge((prev) => {
      const next = { start: p <= 0.002, end: p >= 0.998 };
      return prev.start === next.start && prev.end === next.end ? prev : next;
    });
  }, []);

  const measure = useCallback(() => {
    const el = track.current;
    if (!el || typeof window.matchMedia !== "function") return;
    phone.current = window.matchMedia(PHONE).matches;
    const sticky = pin.current?.querySelector<HTMLElement>(".hscroll__sticky");
    if (phone.current) {
      distance.current = 0;
      el.style.transform = "";
      if (sticky) sticky.style.top = "";
      setHeight(undefined);
      render();
      return;
    }
    const cards = el.querySelectorAll<HTMLElement>(".fc");
    const last = cards[cards.length - 1];
    const padStart = parseFloat(getComputedStyle(el).paddingLeft) || 0;
    distance.current = last ? Math.max(0, last.offsetLeft + last.offsetWidth + padStart - el.clientWidth) : 0;
    // The pinned block pins centred in the window and the section is only as tall as the block
    // plus one pixel of scroll per pixel of sideways travel, so nothing empty is left over.
    const h = sticky?.offsetHeight ?? window.innerHeight;
    pinTop.current = Math.max(0, Math.round((window.innerHeight - h) / 2));
    if (sticky) sticky.style.top = `${pinTop.current}px`;
    setHeight(distance.current > 0 ? `${h + distance.current}px` : undefined);
    render();
  }, [render]);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    measure();
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(render);
    };
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    if (track.current) ro?.observe(track.current);
    const mq = window.matchMedia(PHONE);
    const el = track.current;
    window.addEventListener("scroll", onScroll, { passive: true });
    el?.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", measure);
    mq.addEventListener?.("change", measure);
    return () => {
      cancelAnimationFrame(frame);
      ro?.disconnect();
      window.removeEventListener("scroll", onScroll);
      el?.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", measure);
      mq.removeEventListener?.("change", measure);
    };
  }, [measure, render]);

  const reduce = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Scroll the page to the point where `x` px of sideways travel is reached.
  const scrollToX = (x: number) => {
    const wrap = pin.current;
    if (!wrap) return;
    const start = wrap.getBoundingClientRect().top + window.scrollY - pinTop.current;
    window.scrollTo({ top: start + Math.min(distance.current, Math.max(0, x)), behavior: reduce() ? "auto" : "smooth" });
  };

  const step = (dir: 1 | -1) => {
    const el = track.current;
    const wrap = pin.current;
    if (!el || !wrap) return;
    const card = el.querySelector<HTMLElement>(".fc");
    const amount = card ? card.offsetWidth + 16 : el.clientWidth * 0.8;
    if (phone.current) {
      el.scrollBy({ left: dir * amount, behavior: reduce() ? "auto" : "smooth" });
      return;
    }
    const current = Math.min(distance.current, Math.max(0, pinTop.current - wrap.getBoundingClientRect().top));
    scrollToX(current + dir * amount);
  };

  // Keyboard users: bring a focused card into view.
  const onFocus = (e: React.FocusEvent<HTMLUListElement>) => {
    if (phone.current) return; // the swipe row scrolls focused cards into view itself
    const card = (e.target as HTMLElement).closest<HTMLElement>(".fc");
    const el = track.current;
    if (!card || !el || distance.current === 0) return;
    const padStart = parseFloat(getComputedStyle(el).paddingLeft) || 0;
    scrollToX(card.offsetLeft - padStart);
  };

  return (
    <section className="features" id="study-packs" aria-labelledby="study-packs-heading">
      <div className="hscroll" ref={pin} style={{ height }}>
        <div className="hscroll__sticky">
          <h2 id="study-packs-heading" className="h-section">
            Study packs for focused revision.
          </h2>
          <p className="h-sub">Paper sets and guides grouped by session, topic and year.</p>
          <div className="carousel">
            <ul className="carousel__track" ref={track} onFocus={onFocus} aria-label="Study pack categories">
              {EXISTING_PRODUCT_CATEGORIES.map((pack) => {
                const art = CARD_ART[pack.id] ?? { icon: Layers, preview: "finder" as const, w: 140, x: 0, y: 0 };
                const Chip = art.icon;
                const style = {
                  "--crop-w": `${art.w}%`,
                  "--crop-x": art.x,
                  "--crop-y": art.y,
                } as React.CSSProperties;
                return (
                  <li className="fc" key={pack.id}>
                    <Link href={pack.href} className="fc__link">
                      <div className="fc__media">
                        <div className="crop" style={style}>
                          <div className="crop__pan">
                            <ProductPreview name={art.preview} />
                          </div>
                        </div>
                        <span className="tag tag--amber fc__sample">Sample</span>
                      </div>
                      <div className="fc__body">
                        <span className="fc__chip">
                          <Chip width={18} height={18} strokeWidth={2} aria-hidden="true" />
                          {pack.categoryTag}
                        </span>
                        <h3>{pack.title}</h3>
                        <p>{pack.description}</p>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
            <button
              type="button"
              className="carousel__btn prev"
              aria-label="Previous study packs"
              onClick={() => step(-1)}
              hidden={edge.start}
            >
              <ChevronLeft width={24} height={24} strokeWidth={2} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="carousel__btn next"
              aria-label="Next study packs"
              onClick={() => step(1)}
              hidden={edge.end}
            >
              <ChevronRight width={24} height={24} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
          <div className="hscroll__bar" aria-hidden="true">
            <i ref={bar} />
          </div>
        </div>
      </div>
    </section>
  );
}
