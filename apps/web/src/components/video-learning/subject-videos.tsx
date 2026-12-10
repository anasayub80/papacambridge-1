"use client";

import { PageHead } from "@/components/learner/parts";
import { FilterSelect } from "@/components/papers/filter-select";
import type { VideoResource } from "@/data/video/model";
import { questionsText } from "@/data/video/model";
import { clockTime } from "@/lib/media-time";
import { useStudyOwner } from "@/lib/owner";
import { routes } from "@/lib/routes";
import { videoAccess } from "@/lib/video/access";
import { resumePoint, useVideoRecords, videoStatus, type VideoRecord } from "@/lib/video/progress";
import { CircleCheck, CirclePlay } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useVideoViewer } from "./use-video-viewer";

/*
 * A subject's videos (Phase 1B.6): an index, not a library or a player. Each row opens the video
 * where it belongs: a paper's solutions in the reader's solution panel, a topic video in the topic
 * workspace, a crash-course lesson in the course player.
 */

export interface PaperVideoEntry {
  readonly video: VideoResource;
  readonly href: string;
  readonly year: number;
  readonly session: string;
  readonly sessionLabel: string;
  /** "Paper 2 · Variant 2". */
  readonly heading: string;
}

export interface TopicVideoEntry {
  readonly video: VideoResource;
  readonly href: string;
  readonly topicName: string;
}

export interface LessonVideoEntry {
  readonly video: VideoResource;
  readonly href: string;
  readonly number: number;
  readonly title: string;
}

export interface CourseVideoGroup {
  readonly course: string;
  readonly title: string;
  readonly href: string;
  readonly lessons: readonly LessonVideoEntry[];
}

export interface SubjectVideosProps {
  readonly subjectName: string;
  readonly subjectLabel: string;
  readonly eyebrow: string;
  readonly subjectHref: string;
  readonly papers: readonly PaperVideoEntry[];
  readonly topics: readonly TopicVideoEntry[];
  readonly courses: readonly CourseVideoGroup[];
}

type Status = ReturnType<typeof videoStatus>;
const STATUS_LABELS: Record<Status, string> = { "not-started": "Not started", "in-progress": "In progress", complete: "Watched" };

function useRecordMap(): ReadonlyMap<string, VideoRecord> {
  const { owner } = useStudyOwner();
  const records = useVideoRecords(owner);
  return useMemo(() => new Map(records.map((record) => [record.id, record])), [records]);
}

function unique<T extends string | number>(values: readonly T[]): T[] {
  return [...new Set(values)];
}

export function SubjectVideos({ subjectName, subjectLabel, eyebrow, subjectHref, papers, topics, courses }: SubjectVideosProps) {
  const records = useRecordMap();
  const [year, setYear] = useState<number | undefined>();
  const [session, setSession] = useState<string | undefined>();
  const [heading, setHeading] = useState<string | undefined>();
  const [status, setStatus] = useState<Status | undefined>();
  const statusOf = (video: VideoResource): Status => {
    const record = records.get(video.id);
    return record && record.version === video.version ? videoStatus(record) : "not-started";
  };
  const shown = papers.filter(
    (entry) =>
      (year === undefined || entry.year === year) &&
      (session === undefined || entry.session === session) &&
      (heading === undefined || entry.heading === heading) &&
      (status === undefined || statusOf(entry.video) === status),
  );
  const years = unique(papers.map((entry) => entry.year)).sort((a, b) => b - a);
  const sessions = unique(papers.map((entry) => entry.session));
  const headings = unique(papers.map((entry) => entry.heading)).sort();
  const filtered = year !== undefined || session !== undefined || heading !== undefined || status !== undefined;

  return (
    <div className="lpage">
      <nav aria-label="Breadcrumb" className="lcrumbs">
        <ol>
          <li>
            <Link href={routes.learnSubjects()}>My subjects</Link>
          </li>
          <li>
            <Link href={subjectHref}>{subjectLabel}</Link>
          </li>
          <li aria-current="page">Videos</li>
        </ol>
      </nav>
      <PageHead
        title={`${subjectName} videos`}
        eyebrow={eyebrow}
        lede="Each video opens where you study: solutions beside the paper, topic videos beside the notes, lessons in the course."
      />

      <div className="lstack">
        <section className="lsec" aria-labelledby="svid-papers">
          <div className="lsec__head">
            <h2 className="lsec__title" id="svid-papers">
              Past-paper solutions
            </h2>
          </div>
          {papers.length ? (
            <>
              <div className="svid__filters" role="group" aria-label="Filter past-paper solutions">
                {years.length > 1 ? (
                  <FilterSelect label="Year" allLabel="All years" value={year} options={years.map((value) => ({ value, label: String(value) }))} onChange={setYear} />
                ) : null}
                {sessions.length > 1 ? (
                  <FilterSelect
                    label="Series"
                    allLabel="All series"
                    value={session}
                    options={sessions.map((value) => ({ value, label: papers.find((entry) => entry.session === value)!.sessionLabel }))}
                    onChange={setSession}
                  />
                ) : null}
                {headings.length > 1 ? (
                  <FilterSelect label="Paper" allLabel="All papers" value={heading} options={headings.map((value) => ({ value, label: value }))} onChange={setHeading} />
                ) : null}
                <FilterSelect
                  label="Status"
                  allLabel="Any status"
                  value={status}
                  options={(Object.keys(STATUS_LABELS) as Status[]).map((value) => ({ value, label: STATUS_LABELS[value] }))}
                  onChange={setStatus}
                />
              </div>
              <p className="sr-only" role="status">
                {filtered ? `${shown.length} of ${papers.length} solutions shown` : ""}
              </p>
              {shown.length ? (
                <ul className="lrows">
                  {shown.map((entry) => (
                    <VideoRow
                      key={entry.video.id}
                      video={entry.video}
                      href={entry.href}
                      kind={`${entry.sessionLabel} ${entry.year} · ${entry.heading}`}
                      detail={entry.video.question ? questionsText([entry.video.question.number]) : null}
                      record={records.get(entry.video.id) ?? null}
                    />
                  ))}
                </ul>
              ) : (
                <div className="lempty">
                  <p className="lempty__title">No solutions match these filters</p>
                  <div className="lempty__action">
                    <button
                      type="button"
                      className="btn btn--neutral btn--sm"
                      onClick={() => {
                        setYear(undefined);
                        setSession(undefined);
                        setHeading(undefined);
                        setStatus(undefined);
                      }}
                    >
                      Clear filters
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <p className="lsec__lede">No past-paper solutions for this subject in the prototype yet.</p>
          )}
        </section>

        <section className="lsec" aria-labelledby="svid-topics">
          <div className="lsec__head">
            <h2 className="lsec__title" id="svid-topics">
              Topic videos
            </h2>
          </div>
          {topics.length ? (
            <ul className="lrows">
              {topics.map((entry) => (
                <VideoRow key={entry.video.id} video={entry.video} href={entry.href} kind={entry.topicName} detail={null} record={records.get(entry.video.id) ?? null} />
              ))}
            </ul>
          ) : (
            <p className="lsec__lede">No topic videos for this subject in the prototype yet.</p>
          )}
        </section>

        {courses.map((course) => (
          <section className="lsec" key={course.course} aria-labelledby={`svid-${course.course}`}>
            <div className="lsec__head">
              <h2 className="lsec__title" id={`svid-${course.course}`}>
                {course.title}
              </h2>
              <Link className="lsec__link lsec__action" href={course.href}>
                Course page
              </Link>
            </div>
            <ul className="lrows">
              {course.lessons.map((lesson) => (
                <VideoRow
                  key={lesson.video.id + lesson.number}
                  video={lesson.video}
                  href={lesson.href}
                  kind={`Lesson ${lesson.number}`}
                  title={lesson.title}
                  detail={null}
                  record={records.get(lesson.video.id) ?? null}
                  course={course.course}
                />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

function VideoRow({
  video,
  href,
  kind,
  title,
  detail,
  record,
  course,
}: {
  video: VideoResource;
  href: string;
  kind: string;
  title?: string;
  detail: string | null;
  record: VideoRecord | null;
  /** Shown as a lesson of this course: the access tag says how the course opens it. */
  course?: string;
}) {
  const viewer = useVideoViewer();
  const access = videoAccess(course ? { ...video, access: video.access.filter((route) => route.kind === "course" && route.course === course) } : video, viewer);
  const current = record && record.version === video.version ? record : null;
  const status = videoStatus(current);
  const resume = resumePoint(current);
  const tag = access.status === "checking" ? null : access.label;
  return (
    <li className="lrow svid-row">
      <CirclePlay className="svid-row__icon" width={20} height={20} strokeWidth={1.8} aria-hidden="true" />
      <div className="lrow__body">
        <p className="lrow__kind">{kind}</p>
        <Link className="lrow__title" href={href}>
          {title ?? video.title}
        </Link>
        <p className="lrow__meta svid-row__meta">
          {status === "complete" ? <CircleCheck width={14} height={14} strokeWidth={2.2} aria-hidden="true" /> : null}
          <span>
            {[
              clockTime(video.durationSec),
              `${video.chapters.length} chapters`,
              detail,
              status === "complete" ? "Watched" : status === "in-progress" ? (resume > 0 ? `Resume at ${clockTime(resume)}` : "Started") : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </p>
      </div>
      {tag ? <span className={`tag ${access.status === "open" && access.source === "purchase" ? "" : "tag--accent"}`}>{tag}</span> : null}
    </li>
  );
}
