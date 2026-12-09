"use client";

import { AnnotationLayer, type ToolSettings } from "@/components/workspace/annotations/annotation-layer";
import { useAnnotations } from "@/components/workspace/annotations/store";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

/**
 * The fixed-layout question sheet (Phase 1B.3). The stem is laid out once at SHEET_WIDTH CSS px and
 * scaled as a whole (`--mq-scale`, set by the workspace from the column width and the question
 * zoom), so its lines never reflow. Ink is stored in sheet units through the reader's annotation
 * layer and store (one document per question), so it stays on the same words at any zoom, width,
 * rotation, view or panel state. Above the fitted width, the sheet scrolls sideways in its frame.
 * Answer options are separate, responsive controls below the sheet.
 */
export const SHEET_WIDTH = 360;

export function QuestionSheet({
  inkKey,
  label,
  settings,
  editNoteId,
  onEditNote,
  onActivate,
  children,
}: {
  /** Annotation document key, e.g. `mcq/<attempt>/<question>`. */
  inkKey: string;
  /** "Question 12" (names the frame for keyboard users when it scrolls). */
  label: string;
  settings: ToolSettings;
  editNoteId: string | null;
  onEditNote: (id: string | null) => void;
  /** Called when the student starts drawing here (makes this question the current one). */
  onActivate?: () => void;
  children: ReactNode;
}) {
  const innerRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  const ink = useAnnotations(inkKey);

  useLayoutEffect(() => {
    const inner = innerRef.current;
    if (!inner) return;
    const measure = () => setHeight(Math.ceil(inner.offsetHeight));
    measure();
    if (typeof ResizeObserver !== "function") return;
    const observer = new ResizeObserver(measure);
    observer.observe(inner);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="mq-sheet" role="group" aria-label={label} onPointerDownCapture={onActivate}>
      <div className="mq-sheet__box" style={{ height: height ? `calc(${height}px * var(--mq-scale, 1))` : undefined }}>
        <div ref={innerRef} className="mq-sheet__in">
          <div className="mq-sheet__content">{children}</div>
          {height ? (
            <AnnotationLayer
              docKey={inkKey}
              page={0}
              size={{ width: SHEET_WIDTH, height }}
              items={ink.items}
              settings={settings}
              editNoteId={editNoteId}
              onEditNote={onEditNote}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** A blank sheet for handwritten rough work, with its own tools (pen or eraser). */
export function RoughPad({ inkKey, settings, label }: { inkKey: string; settings: ToolSettings; label: string }) {
  const ink = useAnnotations(inkKey);
  return (
    <div className="mq-pad" role="group" aria-label={label}>
      <div className="mq-pad__box">
        <div className="mq-pad__in">
          <AnnotationLayer
            docKey={inkKey}
            page={0}
            size={{ width: SHEET_WIDTH, height: 200 }}
            items={ink.items}
            settings={settings}
            editNoteId={null}
            onEditNote={() => {}}
          />
        </div>
      </div>
    </div>
  );
}
