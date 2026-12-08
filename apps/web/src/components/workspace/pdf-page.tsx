"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { SpanHighlight } from "./find";
import { loadPdfJs, type PDFDocumentProxy, type PDFPageProxy, type RenderTask } from "./pdf-engine";
import type { PageSize } from "./use-pdf-document";

/** Canvas budget: devices refuse larger canvases (iOS caps near 16.7 MP). */
const MAX_CANVAS_PIXELS = 16_000_000;
const MAX_OUTPUT_SCALE = 2;
/** Re-render after zoom settles; the old bitmap stretches meanwhile. */
const RENDER_DELAY_MS = 120;

export interface PdfPageProps {
  doc: PDFDocumentProxy;
  index: number;
  size: PageSize;
  scale: number;
  /** Near the viewport and in the visible document: render. Otherwise free the bitmap. */
  active: boolean;
  highlights: readonly SpanHighlight[];
  onCurrentMatch?: (element: HTMLElement) => void;
  /** Annotation layer, in page coordinates. */
  overlay?: ReactNode;
  label: string;
}

function outputScale(size: PageSize, scale: number) {
  const ratio = Math.min(typeof window === "undefined" ? 1 : window.devicePixelRatio || 1, MAX_OUTPUT_SCALE);
  const area = size.width * scale * size.height * scale;
  return Math.max(0.5, Math.min(ratio, Math.sqrt(MAX_CANVAS_PIXELS / Math.max(area, 1))));
}

/** Wraps matched slices of each span in <mark>-like spans; restores spans no longer matched. */
function paintHighlights(
  divs: readonly HTMLElement[],
  items: readonly string[],
  highlights: readonly SpanHighlight[],
  painted: Set<number>,
): HTMLElement | null {
  for (const index of painted) {
    const div = divs[index];
    if (div) div.textContent = items[index] ?? "";
  }
  painted.clear();
  const byItem = new Map<number, SpanHighlight[]>();
  for (const h of highlights) byItem.set(h.item, [...(byItem.get(h.item) ?? []), h]);
  let current: HTMLElement | null = null;
  for (const [item, slices] of byItem) {
    const div = divs[item];
    const text = items[item];
    if (!div || text === undefined) continue;
    slices.sort((a, b) => a.start - b.start);
    div.textContent = "";
    let cursor = 0;
    for (const slice of slices) {
      if (slice.start > cursor) div.append(text.slice(cursor, slice.start));
      const mark = document.createElement("span");
      mark.className = slice.current ? "pdf-hl pdf-hl--current" : "pdf-hl";
      mark.textContent = text.slice(slice.start, slice.end);
      div.append(mark);
      if (slice.current && !current) current = mark;
      cursor = Math.max(cursor, slice.end);
    }
    if (cursor < text.length) div.append(text.slice(cursor));
    painted.add(item);
  }
  return current;
}

export function PdfPage({ doc, index, size, scale, active, highlights, onCurrentMatch, overlay, label }: PdfPageProps) {
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const proxyRef = useRef<PDFPageProxy | null>(null);
  const textLayerRef = useRef<{ divs: HTMLElement[]; items: string[] } | null>(null);
  const paintedRef = useRef(new Set<number>());
  const [textReady, setTextReady] = useState(0);
  const [failed, setFailed] = useState(false);

  // Bitmap: render near the viewport, cancel stale renders, free the canvas when far away.
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;
    if (!active) {
      for (const canvas of host.querySelectorAll("canvas")) {
        canvas.width = 0;
        canvas.height = 0;
        canvas.remove();
      }
      proxyRef.current?.cleanup();
      return;
    }
    let task: RenderTask | null = null;
    let cancelled = false;
    const timer = window.setTimeout(
      async () => {
        try {
          proxyRef.current ??= await doc.getPage(index + 1);
          if (cancelled) return;
          const page = proxyRef.current;
          const ratio = outputScale(size, scale);
          const viewport = page.getViewport({ scale: scale * ratio });
          const canvas = document.createElement("canvas");
          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);
          canvas.setAttribute("aria-hidden", "true");
          task = page.render({ canvas, viewport });
          await task.promise;
          if (cancelled) return;
          // Swap in the new bitmap only when it is complete: no blank flash while zooming.
          for (const old of host.querySelectorAll("canvas")) {
            old.width = 0;
            old.height = 0;
            old.remove();
          }
          host.append(canvas);
          setFailed(false);
        } catch (error) {
          if (cancelled || (error instanceof Error && error.name === "RenderingCancelledException")) return;
          setFailed(true);
        }
      },
      host.querySelector("canvas") ? RENDER_DELAY_MS : 0,
    );
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      task?.cancel();
    };
  }, [doc, index, size, scale, active]);

  // Text layer: built once per activation at any scale; CSS variables keep it aligned on zoom.
  useEffect(() => {
    const container = textRef.current;
    if (!container || !active) return;
    let cancelled = false;
    let layer: { cancel: () => void } | null = null;
    (async () => {
      try {
        const { TextLayer } = await loadPdfJs();
        proxyRef.current ??= await doc.getPage(index + 1);
        if (cancelled) return;
        const page = proxyRef.current;
        const textLayer = new TextLayer({
          textContentSource: page.streamTextContent(),
          container,
          viewport: page.getViewport({ scale: 1 }),
        });
        layer = textLayer;
        await textLayer.render();
        if (cancelled) return;
        textLayerRef.current = { divs: textLayer.textDivs, items: textLayer.textContentItemsStr };
        paintedRef.current.clear();
        setTextReady((n) => n + 1);
      } catch {
        // Selection and find highlights are unavailable for this page; the bitmap still shows.
      }
    })();
    return () => {
      cancelled = true;
      layer?.cancel();
      textLayerRef.current = null;
      container.replaceChildren();
    };
  }, [doc, index, active]);

  useEffect(() => {
    const layer = textLayerRef.current;
    if (!layer) return;
    const current = paintHighlights(layer.divs, layer.items, highlights, paintedRef.current);
    if (current) onCurrentMatch?.(current);
  }, [highlights, textReady, onCurrentMatch]);

  useEffect(
    () => () => {
      proxyRef.current?.cleanup();
      proxyRef.current = null;
    },
    [doc],
  );

  const style = {
    width: `${size.width * scale}px`,
    height: `${size.height * scale}px`,
    "--scale-factor": scale,
  } as CSSProperties;

  return (
    <div
      className="pdf-page"
      style={style}
      data-page={index + 1}
      role="group"
      aria-label={label}
    >
      <div ref={canvasHostRef} className="pdf-page__canvas" />
      {failed ? <p className="pdf-page__error">This page could not be drawn.</p> : null}
      <div ref={textRef} className="textLayer" />
      {overlay}
    </div>
  );
}
