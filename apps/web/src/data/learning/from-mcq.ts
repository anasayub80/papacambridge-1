import type { McqPaperMeta, McqQuestion } from "../mcq/model";
import { LEARNING_CONTENT_VERSION, SYNTHETIC, type ContentBlock, type TopicQuestion } from "./model";
import { paperName } from "./question-kit";

/*
 * A multiple-choice bank question in the topic-question shape (Phase 1B.4, moved here in 1B.8 so
 * the assessment workspace can convert questions it loads in the browser). Plain functions over
 * plain data: no fixtures, so client code may import it.
 */

/** What the conversion needs from a paper's metadata. */
export type McqPaperInfo = Pick<McqPaperMeta, "id" | "subjectKey" | "paper" | "year" | "sessionId" | "sessionLabel" | "identifier" | "calculator">;

export function paperInfo(meta: McqPaperMeta): McqPaperInfo {
  return {
    id: meta.id,
    subjectKey: meta.subjectKey,
    paper: meta.paper,
    year: meta.year,
    sessionId: meta.sessionId,
    sessionLabel: meta.sessionLabel,
    identifier: meta.identifier,
    calculator: meta.calculator,
  };
}

export function fromMcq(question: McqQuestion, meta: McqPaperInfo, syllabusVersion: string): TopicQuestion {
  return {
    id: question.id,
    version: LEARNING_CONTENT_VERSION,
    subjectKey: meta.subjectKey,
    syllabusVersion,
    topicId: question.topic.topicId,
    topic: question.topic,
    kind: "mcq",
    paper: { paper: meta.paper, name: paperName(meta.paper) },
    year: meta.year,
    session: { id: meta.sessionId, label: meta.sessionLabel },
    source: { kind: "mcq-bank", paperId: meta.id, identifier: meta.identifier, number: question.number },
    difficulty: null,
    calculator: meta.calculator,
    intro: [],
    parts: [
      {
        id: "q",
        label: "",
        stem: question.stem as readonly ContentBlock[],
        marks: question.marks,
        response: "choice",
        options: question.options,
        optionLayout: question.optionLayout,
        ...(question.optionHead ? { optionHead: question.optionHead } : {}),
      },
    ],
    marking: "auto",
    editorial: SYNTHETIC,
  };
}
