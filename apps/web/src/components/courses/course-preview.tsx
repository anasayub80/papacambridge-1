"use client";

import type { SampleClipId } from "@/data/course-model";
import { Play } from "lucide-react";
import dynamic from "next/dynamic";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

/** One playable sample in the preview: the course demo or a free preview lesson. */
export interface PreviewItem {
  readonly id: string;
  readonly title: string;
  /** "Course demo" or "Free preview lesson". */
  readonly label: string;
  readonly clip: SampleClipId;
}

// The dialog and the player load on first use (or on hover/focus of a trigger), never with the page.
const loadDialog = () => import("./course-preview-dialog");
const CoursePreviewDialog = dynamic(loadDialog, { ssr: false });

interface PreviewContextValue {
  readonly items: readonly PreviewItem[];
  readonly open: (id: string) => void;
  readonly prefetch: () => void;
}

const PreviewContext = createContext<PreviewContextValue | null>(null);

function usePreview(): PreviewContextValue {
  const value = useContext(PreviewContext);
  if (!value) throw new Error("Course preview controls need CoursePreviewProvider");
  return value;
}

/** Holds the course's preview items and the (lazily loaded) preview dialog. */
export function CoursePreviewProvider({
  courseTitle,
  items,
  children,
}: {
  courseTitle: string;
  items: readonly PreviewItem[];
  children: ReactNode;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  // Each opening starts a fresh session (selection and player), while the dialog stays mounted
  // across closes so its exit transition can run.
  const [session, setSession] = useState(0);
  const open = useCallback((id: string) => {
    setSession((n) => n + 1);
    setOpenId(id);
  }, []);
  const prefetch = useCallback(() => void loadDialog(), []);
  const value = useMemo(() => ({ items, open, prefetch }), [items, open, prefetch]);
  return (
    <PreviewContext.Provider value={value}>
      {children}
      {session > 0 ? (
        <CoursePreviewDialog
          open={openId !== null}
          onOpenChange={(next) => {
            if (!next) setOpenId(null);
          }}
          courseTitle={courseTitle}
          items={items}
          initialId={openId ?? items[0]?.id ?? ""}
          session={session}
        />
      ) : null}
    </PreviewContext.Provider>
  );
}

/**
 * The course cover as the preview trigger: "Preview this course" over the artwork. Without a demo
 * it opens the first free lesson; with nothing to play, the cover shows "no video connected".
 */
export function PreviewCoverButton({ cover, hasDemo }: { cover: ReactNode; hasDemo: boolean }) {
  const { items, open, prefetch } = usePreview();
  const first = items[0];
  if (!first) {
    return (
      <div className="cdp__cover cdp__cover--none">
        {cover}
        <p className="cdp__cover-label">
          <span className="tag tag--amber">Prototype: no video connected</span>
        </p>
      </div>
    );
  }
  return (
    <button
      type="button"
      className="cdp__cover"
      onClick={() => open(first.id)}
      onPointerEnter={prefetch}
      onFocus={prefetch}
    >
      {cover}
      <span className="cdp__cover-play">
        <span className="cdp__cover-icon" aria-hidden="true">
          <Play width={22} height={22} strokeWidth={2.2} />
        </span>
        <span>
          {hasDemo ? "Preview this course" : "Watch a free preview"}
          <span className="sr-only">{hasDemo ? ": play the course demo" : `: ${first.title}`}</span>
        </span>
      </span>
    </button>
  );
}

/** "Preview" on a free lesson row in the curriculum. */
export function PreviewLessonButton({ lessonId, lessonTitle }: { lessonId: string; lessonTitle: string }) {
  const { open, prefetch } = usePreview();
  return (
    <button
      type="button"
      className="ccur__preview"
      onClick={() => open(lessonId)}
      onPointerEnter={prefetch}
      onFocus={prefetch}
    >
      Preview<span className="sr-only">: {lessonTitle}</span>
    </button>
  );
}
