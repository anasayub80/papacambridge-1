import type { Subject } from "@/data/curriculum";
import type { ContentBlock, QuestionStimulus, TopicQuestion } from "@/data/learning/model";
import { writtenQuestionsFor } from "@/data/learning/registry";
import { blocksText } from "@/data/learning/text";
import { mcqPapersForSubject } from "@/data/mcq/catalog";
import { loadPaperContent } from "@/data/mcq/loaders";
import type { Block, McqQuestion } from "@/data/mcq/model";
import type { SyllabusVersion } from "@/data/syllabus";
import { MCQ_CALCULATOR, MCQ_DIAGRAM, type BankEntry, type CompactBank } from "@/lib/assessment/builder";

/*
 * The custom test builder's question bank for one subject (Phase 1B.8D, server: build or request).
 * Only questions that exist: the subject's written sample questions and its prepared multiple-choice
 * questions. Papers share question templates, so multiple choice keeps one question per wording
 * (newest paper first), and questions that share material with another are left out of it, as
 * topical practice does. Counts on the page come from this bank, never from a guess.
 */

const VISUAL = new Set(["figure", "table", "image"]);

function hasVisual(blocks: readonly (ContentBlock | Block)[]): boolean {
  return blocks.some((block) => VISUAL.has(block.t) || (block.t === "callout" && hasVisual(block.c)));
}

function writtenEntry(question: TopicQuestion, stimuli: ReadonlyMap<string, QuestionStimulus>): BankEntry {
  const stimulus = question.stimulusId ? stimuli.get(question.stimulusId) : undefined;
  const diagram =
    hasVisual(question.intro) || question.parts.some((part) => part.response === "drawing" || hasVisual(part.stem)) || Boolean(stimulus && hasVisual(stimulus.blocks));
  return {
    id: question.id,
    version: question.version,
    kind: question.kind,
    marking: question.marking === "auto" ? "auto" : "self",
    marks: question.parts.reduce((sum, part) => sum + part.marks, 0),
    topicId: question.topic.topicId,
    subtopicId: question.topic.subtopicId,
    difficulty: question.difficulty?.level ?? null,
    diagram,
    calculator: question.calculator,
    ...(question.stimulusId ? { stimulusId: question.stimulusId } : {}),
    parts: question.parts.map((part) => ({ id: part.id, response: part.response, marks: part.marks })),
  };
}

function mcqDiagram(question: McqQuestion): boolean {
  return hasVisual(question.stem) || question.options.some((option) => Boolean(option.figure)) || question.optionLayout === "table";
}

export async function builderBank(subject: Subject, subjectKey: string, syllabus: SyllabusVersion): Promise<CompactBank> {
  const subtopics = syllabus.topics.flatMap((topic) => topic.subtopics.map((sub) => ({ id: sub.id, topicId: topic.id })));
  const subIndex = new Map(subtopics.map((sub, index) => [sub.id, index] as const));

  const written = writtenQuestionsFor(subjectKey);
  const stimuli = new Map(written.stimuli.map((stimulus) => [stimulus.id, stimulus] as const));
  const writtenEntries = written.questions.filter((q) => subIndex.has(q.topic.subtopicId)).map((q) => writtenEntry(q, stimuli));

  const papers = [...mcqPapersForSubject(subject)].sort((a, b) => b.year - a.year || b.paperSlug.localeCompare(a.paperSlug));
  const paperSlugs: string[] = [];
  const mcq: [number, number, number, number][] = [];
  const seen = new Set<string>();
  let version = "";
  for (const meta of papers) {
    const content = await loadPaperContent(meta.id);
    version ||= content.contentVersion;
    let paperIndex = -1;
    for (const question of content.questions) {
      const sub = subIndex.get(question.topic.subtopicId);
      if (question.stimulusId || sub === undefined) continue;
      const wording = blocksText(question.stem as readonly ContentBlock[]);
      if (seen.has(wording)) continue;
      seen.add(wording);
      if (paperIndex < 0) {
        paperIndex = paperSlugs.length;
        paperSlugs.push(meta.paperSlug);
      }
      mcq.push([paperIndex, question.number, sub, (mcqDiagram(question) ? MCQ_DIAGRAM : 0) | (meta.calculator ? MCQ_CALCULATOR : 0)]);
    }
  }
  return { subjectKey, version: version || "sample-1", subtopics, papers: paperSlugs, mcq, written: writtenEntries };
}
