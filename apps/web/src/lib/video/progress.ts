import { useMemo } from "react";
import type { VideoKind } from "@/data/video/model";
import { createRecordStore, useOwnedRecords } from "@/lib/learning/records";
import { isSitePath } from "@/lib/tab-store";
import type { VideoSource } from "./access";


/*
 * Video progress (Phase 1B.6), one record per owner and video, kept in this browser tab only
 * (sessionStorage, like every other study record): closing the tab clears it and nothing is sent
 * anywhere. Every surface that plays a video (the reader's solution panel, MCQ and topical
 * review, the topic workspace and the course player) reads and writes the same record, so a video
 * resumes where it was left wherever it is opened again.
 *
 * Position and completion are separate. The position is where to resume. "Watched" is measured:
 * only continuous playback counts (each forward step between two time updates while playing, no
 * longer than the wall-clock time between them allows at 2× speed), so seeking or dragging to the
 * end watches nothing. A chapter, and the video,
 * count as watched once WATCHED_SHARE of it has played. That share is a reversible prototype
 * default (DEVELOPMENT_PLAN): the owner has not decided a completion rule.
 */

export const VIDEO_PROGRESS_KEY = "pc_video_progress_v1";
/** Share of a chapter or video that must have played to count as watched (prototype default). */
export const WATCHED_SHARE = 0.9;
/** The fastest playback speed the player offers: a step faster than this is a seek. */
const FASTEST = 2;
/** Positions this close to either end resume from the start. */
export const RESUME_MARGIN = 3;

export type VideoSurface = "paper" | "question" | "topic" | "course";

export interface VideoRecord {
  readonly owner: string;
  /** The video id. */
  readonly id: string;
  readonly updatedAt: number;
  /** The content version the record was made against. */
  readonly version: string;
  readonly subjectKey: string;
  readonly kind: VideoKind;
  readonly title: string;
  /** Resume position and the media's real length, in seconds. */
  readonly position: number;
  readonly duration: number;
  /** Played stretches, merged and sorted: [start, end] seconds. */
  readonly watched: readonly (readonly [number, number])[];
  /** Chapters watched (WATCHED_SHARE of each played). */
  readonly chapters: readonly string[];
  /** The chapter last playing. */
  readonly chapter: string | null;
  readonly complete: boolean;
  /** How it was open when last watched. */
  readonly source: VideoSource;
  /** Where it was last watched, and the page that opens it there again. */
  readonly surface: VideoSurface;
  readonly href: string;
}

const KINDS: readonly VideoKind[] = ["paper-solution", "question-explanation", "topic-revision", "course-lesson"];
const SOURCES: readonly VideoSource[] = ["pro", "purchase", "pro-included"];
const SURFACES: readonly VideoSurface[] = ["paper", "question", "topic", "course"];
const seconds = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 36_000;
const text = (value: unknown, max = 200): value is string => typeof value === "string" && value.length <= max;

function isRecord(value: unknown): value is VideoRecord {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    text(v.owner, 80) &&
    text(v.id) &&
    typeof v.updatedAt === "number" &&
    text(v.version, 40) &&
    text(v.subjectKey, 120) &&
    KINDS.includes(v.kind as VideoKind) &&
    text(v.title) &&
    seconds(v.position) &&
    seconds(v.duration) &&
    Array.isArray(v.watched) &&
    v.watched.length <= 200 &&
    v.watched.every((range) => Array.isArray(range) && range.length === 2 && seconds(range[0]) && seconds(range[1]) && range[0] <= range[1]) &&
    Array.isArray(v.chapters) &&
    v.chapters.length <= 200 &&
    v.chapters.every((id) => text(id, 40)) &&
    (v.chapter === null || text(v.chapter, 40)) &&
    typeof v.complete === "boolean" &&
    SOURCES.includes(v.source as VideoSource) &&
    SURFACES.includes(v.surface as VideoSurface) &&
    isSitePath(v.href)
  );
}

export const videoRecords = createRecordStore<VideoRecord>(VIDEO_PROGRESS_KEY, isRecord, 100);

/** The owner's video records, newest first. */
export function useVideoRecords(owner: string): readonly VideoRecord[] {
  return useOwnedRecords(videoRecords, owner);
}

/** One video's record for the owner (re-renders when it changes). */
export function useVideoRecord(owner: string, id: string): VideoRecord | null {
  const records = useVideoRecords(owner);
  return useMemo(() => records.find((record) => record.id === id) ?? null, [records, id]);
}

/* ---------- Watched time (pure) ---------- */

/**
 * Whether a forward step of the position, `step` seconds of media in `wall` seconds of real time,
 * is playback rather than a seek: no faster than the fastest speed (plus a little slack for timer
 * jitter), and never a long jump.
 */
export function isPlaybackStep(step: number, wall: number): boolean {
  return step > 0 && step <= Math.min(10, wall * FASTEST + 0.75);
}

type Range = readonly [number, number];

/** Adds a played stretch and merges overlapping or touching ones. */
export function addWatched(ranges: readonly Range[], from: number, to: number): Range[] {
  if (!(to > from)) return [...ranges];
  const all = [...ranges, [from, to] as const].sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const [start, end] of all) {
    const last = merged[merged.length - 1];
    if (last && start <= last[1] + 0.25) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }
  return merged;
}

/** Seconds of [start, end) that have played. */
export function playedWithin(ranges: readonly Range[], start: number, end: number): number {
  let total = 0;
  for (const [a, b] of ranges) total += Math.max(0, Math.min(b, end) - Math.max(a, start));
  return total;
}

/** Whether enough of [start, end) has played to count as watched. */
export function isWatched(ranges: readonly Range[], start: number, end: number): boolean {
  const length = end - start;
  return length > 0 && playedWithin(ranges, start, end) >= length * WATCHED_SHARE - 0.01;
}

/** Share of the whole video played, 0–1. */
export function watchedShare(record: Pick<VideoRecord, "watched" | "duration"> | null): number {
  if (!record || !(record.duration > 0)) return 0;
  return Math.min(1, playedWithin(record.watched, 0, record.duration) / record.duration);
}

/** Where to resume: the saved position, unless it is at either end. */
export function resumePoint(record: Pick<VideoRecord, "position" | "duration"> | null): number {
  if (!record) return 0;
  return record.position > RESUME_MARGIN && record.position < record.duration - RESUME_MARGIN ? record.position : 0;
}

/** "Watched", "2:05 left", "Not started": what a list row says about a record. */
export function videoStatus(record: VideoRecord | null): "complete" | "in-progress" | "not-started" {
  if (!record) return "not-started";
  if (record.complete) return "complete";
  return record.watched.length || record.position > 0 ? "in-progress" : "not-started";
}
