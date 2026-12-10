import type { VideoResource } from "@/data/video/model";

/*
 * The solution panel's sizes and what a `?watch=` link asks for (Phase 1B.6): pure, so the reader
 * can work out its layout without loading the panel, which loads when it is first opened.
 */

/** Keep in step with workspace.css (the panel sets --asst-w on the reader while it is open). The
 *  assistant's width (ASSISTANT_WIDTH), so the reader lays out the same with either panel open. */
export const SOLUTION_WIDTH = 380;
export const SOLUTION_WIDE = 600;

export interface SolutionPick {
  readonly videoId: string;
  readonly chapterId: string | null;
}

/** What `?watch=` asks for: "q3" (a question's own video, else its chapter), anything else the first video. */
export function pickFromWatch(videos: readonly VideoResource[], watch: string | null | undefined): SolutionPick | null {
  if (!videos.length) return null;
  const number = /^q(\d{1,3})$/.exec(watch ?? "")?.[1];
  if (number) {
    const n = Number(number);
    const own = videos.find((video) => video.kind === "question-explanation" && video.question?.number === n);
    if (own) return { videoId: own.id, chapterId: null };
    for (const video of videos) {
      const chapter = video.chapters.find((entry) => entry.question?.number === n && !entry.question.part);
      if (chapter) return { videoId: video.id, chapterId: chapter.id };
    }
  }
  return { videoId: videos[0]!.id, chapterId: null };
}
