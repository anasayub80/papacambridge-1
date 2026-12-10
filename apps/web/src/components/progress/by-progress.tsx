"use client";

import dynamic from "next/dynamic";
import { useId, useState } from "react";
import type { PickerTopic, PickReason } from "./builder-picker";

/*
 * The builder's "By your progress" step (Phase 1B.9D), closed until the student opens it. The
 * picker and progress data load only then (or straight away when a link asked for it, such as
 * "Practise these in a custom test" from the Mistakes Center).
 */
const Picker = dynamic(() => import("./builder-picker").then((module) => module.ProgressPicker), {
  ssr: false,
  loading: () => (
    <p className="tb-hint" role="status">
      Loading your progress…
    </p>
  ),
});

const PRESETS: readonly PickReason[] = ["needs-practice", "developing", "mistakes", "insufficient", "studied"];

export function parsePick(value: string | null): PickReason | null {
  return value && (PRESETS as readonly string[]).includes(value) ? (value as PickReason) : null;
}

export function ByProgress(props: {
  subjectKey: string;
  topics: readonly PickerTopic[];
  hasQuestions: (subtopicId: string) => boolean;
  preset: PickReason | null;
  topicFilter: string | null;
  onUse: (subtopics: readonly string[], questionCount: number | null, label: string) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(props.preset !== null);
  return (
    <div className="tb-byprogress">
      <div className="tb-byprogress__head">
        <p className="tb-planned__title" id={`${id}-t`}>
          By your progress
        </p>
        <button type="button" className="btn btn--neutral btn--sm" aria-expanded={open} aria-controls={`${id}-p`} onClick={() => setOpen((value) => !value)}>
          {open ? "Hide" : "Choose topics by progress"}
        </button>
      </div>
      {open ? (
        <div id={`${id}-p`} role="group" aria-labelledby={`${id}-t`}>
          <Picker {...props} />
        </div>
      ) : (
        <p className="tb-hint">Pick topics that need practice, have mistakes to work on, or haven&rsquo;t had enough practice yet. You review the list first.</p>
      )}
    </div>
  );
}
