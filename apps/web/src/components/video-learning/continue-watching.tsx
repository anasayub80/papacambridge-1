"use client";

import { Meter, SubjectContext } from "@/components/learner/parts";
import { runningPass } from "@/data/learner-access";
import { VIDEO_KIND_LABELS } from "@/data/video/model";
import { clockTime } from "@/lib/media-time";
import { useStudyOwner } from "@/lib/owner";
import { routes } from "@/lib/routes";
import { isSitePath } from "@/lib/tab-store";
import { resumePoint, useVideoRecords, watchedShare, type VideoRecord } from "@/lib/video/progress";
import { ArrowRight, CirclePlay } from "lucide-react";
import Link from "next/link";
import type { AccessStateId } from "@/data/pro-sessions";

/*
 * Home's "Continue watching" (Phase 1B.6): this tab's unfinished videos, newest first, each opening
 * where it was last watched (the reader's solution panel, a review question's paper, the topic
 * workspace or the course player), and the last finished course lesson to review. Real records
 * only, never sample data; one row per video.
 */

const SHOWN = 3;

function actionLabel(record: VideoRecord): string {
  if (record.complete) return record.surface === "course" ? "Review lesson" : "Watch again";
  if (record.surface === "question" || record.surface === "paper") return "Resume explanation";
  if (record.surface === "course") return "Continue lesson";
  return "Continue watching";
}

function detail(record: VideoRecord): string {
  if (record.complete) return "Watched";
  const resume = resumePoint(record);
  return [`${record.chapters.length} chapter${record.chapters.length === 1 ? "" : "s"} watched`, resume > 0 ? `stopped at ${clockTime(resume)}` : null]
    .filter(Boolean)
    .join(" · ");
}

/** Pro's own videos lock when the pass ends; what was watched stays listed. */
function lockTag(record: VideoRecord, accessState: AccessStateId): string | null {
  if (record.source === "purchase" || runningPass(accessState)) return null;
  return accessState === "expired" ? "Pro ended" : "Pro";
}

export function ContinueWatching({ accessState, heading: Heading = "h2" }: { accessState: AccessStateId; heading?: "h2" | "h3" }) {
  const { owner } = useStudyOwner();
  const records = useVideoRecords(owner);
  const open = records.filter((record) => !record.complete && (record.position > 0 || record.watched.length > 0) && isSitePath(record.href));
  const review = records.find((record) => record.complete && record.surface === "course" && isSitePath(record.href));
  const rows = [...open.slice(0, SHOWN), ...(review ? [review] : [])];
  if (!rows.length) return null;
  return (
    <section className="lsec" aria-labelledby="home-watching">
      <div className="lsec__head">
        <Heading className="lsec__title" id="home-watching">
          Continue watching
        </Heading>
        <Link className="lsec__link lsec__action" href={routes.learnLibrary("history", { type: "video" })}>
          Video history
        </Link>
      </div>
      <ul className="lacts">
        {rows.map((record) => {
          const tag = lockTag(record, accessState);
          return (
            <li className="lact" key={record.id}>
              <CirclePlay className="lact__icon" width={20} height={20} strokeWidth={1.8} aria-hidden="true" />
              <div className="lact__body">
                <p className="lact__kind">
                  {VIDEO_KIND_LABELS[record.kind]} · <SubjectContext subjectKey={record.subjectKey} />
                </p>
                <Link className="lact__title" href={record.href}>
                  <span className="sr-only">{actionLabel(record)}: </span>
                  {record.title}
                </Link>
                <p className="lact__detail">
                  <span>
                    {actionLabel(record)} · {detail(record)}
                  </span>
                  {record.complete ? null : <Meter value={watchedShare(record)} label={`${Math.round(watchedShare(record) * 100)}% watched`} />}
                  {tag ? <span className="tag tag--accent">{tag}</span> : null}
                </p>
              </div>
              <ArrowRight className="lact__go" width={18} height={18} strokeWidth={2} aria-hidden="true" />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
