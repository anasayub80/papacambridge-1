"use client";

import { deriveMistakes } from "@/lib/mcq/progress";
import { useOwnerAttempts } from "@/lib/mcq/attempt-store";
import { useSavedQuestions } from "@/lib/mcq/saved";
import { useMemo } from "react";
import type { StatusContext } from "./filters";
import { practiceRecords, questionStatuses, useOwnedRecords, type PracticeSession, type QuestionStatus } from "./records";
import { useSavedIds } from "./saved";

/**
 * Everything the question list and the practice workspace know about a student's topical questions
 * (Phase 1B.4): attempted and previously incorrect (from topical practice and, for multiple-choice
 * questions, from 1B.3 MCQ mistakes), saved (written questions in My Library, multiple-choice ones
 * under Saved MCQs) and flagged. All local to this tab.
 */
export function usePracticeContext(owner: string, topicId: string): StatusContext & { sessions: readonly PracticeSession[] } {
  const all = useOwnedRecords(practiceRecords, owner);
  const sessions = useMemo(() => all.filter((session) => session.topicId === topicId), [all, topicId]);
  const attempts = useOwnerAttempts(owner);
  const savedWritten = useSavedIds(owner, "topic-question");
  const savedMcq = useSavedQuestions(owner);
  return useMemo(() => {
    const statuses = new Map<string, QuestionStatus>(questionStatuses(sessions));
    for (const mistake of deriveMistakes(attempts).active) {
      if (mistake.topicId !== topicId) continue;
      const known = statuses.get(mistake.questionId);
      statuses.set(mistake.questionId, { attempted: true, incorrect: true, lastScore: known?.lastScore ?? null });
    }
    const saved = new Set<string>(savedWritten);
    for (const item of savedMcq) if (item.questionId) saved.add(item.questionId);
    const flagged = new Set<string>();
    for (const session of sessions) for (const [id, attempt] of Object.entries(session.attempts)) if (attempt.flagged) flagged.add(id);
    return { statuses, saved, flagged, sessions };
  }, [sessions, attempts, savedWritten, savedMcq, topicId]);
}
