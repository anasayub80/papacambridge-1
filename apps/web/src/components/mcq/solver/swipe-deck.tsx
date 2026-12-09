"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { forwardRef, useImperativeHandle, useLayoutEffect, useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";

/**
 * One-at-a-time view as a deck of cards: drag the card left for the next question or right for
 * the previous one (touch, pen or mouse). It follows the pointer, tilts, and flies off past a
 * distance or on a quick flick; otherwise it springs back. Previous and Next buttons and the N / P
 * keys play the same motion through `swipe()`. Reduced motion switches the card without it.
 */

export interface SwipeDeckHandle {
  swipe(direction: 1 | -1): void;
}

interface SwipeDeckProps {
  readonly index: number;
  readonly total: number;
  /** While annotating, pointer input draws on the question instead. */
  readonly disabled: boolean;
  readonly reducedMotion: boolean;
  readonly onNavigate: (direction: 1 | -1) => void;
  readonly children: ReactNode;
}

/** Movement before a press counts as a drag, so taps and clicks on options still choose them. */
const DRAG_START = 10;
const FLY_MS = 240;
const MAX_TILT = 8;
/** Parts of a card that keep their own pointer handling. */
const OWN_POINTER = "input, textarea, select, [contenteditable='true'], .mq-reveal, .mq-pad, .mqrw__panel";

interface Drag {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  dx: number;
  active: boolean;
  lastX: number;
  lastT: number;
  velocity: number;
}

export const SwipeDeck = forwardRef<SwipeDeckHandle, SwipeDeckProps>(function SwipeDeck(
  { index, total, disabled, reducedMotion, onNavigate, children },
  ref,
) {
  const deckRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const flying = useRef(false);
  const suppressClick = useRef(false);
  const shownIndex = useRef(index);

  const canGo = (direction: 1 | -1) => (direction === 1 ? index < total - 1 : index > 0);
  const threshold = () => Math.max(64, Math.min(140, (cardRef.current?.offsetWidth ?? 0) * 0.3));

  const paint = (dx: number, direction: 1 | -1 | 0) => {
    const card = cardRef.current;
    const deck = deckRef.current;
    if (!card || !deck) return;
    const tilt = reducedMotion ? 0 : Math.max(-MAX_TILT, Math.min(MAX_TILT, dx * 0.035));
    card.style.transition = "none";
    card.style.transform = `translateX(${dx}px) rotate(${tilt}deg)`;
    deck.style.setProperty("--p", String(Math.min(1, Math.abs(dx) / threshold())));
    if (direction === 0) delete deck.dataset.hint;
    else deck.dataset.hint = direction === 1 ? "next" : "prev";
  };

  const settle = () => {
    const card = cardRef.current;
    const deck = deckRef.current;
    if (!card || !deck) return;
    card.style.transition = "";
    card.style.transform = "";
    card.style.opacity = "";
    card.style.transformOrigin = "";
    deck.style.setProperty("--p", "0");
    delete deck.dataset.hint;
    delete deck.dataset.dragging;
  };

  const fly = (direction: 1 | -1) => {
    const card = cardRef.current;
    const deck = deckRef.current;
    if (!card || !deck || flying.current) return;
    if (reducedMotion) {
      settle();
      onNavigate(direction);
      return;
    }
    flying.current = true;
    const from = shownIndex.current;
    const distance = Math.max(deck.offsetWidth, card.offsetWidth) + 120;
    deck.dataset.hint = direction === 1 ? "next" : "prev";
    deck.style.setProperty("--p", "1");
    card.style.transition = `transform ${FLY_MS}ms cubic-bezier(.4, 0, 1, 1), opacity ${FLY_MS}ms linear`;
    card.style.transform = `translateX(${-direction * distance}px) rotate(${-direction * 14}deg)`;
    card.style.opacity = "0";
    window.setTimeout(() => {
      flying.current = false;
      onNavigate(direction);
      // If nothing changed (the question was already the first or last), bring the card back.
      window.setTimeout(() => {
        if (shownIndex.current === from) settle();
      }, 60);
    }, FLY_MS);
  };

  useImperativeHandle(ref, () => ({
    swipe(direction) {
      if (!canGo(direction)) return;
      fly(direction);
    },
  }));

  // A new question: the next one rises from the stack; going back, the earlier one returns from the side.
  useLayoutEffect(() => {
    const before = shownIndex.current;
    shownIndex.current = index;
    const card = cardRef.current;
    if (!card || before === index) return;
    settle();
    delete card.dataset.enter;
    if (reducedMotion) return;
    void card.offsetWidth; // restart the animation
    card.dataset.enter = index > before ? "next" : "prev";
  }, [index, reducedMotion]);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    suppressClick.current = false;
    if (disabled || flying.current || !event.isPrimary || (event.pointerType === "mouse" && event.button !== 0)) return;
    const target = event.target as Element;
    if (target.closest(OWN_POINTER)) return;
    // A zoomed question scrolls sideways; leave that to the scroll.
    const sheet = target.closest(".mq-sheet");
    if (sheet && sheet.scrollWidth > sheet.clientWidth + 1) return;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, active: false, lastX: event.clientX, lastT: event.timeStamp, velocity: 0 };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || event.pointerId !== d.id) return;
    const dx = event.clientX - d.x;
    const dy = event.clientY - d.y;
    if (!d.active) {
      if (Math.abs(dy) > DRAG_START && Math.abs(dy) >= Math.abs(dx)) {
        drag.current = null; // a scroll or a text selection, not a swipe
        return;
      }
      if (Math.abs(dx) < DRAG_START) return;
      d.active = true;
      const deck = deckRef.current;
      const card = cardRef.current;
      try {
        deck?.setPointerCapture(event.pointerId);
      } catch {
        /* capture is optional */
      }
      window.getSelection()?.removeAllRanges();
      if (deck) deck.dataset.dragging = "";
      if (card) {
        // Tilt around a point below the finger, as a held card turns.
        const rect = card.getBoundingClientRect();
        card.style.transformOrigin = `${event.clientX - rect.left}px ${Math.min(rect.height, event.clientY - rect.top + 280)}px`;
      }
    }
    const dt = event.timeStamp - d.lastT;
    if (dt > 0) d.velocity = 0.6 * ((event.clientX - d.lastX) / dt) + 0.4 * d.velocity;
    d.lastX = event.clientX;
    d.lastT = event.timeStamp;
    const direction: 1 | -1 = dx < 0 ? 1 : -1;
    // Past the first or last question the card resists and springs back.
    d.dx = canGo(direction) ? dx : dx * 0.25;
    paint(d.dx, canGo(direction) ? direction : 0);
  };

  const finish = (event: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const d = drag.current;
    if (!d || event.pointerId !== d.id) return;
    drag.current = null;
    if (!d.active) return;
    suppressClick.current = true; // the click after a drag isn't a choice
    delete deckRef.current?.dataset.dragging;
    const direction: 1 | -1 = d.dx < 0 ? 1 : -1;
    const far = Math.abs(d.dx) >= threshold();
    const flick = Math.abs(d.dx) > 40 && Math.abs(d.velocity) > 0.5 && Math.sign(d.velocity) === Math.sign(d.dx);
    if (!cancelled && canGo(direction) && (far || flick)) fly(direction);
    else settle();
  };

  const remaining = total - 1 - index;
  return (
    <div
      ref={deckRef}
      className="mqw-deck"
      data-disabled={disabled ? "" : undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(event) => finish(event, false)}
      onPointerCancel={(event) => finish(event, true)}
      onClickCapture={(event) => {
        if (!suppressClick.current) return;
        suppressClick.current = false;
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      {remaining > 1 ? <div className="mqw-deck__ghost" data-depth="2" aria-hidden="true" /> : null}
      {remaining > 0 ? <div className="mqw-deck__ghost" data-depth="1" aria-hidden="true" /> : null}
      <div
        ref={cardRef}
        className="mqw-deck__card"
        onAnimationEnd={(event) => {
          if (event.target === event.currentTarget) delete event.currentTarget.dataset.enter;
        }}
      >
        <span className="mqw-deck__hint" data-for="prev" aria-hidden="true">
          <ChevronLeft width={16} height={16} strokeWidth={2.5} />
          Previous
        </span>
        <span className="mqw-deck__hint" data-for="next" aria-hidden="true">
          Next
          <ChevronRight width={16} height={16} strokeWidth={2.5} />
        </span>
        {children}
      </div>
    </div>
  );
});
