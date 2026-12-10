"use client";

import { VideoStudy } from "@/components/video-learning/video-study";
import { coveredQuestions, questionsText, type VideoResource } from "@/data/video/model";
import { videoHref } from "@/lib/video/links";
import { ModalDialog } from "@papacambridge/ui";
import { Select } from "@papacambridge/ui/select";
import { ArrowLeft, ChevronDown, Maximize2, Minimize2, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import type { AssistantMode } from "../assistant/assistant-panel";
import type { SolutionPick } from "./pick";

/*
 * The paper's solution videos in the reader (Phase 1B.6). It shares the study assistant's place:
 * one auxiliary panel at a time, never four narrow columns. Never opens by itself (a `watch` link
 * from another page is the student's own request). Three modes, as for the assistant:
 *  - "dock": a column beside the document while both keep room (Expand widens it);
 *  - "overlay": over the right of the document where width is short; non-modal, Escape closes;
 *  - "sheet": full screen on phones, a modal dialog with Return to paper.
 * It renders after the document, so opening it never remounts a pane: page, zoom, annotations
 * and split view stay as they were.
 */

export interface SolutionPanelProps {
  id: string;
  open: boolean;
  mode: AssistantMode;
  expanded: boolean;
  onToggleExpand: () => void;
  onClose: () => void;
  /** The series index lies over the document (narrow screens): the panel is covered and inert. */
  covered: boolean;
  videos: readonly VideoResource[];
  pick: SolutionPick;
  onPick: (pick: SolutionPick) => void;
  /** "Paper 22 · May/June 2025". */
  paperLabel: string;
  /** Topic names for the videos' topics, with their learner-workspace links. */
  topics: Readonly<Record<string, { readonly name: string; readonly href: string }>>;
  /** The reader's own path, for Explore Pro and Sign in to come back to. */
  from: string;
  solveHref: string | null;
  /** Take focus when opened from the header (not when opened from a link on load). */
  focusOnOpen: boolean;
}

export function SolutionPanel(props: SolutionPanelProps) {
  const { id, open, mode, onClose, covered } = props;
  const titleId = `${id}-title`;
  if (mode === "sheet") {
    return (
      <ModalDialog
        open={open}
        onOpenChange={(next) => {
          if (!next) onClose();
        }}
        title="Solution videos"
        hideHeader
        placement="sheet"
        initialFocus={() => document.getElementById(id)?.querySelector<HTMLElement>("[data-sol-start]") ?? true}
      >
        <div id={id} className="vsol vsol--sheet" data-mode="sheet">
          <Body {...props} titleId={titleId} variant="sheet" />
        </div>
      </ModalDialog>
    );
  }
  if (!open) return null;

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    // Only for keys pressed in the panel itself, not in a select list opened from it.
    const target = event.target as HTMLElement;
    if (event.key !== "Escape" || event.defaultPrevented || !event.currentTarget.contains(target)) return;
    if (target.closest("[aria-expanded='true']")) return;
    event.preventDefault();
    event.stopPropagation();
    onClose();
  };

  return (
    <aside id={id} className="vsol" data-mode={mode} data-expanded={props.expanded ? "" : undefined} aria-labelledby={titleId} inert={covered} onKeyDown={onKeyDown}>
      <Body {...props} titleId={titleId} variant="panel" />
    </aside>
  );
}

function Body({
  videos,
  pick,
  onPick,
  paperLabel,
  topics,
  from,
  solveHref,
  expanded,
  onToggleExpand,
  onClose,
  titleId,
  variant,
  focusOnOpen,
}: SolutionPanelProps & { titleId: string; variant: "panel" | "sheet" }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focusOnOpen && variant === "panel") heading.current?.focus({ preventScroll: true });
  }, [focusOnOpen, variant]);
  const video = videos.find((entry) => entry.id === pick.videoId) ?? videos[0]!;
  const questionVideos = videos.some((entry) => entry.kind === "question-explanation");
  const topic = video.topic ? topics[video.topic.topicId] : undefined;
  const options = videos.map((entry) => ({ value: entry.id, label: entry.title }));
  const covered = questionsText(coveredQuestions(video));

  let related: ReactNode = null;
  if (topic || solveHref) {
    related = (
      <ul className="vsol__links">
        {topic ? (
          <li>
            <span className="vsol__k">Related topic</span> <Link href={topic.href}>{topic.name}</Link>
          </li>
        ) : null}
        {solveHref ? (
          <li>
            <span className="vsol__k">Practise</span> <Link href={solveHref}>Solve this paper online</Link>
          </li>
        ) : null}
      </ul>
    );
  }

  return (
    <>
      <header className="vsol__head">
        {variant === "sheet" ? (
          <button type="button" className="vdlg__back" data-sol-start onClick={onClose}>
            <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
            <span>Return to paper</span>
          </button>
        ) : null}
        <div className="vsol__title">
          <h2 id={titleId} ref={heading} tabIndex={-1}>
            Solution videos
          </h2>
          <p>
            {paperLabel}
            {covered ? ` · ${covered}` : ""}
          </p>
        </div>
        {variant === "panel" ? (
          <div className="vsol__actions">
            <button
              type="button"
              className="ws-ibtn"
              aria-pressed={expanded}
              aria-label={expanded ? "Make the solution panel narrower" : "Make the solution panel wider"}
              title={expanded ? "Narrower" : "Wider"}
              onClick={onToggleExpand}
            >
              {expanded ? <Minimize2 width={18} height={18} strokeWidth={2} aria-hidden="true" /> : <Maximize2 width={18} height={18} strokeWidth={2} aria-hidden="true" />}
            </button>
            <button type="button" className="ws-ibtn" aria-label="Close solution videos" title="Close" onClick={onClose}>
              <X width={18} height={18} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </header>
      <div className="vsol__body">
        {videos.length > 1 ? (
          <Select
            className="fsel vsol__select"
            aria-label="Video"
            value={video.id}
            options={options}
            onValueChange={(value) => onPick({ videoId: value, chapterId: null })}
          >
            <span className="fsel__k" aria-hidden="true">
              Video
            </span>
            <span className="fsel__v vsol__select-v">{video.question ? `Question ${video.question.number}` : video.title}</span>
            <ChevronDown className="fsel__chev" width={16} height={16} strokeWidth={2} aria-hidden="true" />
          </Select>
        ) : null}
        <p className="vsol__scope">
          {questionVideos
            ? "These questions are filed under this sample paper as examples; the sample PDF doesn't contain them."
            : "The sample PDF doesn't contain these questions: the chapters follow the paper's multiple-choice questions, which you can solve online."}
        </p>
        <VideoStudy
          key={video.id}
          video={video}
          chapterId={pick.chapterId}
          surface="paper"
          href={videoHref(video, pick.chapterId) ?? from}
          from={from}
          layout="panel"
          heading="h3"
          related={related}
        />
      </div>
    </>
  );
}
