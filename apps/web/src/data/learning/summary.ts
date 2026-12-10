import type { ContentBlock, FlashcardDeck, QuestionKind, QuestionStimulus, ResponseKind, TopicQuestion } from "./model";
import { questionMarks } from "./model";
import { blocksText, hasFigure } from "./text";

/*
 * Client-safe summaries of topic learning content (Phase 1B.4): what the topic workspace lists and
 * filters without the question parts, mark schemes or full decks. Built on the server from the
 * registry; plain data.
 */

/** Filterable features beyond the question kind. */
export type QuestionFeature = "multi-part" | "diagram" | "stimulus" | "graph-table" | "drawing";

export const FEATURE_LABELS: Readonly<Record<QuestionFeature, string>> = {
  "multi-part": "Multi-part",
  diagram: "Has a diagram",
  stimulus: "Shared data",
  "graph-table": "Graph or table",
  drawing: "Drawn answer",
};

export interface QuestionSummary {
  readonly id: string;
  readonly kind: QuestionKind;
  readonly features: readonly QuestionFeature[];
  readonly subtopicId: string;
  readonly paper: { readonly paper: string; readonly name: string };
  readonly year: number;
  readonly session: { readonly id: string; readonly label: string };
  readonly marks: number;
  readonly parts: number;
  readonly difficulty: 1 | 2 | 3 | null;
  readonly marking: "auto" | "self";
  readonly calculator: boolean;
  /** The first words of the question. */
  readonly preview: string;
  /** "Sample paper 2025 May/June Paper 42, question 3" or the MCQ paper identifier. */
  readonly source: string;
}

const graphOrTable = (blocks: readonly ContentBlock[]) =>
  blocks.some((block) => block.t === "table" || (block.t === "figure" && block.fig.kind === "graph"));

export function summariseQuestion(question: TopicQuestion, stimuli: readonly QuestionStimulus[]): QuestionSummary {
  const stimulus = question.stimulusId ? stimuli.find((s) => s.id === question.stimulusId) ?? null : null;
  const all: ContentBlock[] = [...(stimulus?.blocks ?? []), ...question.intro, ...question.parts.flatMap((part) => part.stem)];
  const responses = new Set<ResponseKind>(question.parts.map((part) => part.response));
  const features: QuestionFeature[] = [];
  if (question.parts.length > 1) features.push("multi-part");
  if (hasFigure(all) || question.parts.some((part) => part.options?.some((option) => option.figure))) features.push("diagram");
  if (stimulus) features.push("stimulus");
  if (graphOrTable(all)) features.push("graph-table");
  if (responses.has("drawing")) features.push("drawing");
  const text = blocksText([...question.intro, ...(question.parts[0]?.stem ?? [])]) || blocksText(stimulus?.blocks ?? []);
  const source =
    question.source.kind === "mcq-bank"
      ? `${question.source.identifier}, question ${question.source.number}`
      : `Filed under sample paper ${question.source.samplePaper}, question ${question.source.number}`;
  return {
    id: question.id,
    kind: question.kind,
    features,
    subtopicId: question.topic.subtopicId,
    paper: question.paper,
    year: question.year,
    session: question.session,
    marks: questionMarks(question),
    parts: question.parts.length,
    difficulty: question.difficulty?.level ?? null,
    marking: question.marking,
    calculator: question.calculator,
    preview: text.length > 150 ? `${text.slice(0, 147).trimEnd()}…` : text,
    source,
  };
}

export interface DeckSummary {
  readonly id: string;
  readonly version: string;
  readonly title: string;
  readonly cards: number;
  readonly cardIds: readonly string[];
  readonly bySubtopic: Readonly<Record<string, number>>;
}

export function summariseDeck(deck: FlashcardDeck): DeckSummary {
  const bySubtopic: Record<string, number> = {};
  deck.cards.forEach((card) => (bySubtopic[card.subtopicId] = (bySubtopic[card.subtopicId] ?? 0) + 1));
  return { id: deck.id, version: deck.version, title: deck.title, cards: deck.cards.length, cardIds: deck.cards.map((card) => card.id), bySubtopic };
}

/** What the topic workspace gets for one topic (the server builds it; nothing here is secret). */
export interface TopicLearningData {
  readonly note: import("./model").RevisionNote | null;
  readonly deck: DeckSummary | null;
  readonly questions: readonly QuestionSummary[];
  /** The topic's revision video (Phase 1B.6): metadata only; the player loads on Play. */
  readonly video?: import("../video/model").VideoResource | null;
}
