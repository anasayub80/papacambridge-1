"use client";

import type { BoardSlug } from "@/data/boards";
import type { McqPaperMeta } from "@/data/mcq/model";
import { useMcqOwner, useOwnerAttempts } from "@/lib/mcq/attempt-store";
import { answeredCount } from "@/lib/mcq/attempt";
import { paperProgress, paperStateLabel, scoreText, type PaperProgress } from "@/lib/mcq/progress";
import { routes } from "@/lib/routes";
import { mcqPaperDetail, mcqPaperName } from "@/data/mcq/registry";
import { useHydrated } from "@/lib/tab-store";
import { ChevronRight, CircleCheck, CircleDashed, CirclePlay } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";

export function usePaperProgress(paperId: string): PaperProgress | null {
  const hydrated = useHydrated();
  const { owner } = useMcqOwner();
  const attempts = useOwnerAttempts(owner);
  const progress = useMemo(() => paperProgress(attempts, paperId), [attempts, paperId]);
  return hydrated ? progress : null;
}

/** Status in words with an icon (never colour alone). Nothing until this tab's attempts are known. */
export function PaperStatus({ progress }: { progress: PaperProgress | null }) {
  if (!progress) return <span className="mq-status mq-status--pending" aria-hidden="true" />;
  const Icon = progress.state === "completed" ? CircleCheck : progress.state === "in-progress" ? CirclePlay : CircleDashed;
  return (
    <span className="mq-status" data-state={progress.state}>
      <span className="mq-status__state">
        <Icon width={16} height={16} strokeWidth={2} aria-hidden="true" />
        {paperStateLabel(progress)}
        {progress.resume ? ` · ${answeredCount(progress.resume)}/${progress.resume.questionIds.length} answered` : ""}
      </span>
      {progress.latest ? <span className="mq-status__score">Latest {scoreText(progress.latest.result)}</span> : null}
      {progress.best && progress.completed > 1 ? <span className="mq-status__score">Best {scoreText(progress.best.result)}</span> : null}
    </span>
  );
}

/** One paper: its name, identifier and detail, this tab's status, and where to go next. */
export function PaperRow({ meta, from, headingLevel = 3 }: { meta: McqPaperMeta; from?: string | null; headingLevel?: 2 | 3 | 4 }) {
  const progress = usePaperProgress(meta.id);
  const board = meta.board as BoardSlug;
  const start = routes.mcqPaper(board, meta.qualification, meta.subject, meta.paperSlug, { from });
  const Heading = `h${headingLevel}` as const;
  return (
    <li className="mq-row">
      <div className="mq-row__main">
        <Heading className="mq-row__title">
          <Link href={start} className="mq-row__link">
            {mcqPaperName(meta)}
          </Link>
        </Heading>
        <p className="mq-row__id">{meta.identifier}</p>
        <p className="mq-row__meta">
          {mcqPaperDetail(meta)} · {meta.questionCount} questions · {meta.minutes} min
        </p>
        <PaperStatus progress={progress} />
      </div>
      <div className="mq-row__acts">
        {progress?.resume ? (
          <Link
            href={routes.mcqSolve(board, meta.qualification, meta.subject, progress.resume.id, { from })}
            className="btn btn--sm btn--primary"
            aria-label={`Resume ${meta.identifier}`}
          >
            Resume
          </Link>
        ) : null}
        {progress?.latest ? (
          <Link
            href={routes.mcqResults(board, meta.qualification, meta.subject, progress.latest.attempt.id)}
            className="btn btn--sm btn--neutral"
            aria-label={`Latest results for ${meta.identifier}`}
          >
            Results
          </Link>
        ) : null}
        <Link href={start} className="mq-row__go" aria-label={`${progress?.resume ? "Start again or see details" : "Start"}: ${meta.identifier}`}>
          <span>{progress?.resume || progress?.latest ? "Details" : "Start"}</span>
          <ChevronRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
        </Link>
      </div>
    </li>
  );
}
