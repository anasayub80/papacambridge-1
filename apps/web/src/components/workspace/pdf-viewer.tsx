"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { PageBox } from "./annotations/highlight";
import type { SpanHighlight } from "./find";
import type { PDFDocumentProxy } from "./pdf-engine";
import { PdfPage } from "./pdf-page";
import type { PageSize } from "./use-pdf-document";

/** The default, Fit width, fills the pane so the page, not the grey desk, takes the space. */
export type ZoomSetting = { mode: "fit-width" } | { mode: "fit-page" } | { mode: "custom"; scale: number };

export const MIN_SCALE = 0.25;
export const MAX_SCALE = 4;
export const ZOOM_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4] as const;

/** Keep in step with `.pdf-view__pages` padding and gap in workspace.css. */
const PAD = 8;
const GAP = 8;
const EMPTY: readonly SpanHighlight[] = [];

export const clampScale = (scale: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));

export function nextZoomStep(scale: number, direction: 1 | -1): number {
  if (direction > 0) return ZOOM_STEPS.find((step) => step > scale + 0.01) ?? MAX_SCALE;
  return [...ZOOM_STEPS].reverse().find((step) => step < scale - 0.01) ?? MIN_SCALE;
}

export function resolveScale(zoom: ZoomSetting, pages: readonly PageSize[], width: number, height: number): number {
  if (zoom.mode === "custom") return clampScale(zoom.scale);
  const maxWidth = Math.max(...pages.map((page) => page.width), 1);
  const maxHeight = Math.max(...pages.map((page) => page.height), 1);
  const fitWidth = (width - PAD * 2) / maxWidth;
  if (zoom.mode === "fit-width") return clampScale(fitWidth);
  return clampScale(Math.min(fitWidth, (height - PAD * 2) / maxHeight));
}

/** Top of each page and the total height, in CSS px at `scale`. */
export function pageTops(pages: readonly PageSize[], scale: number) {
  const tops: number[] = [];
  let y = PAD;
  for (const page of pages) {
    tops.push(y);
    y += page.height * scale + GAP;
  }
  return { tops, height: y - GAP + PAD };
}

export interface ViewerHandle {
  goToPage: (index: number) => void;
  /** Scrolls only when the page is off screen (find results position themselves). */
  revealPage: (index: number) => void;
  focus: () => void;
  /** Just inside the top left of the visible part of the page being read, in page points. */
  visibleSpot: () => { page: number; x: number; y: number } | null;
  /** Where the current find match is drawn, per page, in page points (empty while not drawn). */
  matchBoxes: () => Map<number, PageBox[]>;
}

/** How far inside the visible area a note added from the toolbar starts, in CSS px. */
const SPOT_INSET = 16;

export interface PdfViewerProps {
  doc: PDFDocumentProxy;
  pages: readonly PageSize[];
  zoom: ZoomSetting;
  onZoomChange: (zoom: ZoomSetting) => void;
  onScaleChange: (scale: number) => void;
  onPageChange: (index: number) => void;
  /** False while another document is shown in this pane: bitmaps are freed, position kept. */
  visible: boolean;
  highlights: ReadonlyMap<number, readonly SpanHighlight[]>;
  renderOverlay?: (index: number, size: PageSize, scale: number) => ReactNode;
  /** Accessible name of the scrolling page area, e.g. "Mark scheme pages". */
  label: string;
  dimmed?: boolean;
}

interface Anchor {
  /** Viewport point that should stay put across a scale change. */
  x: number;
  y: number;
}

export const PdfViewer = forwardRef<ViewerHandle, PdfViewerProps>(function PdfViewer(
  { doc, pages, zoom, onZoomChange, onScaleChange, onPageChange, visible, highlights, renderOverlay, label, dimmed },
  ref,
) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ width: 0, height: 0 });
  const [range, setRange] = useState({ first: 0, last: 1 });
  const lastScroll = useRef({ top: 0, left: 0 });
  const anchorRef = useRef<Anchor | null>(null);
  const pageRef = useRef(-1);
  const frame = useRef(0);

  const scale = useMemo(
    () => (box.width > 0 ? resolveScale(zoom, pages, box.width, box.height) : null),
    [zoom, pages, box.width, box.height],
  );
  const layout = useMemo(() => (scale ? pageTops(pages, scale) : null), [pages, scale]);
  const maxWidth = useMemo(() => Math.max(...pages.map((page) => page.width)), [pages]);

  useEffect(() => {
    if (scale) onScaleChange(scale);
  }, [scale, onScaleChange]);

  // Track the pane size; ignore the zero size of a hidden pane so fit modes never collapse.
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const measure = () => {
      const { clientWidth, clientHeight } = scroller;
      if (clientWidth > 0 && clientHeight > 0) {
        setBox((prev) => (prev.width === clientWidth && prev.height === clientHeight ? prev : { width: clientWidth, height: clientHeight }));
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(scroller);
    return () => observer.disconnect();
  }, []);

  const update = useCallback(() => {
    const scroller = scrollerRef.current;
    if (!scroller || !layout) return;
    const { scrollTop, scrollLeft, clientHeight } = scroller;
    lastScroll.current = { top: scrollTop, left: scrollLeft };
    const probe = scrollTop + clientHeight * 0.4;
    let current = 0;
    for (let i = 0; i < layout.tops.length; i++) if (layout.tops[i]! <= probe) current = i;
    if (current !== pageRef.current) {
      pageRef.current = current;
      onPageChange(current);
    }
    // Render a screen above and below; everything else is a sized, empty page.
    const lowY = scrollTop - clientHeight;
    const highY = scrollTop + clientHeight * 2;
    let first = layout.tops.findIndex((top, i) => top + pages[i]!.height * (scale ?? 1) >= lowY);
    if (first < 0) first = 0;
    let last = first;
    while (last + 1 < layout.tops.length && layout.tops[last + 1]! <= highY) last++;
    setRange((prev) => (prev.first === first && prev.last === last ? prev : { first, last }));
  }, [layout, pages, scale, onPageChange]);

  const onScroll = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(update);
  }, [update]);

  // Keep the same point of the page under the anchor when the scale changes.
  const prevScale = useRef<number | null>(null);
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller || !scale || !layout) return;
    const old = prevScale.current;
    prevScale.current = scale;
    if (old && old !== scale) {
      const anchor = anchorRef.current ?? { x: scroller.clientWidth / 2, y: scroller.clientHeight / 2 };
      anchorRef.current = null;
      const oldLayout = pageTops(pages, old);
      const y = lastScroll.current.top + anchor.y;
      let index = 0;
      for (let i = 0; i < oldLayout.tops.length; i++) if (oldLayout.tops[i]! <= y) index = i;
      const fraction = (y - oldLayout.tops[index]!) / (pages[index]!.height * old);
      scroller.scrollTop = layout.tops[index]! + fraction * pages[index]!.height * scale - anchor.y;
      scroller.scrollLeft = (lastScroll.current.left + anchor.x) * (scale / old) - anchor.x;
    }
    update();
  }, [scale, layout, pages, update]);

  // Ctrl/Cmd + wheel (and trackpad pinch) zooms the document, not the whole page.
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller || !scale) return;
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const rect = scroller.getBoundingClientRect();
      anchorRef.current = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      onZoomChange({ mode: "custom", scale: clampScale(scale * Math.exp(-event.deltaY * 0.01)) });
    };
    scroller.addEventListener("wheel", onWheel, { passive: false });
    return () => scroller.removeEventListener("wheel", onWheel);
  }, [scale, onZoomChange]);

  // Two-finger pinch on touch screens (one finger scrolls natively).
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller || !scale) return;
    let start: { distance: number; scale: number } | null = null;
    const distance = (touches: TouchList) =>
      Math.hypot(touches[0]!.clientX - touches[1]!.clientX, touches[0]!.clientY - touches[1]!.clientY);
    const onStart = (event: TouchEvent) => {
      if (event.touches.length === 2) start = { distance: distance(event.touches), scale };
    };
    const onMove = (event: TouchEvent) => {
      if (!start || event.touches.length !== 2) return;
      event.preventDefault();
      const rect = scroller.getBoundingClientRect();
      anchorRef.current = {
        x: (event.touches[0]!.clientX + event.touches[1]!.clientX) / 2 - rect.left,
        y: (event.touches[0]!.clientY + event.touches[1]!.clientY) / 2 - rect.top,
      };
      onZoomChange({ mode: "custom", scale: clampScale(start.scale * (distance(event.touches) / start.distance)) });
    };
    const onEnd = (event: TouchEvent) => {
      if (event.touches.length < 2) start = null;
    };
    scroller.addEventListener("touchstart", onStart, { passive: true });
    scroller.addEventListener("touchmove", onMove, { passive: false });
    scroller.addEventListener("touchend", onEnd);
    scroller.addEventListener("touchcancel", onEnd);
    return () => {
      scroller.removeEventListener("touchstart", onStart);
      scroller.removeEventListener("touchmove", onMove);
      scroller.removeEventListener("touchend", onEnd);
      scroller.removeEventListener("touchcancel", onEnd);
    };
  }, [scale, onZoomChange]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  useImperativeHandle(
    ref,
    () => ({
      goToPage: (index) => {
        const scroller = scrollerRef.current;
        if (!scroller || !layout) return;
        const target = layout.tops[Math.max(0, Math.min(index, layout.tops.length - 1))]!;
        scroller.scrollTo({ top: target - PAD / 2 });
      },
      revealPage: (index) => {
        const scroller = scrollerRef.current;
        if (!scroller || !layout || !scale) return;
        const top = layout.tops[index] ?? 0;
        const bottom = top + (pages[index]?.height ?? 0) * scale;
        if (bottom < scroller.scrollTop || top > scroller.scrollTop + scroller.clientHeight) {
          scroller.scrollTo({ top: top - PAD / 2 });
        }
      },
      focus: () => scrollerRef.current?.focus({ preventScroll: true }),
      visibleSpot: () => {
        const scroller = scrollerRef.current;
        if (!scroller || !scale) return null;
        const index = Math.max(0, pageRef.current);
        const element = scroller.querySelector<HTMLElement>(`.pdf-page[data-page="${index + 1}"]`);
        if (!element) return null;
        const view = scroller.getBoundingClientRect();
        const page = element.getBoundingClientRect();
        return {
          page: index,
          x: (Math.max(page.left, view.left) - page.left + SPOT_INSET) / scale,
          y: (Math.max(page.top, view.top) - page.top + SPOT_INSET) / scale,
        };
      },
      matchBoxes: () => {
        const result = new Map<number, PageBox[]>();
        const scroller = scrollerRef.current;
        if (!scroller) return result;
        for (const mark of scroller.querySelectorAll<HTMLElement>(".pdf-hl--current")) {
          const element = mark.closest<HTMLElement>(".pdf-page");
          const index = Number(element?.dataset.page) - 1;
          const size = pages[index];
          if (!element || !size) continue;
          const frame = element.getBoundingClientRect();
          if (frame.width <= 0 || frame.height <= 0) continue;
          const boxes = result.get(index) ?? [];
          for (const rect of mark.getClientRects()) {
            boxes.push({
              x: ((rect.left - frame.left) / frame.width) * size.width,
              y: ((rect.top - frame.top) / frame.height) * size.height,
              width: (rect.width / frame.width) * size.width,
              height: (rect.height / frame.height) * size.height,
            });
          }
          result.set(index, boxes);
        }
        return result;
      },
    }),
    [layout, pages, scale],
  );

  const onCurrentMatch = useCallback((element: HTMLElement) => {
    element.scrollIntoView({ block: "center", inline: "nearest" });
  }, []);

  return (
    <div
      ref={scrollerRef}
      className="pdf-view"
      data-dimmed={dimmed ? "" : undefined}
      tabIndex={0}
      role="region"
      aria-label={label}
      onScroll={onScroll}
    >
      {scale && layout ? (
        <div className="pdf-view__pages" style={{ minHeight: layout.height, width: `max(100%, ${maxWidth * scale + PAD * 2}px)` }}>
          {pages.map((size, index) => (
            <PdfPage
              key={index}
              doc={doc}
              index={index}
              size={size}
              scale={scale}
              active={visible && index >= range.first && index <= range.last}
              highlights={highlights.get(index) ?? EMPTY}
              onCurrentMatch={onCurrentMatch}
              overlay={renderOverlay?.(index, size, scale)}
              label={`Page ${index + 1} of ${pages.length}`}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
});
