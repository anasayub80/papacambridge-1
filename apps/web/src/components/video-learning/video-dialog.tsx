"use client";

import type { VideoResource } from "@/data/video/model";
import type { VideoSurface } from "@/lib/video/progress";
import { ModalDialog } from "@papacambridge/ui";
import { ArrowLeft, X } from "lucide-react";
import { useSyncExternalStore } from "react";
import { VideoStudy } from "./video-study";

const PHONE = "(max-width: 720px)";
const subscribePhone = (callback: () => void) => {
  const list = window.matchMedia?.(PHONE);
  list?.addEventListener("change", callback);
  return () => list?.removeEventListener("change", callback);
};

export interface VideoDialogProps {
  open: boolean;
  onClose: () => void;
  video: VideoResource;
  chapterId: string | null;
  surface: VideoSurface;
  href: string;
  from: string;
  /** "Return to question 3": the way back, named after where the student was. */
  returnLabel: string;
}

/**
 * A video over the page it was opened from (MCQ and topical review): a dialog on wide screens and
 * a full-screen sheet on phones, with the way back named ("Return to question 3"). The page under it
 * stays mounted, so answers, marks, rough work, review state and scroll position are untouched,
 * and focus returns to the Watch button on close. Watching never changes a score.
 */
export default function VideoDialog({ open, onClose, video, chapterId, surface, href, from, returnLabel }: VideoDialogProps) {
  const phone = useSyncExternalStore(subscribePhone, () => Boolean(window.matchMedia?.(PHONE).matches), () => false);
  return (
    <ModalDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title={video.title}
      hideHeader
      placement={phone ? "sheet" : "center"}
      className={phone ? undefined : "max-w-[720px]"}
      initialFocus={() => document.querySelector<HTMLElement>("[data-vdlg-start]") ?? true}
    >
      <div className="vdlg" data-placement={phone ? "sheet" : "center"}>
        <div className="vdlg__head">
          <button type="button" className="vdlg__back" data-vdlg-start onClick={onClose}>
            <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
            <span>{returnLabel}</span>
          </button>
          {phone ? null : (
            <button type="button" className="vdlg__close" aria-label={`Close ${video.title}`} title="Close" onClick={onClose}>
              <X width={18} height={18} strokeWidth={2} aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="vdlg__body">
          <VideoStudy video={video} chapterId={chapterId} surface={surface} href={href} from={from} layout="panel" heading="h2" />
        </div>
      </div>
    </ModalDialog>
  );
}
