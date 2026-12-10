import type { SampleClipId } from "../course-model";

/*
 * Educational video resources (Phase 1B.6). One small typed model for every video a student can
 * watch: a past paper worked through (one video with a chapter per question), a single question
 * explained (long papers may have one video per question instead), a topic revision video, and a
 * crash-course lesson. Every reference is optional except the subject, so a paper video needs no
 * topic and a topic video no paper; each one that is given uses the ids the rest of the product
 * already uses (past-paper slugs, MCQ bank and topical question ids, the shared syllabus topic and
 * subtopic ids, note section ids, course and lesson ids). `validate.ts` checks them on the server.
 *
 * Pure and small (no fixtures), so client components can read a resource's chapters and access
 * routes without loading the player, the media, the paper fixtures or a question bank.
 *
 * Prototype media: only the three synthetic clips in `public/samples/video` (SAMPLE_CLIPS). Their
 * real lengths are the only durations used; chapters never run past them (tested against the MP4
 * headers). Production media needs server-checked access and short-lived signed delivery (Phase 6);
 * nothing here is a production media URL.
 */

export type VideoKind = "paper-solution" | "question-explanation" | "topic-revision" | "course-lesson";

export const VIDEO_KIND_LABELS: Readonly<Record<VideoKind, string>> = {
  "paper-solution": "Paper solution",
  "question-explanation": "Question explanation",
  "topic-revision": "Topic video",
  "course-lesson": "Course lesson",
};

/** A question on a past paper, with the ids the same question has elsewhere. */
export interface VideoQuestionRef {
  /** The paper's slug in the subject's listing ("2025-mj-22"). */
  readonly paper: string;
  /** The question number on that paper. */
  readonly number: number;
  /** The same question in the MCQ bank ("caie/igcse/physics-0625/2025-mj-22#3"). */
  readonly mcqId?: string;
  /** The same question as an interactive topical question ("tq:physics.motion:03"). */
  readonly topicQuestionId?: string;
  /** One part of the question ("a", "b"), for a chapter per part. */
  readonly part?: string;
}

/** A syllabus topic and, optionally, one of its subtopics (ids from `data/syllabus.ts`). */
export interface VideoTopicRef {
  readonly topicId: string;
  readonly subtopicId?: string;
}

export interface VideoChapter {
  /** Stable within the video ("q3", "acceleration"): links, progress and saved places use it. */
  readonly id: string;
  /** "Question 3", "(b) Acceleration". */
  readonly title: string;
  /** Seconds from the start. */
  readonly start: number;
  /** Seconds; omitted when the chapter runs to the next one (or the end of the video). */
  readonly end?: number;
  readonly question?: VideoQuestionRef;
  readonly topic?: VideoTopicRef;
  /** The revision note section this chapter explains (the note of the video's topic). */
  readonly noteSection?: string;
}

/**
 * How a student may be able to watch it. A video can have several routes, kept distinct: as a Pro
 * benefit (while a pass runs), or as a lesson of a separately sold course (bought, or a labelled
 * sample of Pro inclusion). Display only: the server decides real access (Phase 5).
 */
export type VideoAccessRoute =
  | { readonly kind: "pro"; readonly feature: "solving-videos" | "revision-videos" }
  | { readonly kind: "course"; readonly course: string; readonly lesson: string };

/** Publishing state. Production adds "draft" and "in-review" (admin, Phase 1C). */
export type VideoAvailability = "published" | "withdrawn";

/** Editorial and rights fields the admin portal will manage (Phase 1C). Synthetic in the prototype. */
export interface VideoEditorial {
  readonly status: "synthetic";
  /** Real people only, once real recordings exist. Always null: no presenter is invented. */
  readonly presenter: null;
  readonly reviewer: null;
  readonly rights: "original-synthetic";
  readonly publishedAt: null;
  /** How many free previews a Free student gets: not decided, so none is set. */
  readonly previewAllowance: null;
}

export const SYNTHETIC_VIDEO: VideoEditorial = {
  status: "synthetic",
  presenter: null,
  reviewer: null,
  rights: "original-synthetic",
  publishedAt: null,
  previewAllowance: null,
};

/** A course lesson that plays the video. Titles are checked against the course (validate.ts). */
export interface VideoLessonRef {
  readonly course: string;
  readonly lesson: string;
  readonly courseTitle: string;
  readonly lessonTitle: string;
  /** 1-based position of the lesson in the course. */
  readonly number: number;
}

export interface VideoResource {
  /** Stable id ("vid:caie/igcse/physics-0625:2025-mj-22"). */
  readonly id: string;
  /** Content version: progress records keep it, so a re-recorded video is noticed. */
  readonly version: string;
  readonly kind: VideoKind;
  readonly title: string;
  readonly summary: string;
  /** "caie/igcse/physics-0625": board, qualification and subject (with its code) in one key. */
  readonly subjectKey: string;
  /** The syllabus version the topic ids come from ("sample/physics/v1"), when it has any. */
  readonly syllabusVersion: string | null;
  readonly topic: VideoTopicRef | null;
  /** The paper it solves (paper solutions and question explanations). */
  readonly paper: { readonly item: string } | null;
  /** The one question it explains (question explanations). */
  readonly question: VideoQuestionRef | null;
  /** Course lessons that play this same video (progress is shared), with their titles for display. */
  readonly lessons: readonly VideoLessonRef[];
  /** Seconds: the media's real length. */
  readonly durationSec: number;
  readonly media: SampleClipId;
  /** Poster image. */
  readonly thumbnail: string;
  /** Timed captions (WebVTT), or null. */
  readonly captions: string | null;
  /** "captions": the transcript is the timed captions; null: no transcript (never invented). */
  readonly transcript: "captions" | null;
  readonly chapters: readonly VideoChapter[];
  readonly access: readonly VideoAccessRoute[];
  readonly availability: VideoAvailability;
  /** Flashcard deck and topical questions to review next. */
  readonly related: { readonly deck?: string; readonly questions?: readonly string[] };
  readonly editorial: VideoEditorial;
}

/* ---------- Chapters ---------- */

/** Where a chapter ends: its own end, else the next chapter's start, else the end of the video. */
export function chapterEnd(chapters: readonly VideoChapter[], index: number, duration: number): number {
  const chapter = chapters[index]!;
  return chapter.end ?? chapters[index + 1]?.start ?? duration;
}

/** The chapter playing at a time, or -1 (before the first chapter, or in a gap after an `end`). */
export function chapterIndexAt(chapters: readonly VideoChapter[], time: number, duration: number): number {
  for (let i = chapters.length - 1; i >= 0; i--) {
    if (time >= chapters[i]!.start) return time < chapterEnd(chapters, i, duration) || (i === chapters.length - 1 && time >= duration) ? i : -1;
  }
  return -1;
}

const CHAPTER_ID = /^[a-z0-9][a-z0-9-]{0,39}$/;

/**
 * What is wrong with a chapter list, as readable messages (empty when it is valid): ids unique and
 * well formed, titles present, starts in order inside the video, ends after starts, never past the
 * video or into the next chapter.
 */
export function chapterIssues(chapters: readonly VideoChapter[], duration: number): string[] {
  const issues: string[] = [];
  if (!(Number.isFinite(duration) && duration > 0)) return ["The video has no length."];
  const ids = new Set<string>();
  chapters.forEach((chapter, index) => {
    const label = `Chapter ${index + 1} (${chapter.id})`;
    if (!CHAPTER_ID.test(chapter.id)) issues.push(`${label}: the id must be lower-case letters, digits and hyphens.`);
    if (ids.has(chapter.id)) issues.push(`${label}: the id is used twice.`);
    ids.add(chapter.id);
    if (!chapter.title.trim()) issues.push(`${label}: no title.`);
    if (!Number.isFinite(chapter.start) || chapter.start < 0) issues.push(`${label}: the start must be 0 or later.`);
    if (chapter.start >= duration) issues.push(`${label}: starts at or after the end of the video.`);
    const previous = chapters[index - 1];
    if (previous && chapter.start <= previous.start) issues.push(`${label}: starts before or with the chapter before it.`);
    if (chapter.end !== undefined) {
      if (!Number.isFinite(chapter.end) || chapter.end <= chapter.start) issues.push(`${label}: ends before it starts.`);
      if (chapter.end > duration) issues.push(`${label}: ends after the video.`);
      const next = chapters[index + 1];
      if (next && chapter.end > next.start) issues.push(`${label}: runs into the next chapter.`);
    }
  });
  return issues;
}

/** The chapter for one question on a paper (and part), if the video has one. */
export function chapterForQuestion(video: Pick<VideoResource, "chapters">, ref: { readonly paper?: string; readonly number?: number; readonly id?: string }): VideoChapter | null {
  return (
    video.chapters.find((chapter) => {
      const q = chapter.question;
      if (!q) return false;
      if (ref.id && (q.mcqId === ref.id || q.topicQuestionId === ref.id)) return !q.part;
      return ref.paper !== undefined && q.paper === ref.paper && q.number === ref.number && !q.part;
    }) ?? null
  );
}

/** The question numbers a video covers, in order. */
export function coveredQuestions(video: Pick<VideoResource, "chapters" | "question">): number[] {
  const numbers = new Set<number>();
  if (video.question) numbers.add(video.question.number);
  for (const chapter of video.chapters) if (chapter.question) numbers.add(chapter.question.number);
  return [...numbers].sort((a, b) => a - b);
}

/** "Questions 1–5", "Question 3", "Questions 6 and 7". */
export function questionsText(numbers: readonly number[]): string {
  if (!numbers.length) return "";
  if (numbers.length === 1) return `Question ${numbers[0]}`;
  const run = numbers.every((n, i) => i === 0 || n === numbers[i - 1]! + 1);
  if (run && numbers.length > 2) return `Questions ${numbers[0]}–${numbers[numbers.length - 1]}`;
  return `Questions ${numbers.slice(0, -1).join(", ")} and ${numbers[numbers.length - 1]}`;
}

export interface QuestionVideo {
  readonly video: VideoResource;
  /** The question's chapter in a paper video, or null for a video of its own (from the start). */
  readonly chapterId: string | null;
}

/**
 * Which video explains each question, by the question's stable id only (an MCQ bank id or a
 * topical question id): a video of the question's own, else the whole-question chapter of a paper
 * video. Pure, so pages pass a subject's videos and build the map where they need it.
 */
export function questionVideos(videos: readonly VideoResource[]): ReadonlyMap<string, QuestionVideo> {
  const map = new Map<string, QuestionVideo>();
  for (const video of videos) {
    if (video.availability !== "published") continue;
    for (const id of [video.question?.mcqId, video.question?.topicQuestionId]) if (id) map.set(id, { video, chapterId: null });
  }
  for (const video of videos) {
    if (video.availability !== "published" || video.kind === "question-explanation") continue;
    for (const chapter of video.chapters) {
      const q = chapter.question;
      if (!q || q.part) continue;
      for (const id of [q.mcqId, q.topicQuestionId]) if (id && !map.has(id)) map.set(id, { video, chapterId: chapter.id });
    }
  }
  return map;
}
