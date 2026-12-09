"use client";

import type { BoardSlug } from "@/data/boards";
import type { AttemptSource } from "@/lib/mcq/attempt";
import { useMcqOwner, useOwnerAttempts } from "@/lib/mcq/attempt-store";
import { deriveMistakes, filterMistakes } from "@/lib/mcq/progress";
import { useSavedQuestions } from "@/lib/mcq/saved";
import { routes } from "@/lib/routes";
import { useHydrated } from "@/lib/tab-store";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { SetStart } from "./start-panel";

export const SET_LIMIT = 20;
export const MISTAKES_LIMIT = 40;

export type PracticeSetKind =
  | { readonly set: "topic"; readonly topicId: string; readonly subtopicId: string | null; readonly topicName: string }
  | { readonly set: "mistakes"; readonly paperId: string | null; readonly topicId: string | null; readonly attemptId: string | null; readonly label: string }
  | { readonly set: "saved" };

export interface PracticeSetProps {
  readonly kind: PracticeSetKind;
  readonly subjectKey: string;
  readonly board: BoardSlug;
  readonly qualification: string;
  readonly subject: string;
  readonly subjectLabel: string;
  readonly paperIds: readonly string[];
  readonly minutesPerQuestion: number;
  readonly from: string | null;
}

/** Finds the questions for a topic, mistakes or saved set, then offers the mode and Start. */
export function PracticeSet(props: PracticeSetProps) {
  const { kind, subjectKey } = props;
  const hydrated = useHydrated();
  const { owner } = useMcqOwner();
  const attempts = useOwnerAttempts(owner);
  const saved = useSavedQuestions(owner);
  const [tries, setTries] = useState(0);
  const topicId = kind.set === "topic" ? kind.topicId : null;
  const subtopicId = kind.set === "topic" ? kind.subtopicId : null;
  const papersKey = props.paperIds.join("|");
  // Keyed by request, so a retry or a new topic shows "loading" without resetting state in the effect.
  const requestKey = `${topicId}|${subtopicId}|${papersKey}|${tries}`;
  const [result, setResult] = useState<{ key: string; ids: string[] | null; failed: boolean } | null>(null);

  useEffect(() => {
    if (!topicId) return;
    let live = true;
    import("@/data/mcq/loaders")
      .then((module) => module.topicQuestionIds(papersKey.split("|"), topicId, subtopicId, SET_LIMIT))
      .then((ids) => live && setResult({ key: requestKey, ids, failed: false }))
      .catch(() => live && setResult({ key: requestKey, ids: null, failed: true }));
    return () => {
      live = false;
    };
  }, [topicId, subtopicId, papersKey, requestKey]);
  const current = result?.key === requestKey ? result : null;
  const topicIds = current?.ids ?? null;
  const failed = current?.failed ?? false;

  const retry = useCallback(() => setTries((n) => n + 1), []);

  const ids = useMemo(() => {
    if (!hydrated) return null;
    if (kind.set === "topic") return topicIds;
    if (kind.set === "saved") return saved.filter((item) => item.subjectKey === subjectKey).map((item) => item.questionId!).slice(0, MISTAKES_LIMIT);
    const active = filterMistakes(deriveMistakes(attempts).active, { subjectKey, paperId: kind.paperId, topicId: kind.topicId, attemptId: kind.attemptId });
    return active.map((m) => m.questionId).slice(0, MISTAKES_LIMIT);
  }, [hydrated, kind, topicIds, saved, subjectKey, attempts]);

  const source: AttemptSource =
    kind.set === "topic" ? { kind: "topic", topicId: kind.topicId, subtopicId: kind.subtopicId } : kind.set === "mistakes" ? { kind: "mistakes" } : { kind: "saved" };
  const title =
    kind.set === "topic"
      ? `Topic practice: ${kind.topicName}`
      : kind.set === "mistakes"
        ? `Mistakes: ${kind.label}`
        : `Saved questions: ${props.subjectLabel}`;
  const browse = routes.mcqSubject(props.board, props.qualification, props.subject);
  const empty =
    kind.set === "topic" ? (
      <Empty title="No prepared questions on this topic yet" body="Choose another topic, or solve a whole paper." href={`${browse}#by-topic`} action="Choose a topic" />
    ) : kind.set === "mistakes" ? (
      <Empty
        title="No mistakes to practise"
        body="Questions you get wrong in a submitted attempt appear here until you answer them correctly twice in a row."
        href={browse}
        action="Solve a paper"
      />
    ) : (
      <Empty title="No saved questions in this subject" body="Use Save on a question while you solve, and it appears here and in My Library." href={browse} action="Solve a paper" />
    );

  return (
    <SetStart
      subjectKey={subjectKey}
      board={props.board}
      qualification={props.qualification}
      subject={props.subject}
      subjectLabel={props.subjectLabel}
      title={title}
      source={source}
      questionIds={ids}
      error={failed}
      onRetry={retry}
      minutesPerQuestion={props.minutesPerQuestion}
      empty={empty}
      from={props.from}
    />
  );
}

function Empty({ title, body, href, action }: { title: string; body: string; href: string; action: string }) {
  return (
    <div className="state mq-state">
      <p className="state__title">{title}</p>
      <p>{body}</p>
      <div className="ph__ctas">
        <Link href={href} className="btn btn--md btn--outline">
          {action}
        </Link>
      </div>
    </div>
  );
}
