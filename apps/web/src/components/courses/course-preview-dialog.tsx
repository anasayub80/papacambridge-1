"use client";

import { VideoPlayer } from "@/components/video/video-player";
import { SAMPLE_CLIPS } from "@/data/course-model";
import { clockTime } from "@/lib/media-time";
import { ModalDialog } from "@papacambridge/ui";
import { CirclePlay } from "lucide-react";
import { useState } from "react";
import type { PreviewItem } from "./course-preview";

/**
 * The course preview: one player and the list of free samples (the demo, then the free preview
 * lessons). A sample only plays after a click on it; closing the dialog stops it and returns
 * focus to the control that opened it (Escape too).
 */
export default function CoursePreviewDialog({
  open,
  onOpenChange,
  courseTitle,
  items,
  initialId,
  session,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  courseTitle: string;
  items: readonly PreviewItem[];
  initialId: string;
  session: number;
}) {
  return (
    <ModalDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Course preview"
      description={courseTitle}
      className="cpv max-w-[min(1040px,calc(100vw-24px))]! top-[5vh]! max-h-[90vh]!"
    >
      <PreviewBody key={session} items={items} initialId={initialId} />
    </ModalDialog>
  );
}

function PreviewBody({ items, initialId }: { items: readonly PreviewItem[]; initialId: string }) {
  const [selected, setSelected] = useState(initialId);
  const item = items.find((entry) => entry.id === selected) ?? items[0];
  if (!item) return null;
  const clip = SAMPLE_CLIPS[item.clip];
  return (
    <div className="cpv__body">
      <div className="cpv__stage">
        {/* Opened by a click on a sample, so it plays; switching samples is a click too. */}
        <VideoPlayer key={item.id} clip={clip} title={item.title} playOnLoad />
        <p className="cpv__now">
          <span className="tag tag--amber">Synthetic sample</span>
          <span>
            {item.label}: <b>{item.title}</b>
          </span>
        </p>
      </div>
      <div className="cpv__side">
        <h3 className="cpv__h" id="cpv-list">
          Free sample videos
        </h3>
        <ul className="cpv__list" aria-labelledby="cpv-list">
          {items.map((entry) => (
            <li key={entry.id}>
              <button
                type="button"
                className="cpv__item"
                aria-current={entry.id === item.id ? "true" : undefined}
                onClick={() => setSelected(entry.id)}
              >
                <CirclePlay className="cpv__ic" width={20} height={20} strokeWidth={1.9} aria-hidden="true" />
                <span className="cpv__txt">
                  <span className="cpv__title">{entry.title}</span>
                  <span className="cpv__label">
                    <span className="sr-only">, </span>
                    {entry.label}
                    {entry.id === item.id ? <span className="sr-only"> (playing)</span> : null}
                  </span>
                </span>
                <span className="cpv__dur pc-tabular">
                  <span className="sr-only">, </span>
                  {clockTime(SAMPLE_CLIPS[entry.clip].durationSec)}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className="sample-note cpv__note">
          Synthetic clips made for design review, with no voice. The course&rsquo;s other lessons are locked: access and
          prices aren&rsquo;t decided.
        </p>
      </div>
    </div>
  );
}
