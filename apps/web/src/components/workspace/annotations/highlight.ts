/**
 * Highlights made from text on the page (a find match) rather than drawn by hand, so they can be
 * made from the keyboard. Boxes come from the text layer, converted to PDF points.
 */
import { newAnnotationId, type AnnotationColor, type StrokeAnnotation } from "./store";

/** A box on a page, in PDF points. */
export interface PageBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Stored stroke widths stop at 40 points. */
const MAX_HEIGHT = 40;

const round = (value: number) => Math.round(value * 100) / 100;
const middle = (box: PageBox) => box.y + box.height / 2;

/** Joins the boxes of one line of text (spans, or slices of them) into one box per line. */
export function mergeLineBoxes(boxes: readonly PageBox[]): PageBox[] {
  const lines: PageBox[] = [];
  const sorted = boxes
    .filter((box) => box.width > 0.5 && box.height > 0.5)
    .sort((a, b) => middle(a) - middle(b) || a.x - b.x);
  for (const box of sorted) {
    const index = lines.findIndex((line) => {
      const gap = Math.max(line.height, box.height);
      return (
        Math.abs(middle(line) - middle(box)) < Math.min(line.height, box.height) / 2 &&
        box.x <= line.x + line.width + gap &&
        box.x + box.width >= line.x - gap
      );
    });
    if (index === -1) {
      lines.push(box);
      continue;
    }
    const line = lines[index]!;
    const x = Math.min(line.x, box.x);
    const y = Math.min(line.y, box.y);
    lines[index] = {
      x,
      y,
      width: Math.max(line.x + line.width, box.x + box.width) - x,
      height: Math.max(line.y + line.height, box.y + box.height) - y,
    };
  }
  return lines;
}

/** One straight highlighter stroke per line of text, as tall as the text and as long as the line. */
export function highlightStrokes(page: number, boxes: readonly PageBox[], color: AnnotationColor): StrokeAnnotation[] {
  return mergeLineBoxes(boxes).map((line) => {
    const width = Math.min(MAX_HEIGHT, line.height);
    // Round caps add half the stroke width at each end: start and finish that far inside the line.
    const half = Math.max(0, (line.width - width) / 2);
    const centre = line.x + line.width / 2;
    const y = round(middle(line));
    return {
      id: newAnnotationId(),
      kind: "highlighter",
      page,
      color,
      width: round(width),
      points: [round(centre - half), y, round(centre + half), y],
    };
  });
}
