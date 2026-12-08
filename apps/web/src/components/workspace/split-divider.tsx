"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";

export const MIN_SPLIT = 0.2;
export const MAX_SPLIT = 0.8;
const STEP = 0.05;

export const clampSplit = (value: number) => Math.min(MAX_SPLIT, Math.max(MIN_SPLIT, value));

/**
 * Resizable divider between the two panes (WAI-ARIA window splitter): drag it, or focus it and
 * use the arrow keys, Home and End; Enter or a double click returns to an even split.
 */
export function SplitDivider({
  ratio,
  onChange,
  orientation,
  controls,
}: {
  ratio: number;
  onChange: (ratio: number) => void;
  /** "vertical": panes side by side (divider is a vertical bar). */
  orientation: "vertical" | "horizontal";
  controls: string;
}) {
  const dragging = useRef(false);

  const fromPointer = (event: PointerEvent<HTMLDivElement>) => {
    const container = event.currentTarget.parentElement;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const value =
      orientation === "vertical" ? (event.clientX - rect.left) / rect.width : (event.clientY - rect.top) / rect.height;
    onChange(clampSplit(value));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const back = orientation === "vertical" ? "ArrowLeft" : "ArrowUp";
    const forward = orientation === "vertical" ? "ArrowRight" : "ArrowDown";
    let next: number | null = null;
    if (event.key === back) next = ratio - STEP;
    else if (event.key === forward) next = ratio + STEP;
    else if (event.key === "Home") next = MIN_SPLIT;
    else if (event.key === "End") next = MAX_SPLIT;
    else if (event.key === "Enter") next = 0.5;
    if (next === null) return;
    event.preventDefault();
    onChange(clampSplit(next));
  };

  return (
    <div
      className="ws-divider"
      role="separator"
      tabIndex={0}
      aria-orientation={orientation}
      aria-controls={controls}
      aria-label="Resize panes"
      aria-valuemin={MIN_SPLIT * 100}
      aria-valuemax={MAX_SPLIT * 100}
      aria-valuenow={Math.round(ratio * 100)}
      onKeyDown={onKeyDown}
      onDoubleClick={() => onChange(0.5)}
      onPointerDown={(event) => {
        if (event.button > 0) return;
        dragging.current = true;
        event.currentTarget.setPointerCapture(event.pointerId);
        event.preventDefault();
      }}
      onPointerMove={(event) => {
        if (dragging.current) fromPointer(event);
      }}
      onPointerUp={() => {
        dragging.current = false;
      }}
      onPointerCancel={() => {
        dragging.current = false;
      }}
    >
      <span className="ws-divider__grip" aria-hidden="true" />
    </div>
  );
}
