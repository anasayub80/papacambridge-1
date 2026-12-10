"use client";

import type { AssessmentQuestionRef } from "@/data/assessment/model";
import { fromMcq, type McqPaperInfo } from "@/data/learning/from-mcq";
import type { ContentBlock, QuestionStimulus, TopicQuestion } from "@/data/learning/model";
import { useEffect, useMemo, useState } from "react";

/*
 * The content of an attempt's questions (Phase 1B.8). Written questions arrive with the page (the
 * subject's sample set is small); multiple-choice questions load on demand from the 1B.3 bank, one
 * chunk per paper, and are shown in the topic-question shape. Keys and mark schemes never load
 * here: the review loads them after submission.
 *
 * Each question is checked against the version the attempt started with. A question that no longer
 * exists, or has a different version, is reported as changed rather than shown as something else.
 */

export interface ExamSubjectContent {
  readonly written: readonly TopicQuestion[];
  readonly stimuli: readonly QuestionStimulus[];
  readonly papers: readonly McqPaperInfo[];
  readonly syllabusVersion: string;
}

export type ExamContent =
  | { readonly status: "loading" }
  | { readonly status: "error" }
  | {
      readonly status: "ready";
      readonly questions: ReadonlyMap<string, TopicQuestion>;
      readonly stimuli: ReadonlyMap<string, QuestionStimulus>;
      /** Questions that are gone or changed since the attempt began. */
      readonly changed: ReadonlySet<string>;
    };

const paperOf = (id: string) => (id.includes("#") ? id.slice(0, id.indexOf("#")) : null);

export function useExamContent(refs: readonly AssessmentQuestionRef[], content: ExamSubjectContent): { content: ExamContent; retry: () => void } {
  const [loaded, setLoaded] = useState<{ key: string; result: ExamContent } | null>(null);
  const [round, setRound] = useState(0);
  const mcqIds = useMemo(() => refs.filter((ref) => ref.marking === "auto").map((ref) => ref.id), [refs]);
  const key = `${round}|${mcqIds.join(",")}`;

  const written = useMemo(() => {
    const questions = new Map(content.written.map((q) => [q.id, q] as const));
    const stimuli = new Map(content.stimuli.map((s) => [s.id, s] as const));
    return { questions, stimuli };
  }, [content.written, content.stimuli]);

  useEffect(() => {
    let live = true;
    const paperIds = [...new Set(mcqIds.map(paperOf).filter((id): id is string => Boolean(id)))];
    const load = paperIds.length
      ? import("@/data/mcq/loaders").then((loaders) => Promise.all(paperIds.map((id) => loaders.loadPaperContent(id))))
      : Promise.resolve([]);
    load
      .then((papers) => {
        if (!live) return;
        const questions = new Map(written.questions);
        const stimuli = new Map(written.stimuli);
        const infos = new Map(content.papers.map((info) => [info.id, info] as const));
        const versions = new Map<string, string>();
        for (const paper of papers) {
          const info = infos.get(paper.paperId);
          if (!info) continue;
          for (const question of paper.questions) {
            if (!mcqIds.includes(question.id)) continue;
            questions.set(question.id, fromMcq(question, info, content.syllabusVersion));
            versions.set(question.id, paper.contentVersion);
          }
          for (const stimulus of paper.stimuli) stimuli.set(stimulus.id, { id: stimulus.id, intro: stimulus.intro, blocks: stimulus.blocks as readonly ContentBlock[] });
        }
        const changed = new Set<string>();
        for (const ref of refs) {
          const question = questions.get(ref.id);
          const version = ref.marking === "auto" ? versions.get(ref.id) : question?.version;
          const parts = question?.parts.map((part) => part.id).join(",");
          if (!question || version !== ref.version || parts !== ref.parts.map((part) => part.id).join(",")) changed.add(ref.id);
        }
        setLoaded({ key, result: { status: "ready", questions, stimuli, changed } });
      })
      .catch(() => {
        if (live) setLoaded({ key, result: { status: "error" } });
      });
    return () => {
      live = false;
    };
  }, [key, mcqIds, refs, written, content.papers, content.syllabusVersion]);

  return {
    content: loaded && loaded.key === key ? loaded.result : { status: "loading" },
    retry: () => setRound((n) => n + 1),
  };
}
