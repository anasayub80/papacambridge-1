import type { StudyContext } from "./context";
import { ACTIONS, type AssistActionId } from "./reply";

/*
 * Which suggested actions a context offers (Phase 1B.7). Small and fixture-free, so the assistant's
 * empty state renders before any sample content loads. Every action must be allowed by the study
 * mode (`capabilitiesFor`): practice offers hints and guided steps, never the answer; review offers
 * mistakes and the method; an active exam offers nothing.
 */

const BY_KIND: Partial<Record<StudyContext["kind"], Partial<Record<StudyContext["mode"], readonly AssistActionId[]>>>> = {
  paper: { reading: ["paper-approach", "paper-marks", "paper-plan", "paper-topics"] },
  "paper-document": { reading: ["paper-approach", "paper-marks", "paper-plan", "paper-topics"] },
  note: { reading: ["explain-topic", "summarize", "formula", "mistakes", "test-me"] },
  topic: { reading: ["explain-topic", "summarize", "formula", "mistakes", "test-me"] },
  "note-section": { reading: ["explain-section", "simplify", "example", "formula", "mistakes", "test-me"] },
  "topic-question": {
    practice: ["explain-question", "hint", "guided", "topic-of", "related"],
    review: ["method", "marking-points", "explain-mistake", "related"],
  },
  mcq: {
    practice: ["explain-question", "hint", "topic-of", "related"],
    review: ["explain-mistake", "method", "topic-of", "related"],
  },
  "written-answer": { review: ["marking-points", "explain-mistake", "related"] },
  video: { watching: ["summarize-lesson", "explain-chapter", "video-formula", "related-note", "review-question", "practise"] },
  "video-chapter": { watching: ["explain-chapter", "video-formula", "related-note", "review-question", "practise"] },
  "course-lesson": { watching: ["summarize-lesson", "explain-chapter", "video-formula", "related-note", "review-question", "practise"] },
};

export function suggestedActions(context: StudyContext, options: { readonly guided?: boolean; readonly question?: boolean } = {}): readonly AssistActionId[] {
  const list = BY_KIND[context.kind]?.[context.mode] ?? [];
  return list.filter((id) => {
    if (!context.capabilities.includes(ACTIONS[id].capability)) return false;
    if (id === "guided") return Boolean(options.guided);
    if (id === "review-question") return Boolean(options.question);
    return true;
  });
}

/** Typed text that matches a suggested action's label exactly runs that action; anything else is unsupported. */
export function actionForText(text: string, offered: readonly AssistActionId[]): AssistActionId | null {
  const clean = text.trim().toLowerCase().replace(/[?.!\s]+$/, "");
  return offered.find((id) => ACTIONS[id].label.toLowerCase().replace(/[?.!\s]+$/, "") === clean) ?? null;
}
