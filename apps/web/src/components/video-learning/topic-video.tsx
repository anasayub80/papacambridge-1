"use client";

import { ContentBlocks } from "@/components/learning/content/blocks";
import { sectionAnchor } from "@/components/learning/notes/note-article";
import type { NoteSection, RevisionNote } from "@/data/learning/model";
import type { VideoChapter, VideoResource } from "@/data/video/model";
import { clockTime } from "@/lib/media-time";
import { useStudyOwner } from "@/lib/owner";
import { videoAccess } from "@/lib/video/access";
import { resumePoint, useVideoRecord, videoStatus } from "@/lib/video/progress";
import { BookOpen, CircleCheck, CirclePlay } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useVideoViewer } from "./use-video-viewer";
import { VideoStudy } from "./video-study";

/*
 * The topic video in the topic workspace (Phase 1B.6). The Video view plays it with the note
 * section its current chapter covers beside it on wide screens (below on narrow ones); the Notes
 * view shows a compact strip that opens the Video view. Chapters map to note sections by id only.
 */

/** The note's anchor prefix (NoteReader's `PREFIX`). */
const NOTE_PREFIX = "n-";

export interface TopicVideoViewProps {
  video: VideoResource;
  note: RevisionNote | null;
  /** `?chapter=`, else the first chapter on the chosen subtopic. */
  chapterId: string | null;
  /** This view (kept for Continue watching) and the way back for sign-in and Pro. */
  href: string;
  /** The Notes view (the note section link adds its anchor). */
  notesHref: string;
  related?: ReactNode;
}

export function TopicVideoView({ video, note, chapterId, href, notesHref, related }: TopicVideoViewProps) {
  const [chapter, setChapter] = useState<VideoChapter | null>(() => video.chapters.find((entry) => entry.id === chapterId) ?? video.chapters[0] ?? null);
  const section: NoteSection | null = chapter?.noteSection ? (note?.sections.find((entry) => entry.id === chapter.noteSection) ?? null) : null;
  return (
    <div className="tvid" data-note={section ? "" : undefined}>
      <div className="tvid__video">
        <VideoStudy
          video={video}
          chapterId={chapterId}
          surface="topic"
          href={href}
          from={href}
          layout="panel"
          heading="h3"
          feature="revision"
          onChapterChange={(next) => setChapter(next)}
          related={related}
        />
      </div>
      {section ? (
        <aside className="tvid__note" aria-labelledby="tvid-note-h">
          <p className="tvid__note-k">
            <BookOpen width={16} height={16} strokeWidth={2} aria-hidden="true" />
            In the note
          </p>
          <h3 className="tvid__note-t" id="tvid-note-h">
            {section.title}
          </h3>
          <div className="tvid__note-body">
            <ContentBlocks blocks={section.blocks} headingLevel={4} />
          </div>
          <Link className="lsec__link" href={`${notesHref}#${sectionAnchor(NOTE_PREFIX, section.id)}`}>
            Read it in the note
          </Link>
        </aside>
      ) : null}
    </div>
  );
}

/** The Notes view's compact link to the topic video, with where the student stopped. */
export function TopicVideoStrip({ video, href }: { video: VideoResource; href: string }) {
  const { owner } = useStudyOwner();
  const record = useVideoRecord(owner, video.id);
  const current = record && record.version === video.version ? record : null;
  const status = videoStatus(current);
  const resume = resumePoint(current);
  const access = videoAccess(video, useVideoViewer());
  return (
    <Link className="tvid-strip" href={href}>
      <CirclePlay className="tvid-strip__icon" width={22} height={22} strokeWidth={1.8} aria-hidden="true" />
      <span className="tvid-strip__text">
        <span className="tvid-strip__k">Topic video</span>
        <span className="tvid-strip__t">{video.title}</span>
        <span className="tvid-strip__m">
          {status === "complete" ? <CircleCheck width={14} height={14} strokeWidth={2.2} aria-hidden="true" /> : null}
          {[
            clockTime(video.durationSec),
            `${video.chapters.length} chapters`,
            status === "complete" ? "Watched" : status === "in-progress" && resume > 0 ? `Resume at ${clockTime(resume)}` : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </span>
      {access.status !== "checking" ? (
        <span className={`tag ${access.status === "open" && access.source === "purchase" ? "" : "tag--accent"}`}>{access.label}</span>
      ) : null}
    </Link>
  );
}
