import type { ActivityItem } from "@/data/learner";
import { useMemo } from "react";
import { isFinished, runSummary } from "./flashcards";
import { sessionProgress } from "./practice";
import { deckRecords, noteRecords, practiceRecords, useOwnedRecords, type DeckRecord, type NoteRecord, type PracticeSession } from "./records";

/*
 * Topic learning activity (Phase 1B.4) from this tab's own records: notes being read, topical
 * question sets and flashcard rounds. Home offers the unfinished ones to pick up; My Library lists
 * them all as recent activity. Real records, never sample data.
 */

export interface LearningActivity {
  readonly item: ActivityItem;
  readonly updatedAt: number;
  /** A note read to the end, a finished set, or a finished round. */
  readonly done: boolean;
}

const day = (time: number) => new Date(time).toISOString().slice(0, 10);

export function noteActivity(record: NoteRecord): LearningActivity {
  return {
    updatedAt: record.updatedAt,
    done: record.complete,
    item: {
      id: `note:${record.id}`,
      kind: "note",
      title: record.title,
      subjectKey: record.subjectKey as ActivityItem["subjectKey"],
      detail: record.complete ? "Note complete" : `${record.read.length} of ${record.sections} sections read`,
      progress: record.sections ? record.read.length / record.sections : null,
      href: record.href,
      when: day(record.updatedAt),
    },
  };
}

export function practiceActivity(session: PracticeSession): LearningActivity {
  const progress = sessionProgress(session);
  return {
    updatedAt: session.updatedAt,
    done: session.status === "finished",
    item: {
      id: `practice:${session.id}`,
      kind: "topical",
      title: session.title,
      subjectKey: session.subjectKey as ActivityItem["subjectKey"],
      detail: `${progress.attempted} of ${progress.total} answered${progress.marked ? ` · ${progress.score} / ${progress.max} marked` : ""}${session.status === "finished" ? " · Finished" : ""}`,
      progress: progress.total ? progress.attempted / progress.total : null,
      href: session.href,
      when: day(session.updatedAt),
    },
  };
}

export function deckActivity(record: DeckRecord): LearningActivity {
  const run = record.run;
  const summary = run ? runSummary(run) : null;
  const done = !run || isFinished(run);
  return {
    updatedAt: record.updatedAt,
    done,
    item: {
      id: `cards:${record.id}`,
      kind: "flashcards",
      title: record.title,
      subjectKey: record.subjectKey as ActivityItem["subjectKey"],
      detail:
        run && summary
          ? done
            ? `Round finished · ${summary.know} know it · ${summary.learning} still learning`
            : `Card ${Math.min(run.index + 1, run.order.length)} of ${run.order.length} · ${summary.know} know it so far`
          : "Not started",
      progress: run && run.order.length ? Math.min(run.index, run.order.length) / run.order.length : null,
      href: record.href,
      when: day(record.updatedAt),
    },
  };
}

/** Newest first. */
export function learningActivity(notes: readonly NoteRecord[], sessions: readonly PracticeSession[], decks: readonly DeckRecord[]): LearningActivity[] {
  return [...notes.map(noteActivity), ...sessions.map(practiceActivity), ...decks.map(deckActivity)].sort((a, b) => b.updatedAt - a.updatedAt);
}

export function useLearningActivity(owner: string): readonly LearningActivity[] {
  const notes = useOwnedRecords(noteRecords, owner);
  const sessions = useOwnedRecords(practiceRecords, owner);
  const decks = useOwnedRecords(deckRecords, owner);
  return useMemo(() => learningActivity(notes, sessions, decks), [notes, sessions, decks]);
}
