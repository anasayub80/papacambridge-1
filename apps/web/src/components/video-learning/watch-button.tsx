"use client";

import type { VideoResource } from "@/data/video/model";
import { videoAccess } from "@/lib/video/access";
import type { VideoSurface } from "@/lib/video/progress";
import { CirclePlay } from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";
import { useVideoViewer } from "./use-video-viewer";

const loadDialog = () => import("./video-dialog");
const VideoDialog = dynamic(loadDialog, { ssr: false });

export interface WatchButtonProps {
  video: VideoResource;
  chapterId: string | null;
  surface: VideoSurface;
  /** The page that opens the video in its own workspace ("Continue watching"). */
  href: string;
  from: string;
  /** "Watch solution", "Watch the explanation". */
  label?: string;
  returnLabel: string;
  className?: string;
}

/**
 * "Watch solution" beside a reviewed question. Shown only where a video is mapped to the question;
 * its tag says how it opens (Pro, Included with Pro, In your course, Pro ended). The dialog and its
 * player code load on first use, so the page that shows the button carries neither.
 */
export function WatchButton({ video, chapterId, surface, href, from, label = "Watch solution", returnLabel, className }: WatchButtonProps) {
  const [open, setOpen] = useState(false);
  const [used, setUsed] = useState(false);
  const access = videoAccess(video, useVideoViewer());
  const tag = access.status === "checking" ? null : access.label;
  return (
    <>
      <button
        type="button"
        className={`vwb ${className ?? ""}`}
        aria-haspopup="dialog"
        onPointerEnter={() => void loadDialog()}
        onFocus={() => void loadDialog()}
        onClick={() => {
          setUsed(true);
          setOpen(true);
        }}
      >
        <CirclePlay width={18} height={18} strokeWidth={2} aria-hidden="true" />
        <span>{label}</span>
        {tag ? <span className={`tag ${access.status === "open" && access.source === "purchase" ? "" : "tag--accent"} vwb__tag`}>{tag}</span> : null}
      </button>
      {used ? (
        <VideoDialog
          open={open}
          onClose={() => setOpen(false)}
          video={video}
          chapterId={chapterId}
          surface={surface}
          href={href}
          from={from}
          returnLabel={returnLabel}
        />
      ) : null}
    </>
  );
}
