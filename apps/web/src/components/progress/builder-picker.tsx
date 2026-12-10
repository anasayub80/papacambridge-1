"use client";

import { useLearner } from "@/components/learner/learner-context";
import { filterAnswers, subjectProgress } from "@/lib/progress/aggregate";
import { deriveAllMistakes, isActive } from "@/lib/progress/mistakes";
import { useProgress } from "@/lib/progress/use-progress";
import { useId, useMemo, useState } from "react";
import { LoadError, SampleBanner } from "./parts";

/*
 * "By your progress" in the custom test builder (Phase 1B.9D). It only chooses topics: the
 * builder's own deterministic assembly then picks questions from the chosen subtopics, exactly as
 * for topics chosen by hand, so nothing unrelated is ever added. Every option names how many topics
 * it would choose, and the student reviews the list before using it.
 */

export type PickReason = "needs-practice" | "developing" | "mistakes" | "insufficient" | "studied";

export const PICK_LABELS: Readonly<Record<PickReason, string>> = {
  "needs-practice": "Needs practice",
  developing: "Developing",
  mistakes: "Mistakes to work on",
  insufficient: "Not enough practice yet",
  studied: "Studied before",
};

const PICK_HINTS: Readonly<Record<PickReason, string>> = {
  "needs-practice": "Below 50% of the marks on your latest answers",
  developing: "50% to 74% of the marks",
  mistakes: "Only the subtopics where those questions are",
  insufficient: "Practised, but fewer than 3 questions marked",
  studied: "Notes, flashcards, videos or questions you have opened",
};

const ORDER: readonly PickReason[] = ["needs-practice", "mistakes", "developing", "insufficient", "studied"];

export interface PickerTopic {
  readonly id: string;
  readonly name: string;
  readonly subtopics: readonly { readonly id: string; readonly name: string }[];
}

export interface PickedTopic {
  readonly id: string;
  readonly name: string;
  readonly reasons: readonly PickReason[];
  /** Subtopics (with questions) this topic contributes. */
  readonly subtopics: readonly string[];
}

/** The topics each reason would choose, limited to topics and subtopics that have questions. */
export function pickTopics(
  input: {
    readonly topics: readonly PickerTopic[];
    readonly hasQuestions: (subtopicId: string) => boolean;
    readonly categories: ReadonlyMap<string, string>;
    readonly practised: ReadonlySet<string>;
    readonly studied: ReadonlySet<string>;
    /** Topic id → subtopic ids of its active mistakes (null: the subtopic is unknown). */
    readonly mistakes: ReadonlyMap<string, readonly (string | null)[]>;
  },
  reasons: readonly PickReason[],
): PickedTopic[] {
  const out: PickedTopic[] = [];
  for (const topic of input.topics) {
    const withQuestions = topic.subtopics.map((sub) => sub.id).filter(input.hasQuestions);
    if (!withQuestions.length) continue;
    const why: PickReason[] = [];
    const category = input.categories.get(topic.id);
    if (reasons.includes("needs-practice") && category === "needs-practice") why.push("needs-practice");
    if (reasons.includes("developing") && category === "developing") why.push("developing");
    if (reasons.includes("insufficient") && category === "insufficient" && input.practised.has(topic.id)) why.push("insufficient");
    if (reasons.includes("studied") && input.studied.has(topic.id)) why.push("studied");
    const mistakeSubs = input.mistakes.get(topic.id);
    if (reasons.includes("mistakes") && mistakeSubs?.length) why.push("mistakes");
    if (!why.length) continue;
    // Only mistakes chose it: use just the subtopics of those questions (when they are known).
    const onlyMistakes = why.length === 1 && why[0] === "mistakes";
    const known = (mistakeSubs ?? []).filter((sub): sub is string => sub !== null && withQuestions.includes(sub));
    const subtopics = onlyMistakes && known.length && !(mistakeSubs ?? []).includes(null) ? withQuestions.filter((sub) => known.includes(sub)) : withQuestions;
    out.push({ id: topic.id, name: topic.name, reasons: why, subtopics });
  }
  return out;
}

/** A spread across the syllabus: the first subtopic with questions in every topic, one question each. */
export function diagnosticPick(topics: readonly PickerTopic[], hasQuestions: (subtopicId: string) => boolean): string[] {
  return topics.flatMap((topic) => {
    const first = topic.subtopics.find((sub) => hasQuestions(sub.id));
    return first ? [first.id] : [];
  });
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function ProgressPicker({
  subjectKey,
  topics,
  hasQuestions,
  preset,
  topicFilter,
  onUse,
}: {
  subjectKey: string;
  topics: readonly PickerTopic[];
  hasQuestions: (subtopicId: string) => boolean;
  preset: PickReason | null;
  /** Narrow a preset to one topic (from a Mistakes Center link). */
  topicFilter: string | null;
  onUse: (subtopics: readonly string[], questionCount: number | null, label: string) => void;
}) {
  const id = useId();
  const { profile } = useLearner();
  const subjects = useMemo(() => [...new Set([subjectKey, ...(profile?.subjects ?? [])])], [subjectKey, profile]);
  const data = useProgress(subjects);
  const [reasons, setReasons] = useState<readonly PickReason[]>(preset ? [preset] : ["needs-practice", "mistakes"]);
  const [excluded, setExcluded] = useState<ReadonlySet<string>>(new Set());
  const [used, setUsed] = useState<string | null>(null);

  const facts = useMemo(() => {
    if (data.status !== "ready") return null;
    const answers = filterAnswers(data.evidence.answers, { subjects: [subjectKey] });
    const progress = subjectProgress(answers, data.catalog, subjectKey);
    const categories = new Map(progress.topics.map((topic) => [topic.id, topic.category] as const));
    const practised = new Set(progress.topics.filter((topic) => topic.answers > 0).map((topic) => topic.id));
    const studied = new Set<string>([...practised, ...data.evidence.activity.filter((a) => a.subjectKey === subjectKey && a.topicId).map((a) => a.topicId!)]);
    const mistakes = new Map<string, (string | null)[]>();
    for (const mistake of deriveAllMistakes(answers).mistakes.filter(isActive)) {
      if (topicFilter && mistake.topicId !== topicFilter) continue;
      mistakes.set(mistake.topicId, [...(mistakes.get(mistake.topicId) ?? []), mistake.subtopicId]);
    }
    return { categories, practised, studied, mistakes, any: answers.length > 0 || studied.size > 0 };
  }, [data, subjectKey, topicFilter]);

  if (data.status === "error") return <LoadError what="Your progress" retry={data.retry} />;
  if (data.status === "loading" || !facts) {
    return (
      <p className="tb-hint" role="status">
        Loading your progress…
      </p>
    );
  }

  const input = { topics, hasQuestions, ...facts };
  const picked = pickTopics(input, reasons);
  const chosen = picked.filter((topic) => !excluded.has(topic.id));
  const subtopics = chosen.flatMap((topic) => topic.subtopics);
  const toggle = (reason: PickReason, on: boolean) => {
    setUsed(null);
    setReasons((current) => ORDER.filter((r) => (r === reason ? on : current.includes(r))));
  };
  const diagnostic = diagnosticPick(topics, hasQuestions);

  return (
    <div className="tb-progress">
      <SampleBanner scenario={data.sample} />
      {facts.any ? (
        <>
          <div className="tb-options" role="group" aria-labelledby={`${id}-why`}>
            <p className="sr-only" id={`${id}-why`}>
              Choose topics that are
            </p>
            {ORDER.map((reason) => {
              const count = pickTopics(input, [reason]).length;
              return (
                <label key={reason} className="tb-check tb-opt" title={PICK_HINTS[reason]}>
                  <input type="checkbox" checked={reasons.includes(reason)} disabled={!count && !reasons.includes(reason)} onChange={(event) => toggle(reason, event.target.checked)} />
                  <span className="tb-check__name">{PICK_LABELS[reason]}</span>
                  <span className="tb-n">{plural(count, "topic")}</span>
                </label>
              );
            })}
          </div>
          <p className="tb-hint">
            Categories come from your marked answers in My Progress. Topics without questions in this subject&rsquo;s bank are left out.
            {topicFilter ? " Mistakes are limited to the topic you came from." : ""}
          </p>
          {picked.length ? (
            <div className="tb-picked">
              <p className="tb-group__title" id={`${id}-list`}>
                Review the topics ({chosen.length} of {picked.length} chosen)
              </p>
              <ul className="tb-picked__list" aria-labelledby={`${id}-list`}>
                {picked.map((topic) => (
                  <li key={topic.id}>
                    <label className="tb-check">
                      <input
                        type="checkbox"
                        checked={!excluded.has(topic.id)}
                        onChange={(event) => {
                          setUsed(null);
                          setExcluded((current) => {
                            const next = new Set(current);
                            if (event.target.checked) next.delete(topic.id);
                            else next.add(topic.id);
                            return next;
                          });
                        }}
                      />
                      <span className="tb-check__name">{topic.name}</span>
                    </label>
                    <span className="tb-n">
                      {topic.reasons.map((reason) => PICK_LABELS[reason]).join(" · ")}
                      {topic.reasons.length === 1 && topic.reasons[0] === "mistakes" ? ` · ${plural(topic.subtopics.length, "subtopic")}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="tb-picked__acts">
                <button
                  type="button"
                  className="btn btn--primary btn--sm"
                  disabled={!chosen.length}
                  onClick={() => {
                    const label = `${plural(chosen.length, "topic")} chosen by your progress`;
                    onUse(subtopics, null, label);
                    setUsed(label);
                  }}
                >
                  Use {plural(chosen.length, "topic")}
                </button>
                <span className="tb-hint" role="status">
                  {used ? `${used}. Steps 2 to 4 work as usual.` : "Replaces the topics chosen above."}
                </span>
              </div>
            </div>
          ) : (
            <p className="tb-none">No topics match these choices. Tick another option, or choose topics above.</p>
          )}
        </>
      ) : (
        <div className="tb-picked">
          <p className="tb-hint">
            <b>Not enough practice yet</b> to choose topics by progress in this subject. Choose topics above, or start with a short diagnostic
            test: one question from each topic.
          </p>
          <div className="tb-picked__acts">
            <button
              type="button"
              className="btn btn--neutral btn--sm"
              disabled={!diagnostic.length}
              onClick={() => {
                const label = `Diagnostic: one question from each of ${plural(diagnostic.length, "topic")}`;
                onUse(diagnostic, Math.min(diagnostic.length, 40), label);
                setUsed(label);
              }}
            >
              Set up a diagnostic test
            </button>
            <span className="tb-hint" role="status">
              {used ?? ""}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
