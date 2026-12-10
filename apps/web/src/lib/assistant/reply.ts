import type { ContentBlock, Inline } from "@/data/learning/model";
import type { AssistCapability, StudyContextKind } from "./context";

/*
 * What the study assistant says (Phase 1B.7): structured, typed replies rendered by the existing
 * safe content renderer (paragraphs, lists, maths with a spoken form, tables, worked steps). Plain
 * data, never HTML, so nothing in a reply can run. Every reply in the prototype is written in advance
 * or assembled by fixed rules from reviewed sample content (a note section, a mark scheme, a written
 * MCQ explanation), and says which; a future AI reply would have to pass the same shape check.
 */

export type AssistActionId =
  // Past papers (reader)
  | "paper-approach"
  | "paper-marks"
  | "paper-plan"
  | "paper-topics"
  | "paper-question"
  | "paper-watch"
  // Revision notes
  | "explain-topic"
  | "explain-section"
  | "simplify"
  | "example"
  | "summarize"
  | "formula"
  | "mistakes"
  | "test-me"
  // Questions
  | "explain-question"
  | "hint"
  | "method"
  | "marking-points"
  | "topic-of"
  | "related"
  | "guided"
  | "explain-mistake"
  // Videos and lessons
  | "explain-chapter"
  | "summarize-lesson"
  | "video-formula"
  | "related-note"
  | "practise"
  | "review-question"
  // A quick-check or guided-step answer the student picked
  | "check-answer";

export interface ActionDef {
  readonly id: AssistActionId;
  /** What the button says and what appears as the student's message. */
  readonly label: string;
  /** The help it gives; the mode must allow it (`capabilitiesFor`). */
  readonly capability: AssistCapability;
}

export const ACTIONS: Readonly<Record<AssistActionId, ActionDef>> = {
  "paper-approach": { id: "paper-approach", label: "How should I approach this paper?", capability: "guide" },
  "paper-marks": { id: "paper-marks", label: "What does the mark scheme look for?", capability: "explain" },
  "paper-plan": { id: "paper-plan", label: "Make a revision plan from this paper", capability: "guide" },
  "paper-topics": { id: "paper-topics", label: "What topics does this paper cover?", capability: "related" },
  "paper-question": { id: "paper-question", label: "Explain a question on this paper", capability: "explain" },
  "paper-watch": { id: "paper-watch", label: "Watch the solution", capability: "related" },
  "explain-topic": { id: "explain-topic", label: "Explain this topic", capability: "explain" },
  "explain-section": { id: "explain-section", label: "Explain this section", capability: "explain" },
  simplify: { id: "simplify", label: "Simplify this", capability: "explain" },
  example: { id: "example", label: "Give an example", capability: "explain" },
  summarize: { id: "summarize", label: "Summarize this note", capability: "summarize" },
  formula: { id: "formula", label: "Explain this formula", capability: "explain" },
  mistakes: { id: "mistakes", label: "Common mistakes", capability: "explain" },
  "test-me": { id: "test-me", label: "Test my understanding", capability: "guide" },
  "explain-question": { id: "explain-question", label: "Explain this question", capability: "explain" },
  hint: { id: "hint", label: "Give me a hint", capability: "hint" },
  method: { id: "method", label: "Explain the method", capability: "explain" },
  "marking-points": { id: "marking-points", label: "Explain the marking points", capability: "mistake" },
  "topic-of": { id: "topic-of", label: "What topic does this question cover?", capability: "related" },
  related: { id: "related", label: "Find related revision resources", capability: "related" },
  guided: { id: "guided", label: "Work through it with me", capability: "guide" },
  "explain-mistake": { id: "explain-mistake", label: "Explain my mistake", capability: "mistake" },
  "explain-chapter": { id: "explain-chapter", label: "Explain this video chapter", capability: "explain" },
  "summarize-lesson": { id: "summarize-lesson", label: "Summarize this lesson", capability: "summarize" },
  "video-formula": { id: "video-formula", label: "Explain the formula shown", capability: "explain" },
  "related-note": { id: "related-note", label: "Find the related revision note", capability: "related" },
  practise: { id: "practise", label: "Practise this topic", capability: "related" },
  "review-question": { id: "review-question", label: "Review the related question", capability: "related" },
  "check-answer": { id: "check-answer", label: "Check my answer", capability: "guide" },
};

/** A place the reply's content comes from. Only real, existing sources: never invented. */
export interface SourceRef {
  readonly kind: "note" | "note-section" | "mark-scheme" | "mcq-explanation" | "question" | "video-chapter" | "paper" | "course-lesson" | "study-advice";
  readonly label: string;
  readonly href?: string;
}

/** Somewhere to go next. */
export interface ResourceLink {
  readonly kind: "note" | "flashcards" | "questions" | "mcq" | "video" | "paper" | "course" | "pro";
  readonly label: string;
  readonly href: string;
}

/** A choice in a quick check or a guided step: what the student picks, and the prewritten answer. */
export interface CheckChoice {
  readonly label: string;
  readonly correct: boolean;
}

export interface CheckPrompt {
  /** Identifies the check, so a pick gets its own reply ("note:…#speed/1"). */
  readonly id: string;
  readonly question: readonly Inline[];
  readonly choices: readonly CheckChoice[];
}

/** Buttons a reply can carry that act on the surface (the surface provides them, or they hide). */
export type ReplyControl = "review-answer" | "reveal-answer" | "open-solution" | "open-scheme" | "try-again";

export interface AssistReply {
  /** Which written sample this is ("note:physics.motion#acceleration/simplify"). */
  readonly sampleId: string;
  readonly blocks: readonly ContentBlock[];
  readonly sources: readonly SourceRef[];
  readonly links: readonly ResourceLink[];
  /** Suggested follow-up actions about the same thing. */
  readonly followUps: readonly AssistActionId[];
  /** Progressive hints: this reply's level (1 conceptual … 4 full explanation). */
  /** Where this hint sits: topical questions have four levels, multiple-choice two. */
  readonly hint?: { readonly level: 1 | 2 | 3 | 4; readonly of: 2 | 4 };
  /** A guided step or quick check waiting for the student's pick. */
  readonly check?: CheckPrompt;
  readonly controls?: readonly ReplyControl[];
  /** One "keep going" button with its own request ("Next hint", "Another question"). */
  readonly more?: { readonly label: string; readonly request: AssistRequest };
  /** Says what the reply rests on, shown under it ("From the note section …"). */
  readonly basis: string;
}

export type AssistResult =
  | { readonly kind: "reply"; readonly reply: AssistReply }
  /** The prototype can't answer this (free text, or an action with nothing written for it). */
  | { readonly kind: "unsupported"; readonly text: string; readonly suggestions: readonly AssistActionId[] }
  /** What is open isn't mapped to content the assistant can use. */
  | { readonly kind: "no-context"; readonly text: string; readonly links: readonly ResourceLink[] };

/** What the assistant is asked: a suggested action (with its parameters) or typed text. */
export interface AssistRequest {
  readonly action: AssistActionId | null;
  readonly text: string;
  readonly params?: {
    /** Progressive hints: the level asked for. */
    readonly level?: 1 | 2 | 3 | 4;
    /** A note section or video chapter in focus. */
    readonly section?: string;
    readonly chapter?: string;
    /** A question number on a paper. */
    readonly question?: number;
    /** A quick check or guided step, and the choice picked. */
    readonly check?: string;
    readonly choice?: number;
  };
}

/** The kinds a context can be, for labels ("Revision note", "Question"). */
export const CONTEXT_KIND_LABELS: Readonly<Record<StudyContextKind, string>> = {
  subject: "Subject",
  topic: "Topic",
  subtopic: "Subtopic",
  note: "Revision note",
  "note-section": "Note section",
  paper: "Past paper",
  "paper-document": "Paper document",
  mcq: "Multiple-choice question",
  "topic-question": "Topical question",
  "written-answer": "Your written answer",
  video: "Video",
  "video-chapter": "Video chapter",
  "course-lesson": "Course lesson",
  "mock-review": "Mock exam review",
};

/* ---------- Small builders for written samples ---------- */

export const para = (...c: Inline[]): ContentBlock => ({ t: "p", c });
export const bullets = (...items: (readonly Inline[])[]): ContentBlock => ({ t: "ul", items });
export const numbered = (...items: (readonly Inline[])[]): ContentBlock => ({ t: "list", numbered: true, items });

/** Keeps a reply's blocks to what the renderer supports and caps its size (a future AI reply passes through this too). */
export function isValidReply(reply: AssistReply): boolean {
  const allowed = new Set(["p", "math", "table", "list", "ul", "def", "callout", "worked", "figure"]);
  return (
    typeof reply.sampleId === "string" &&
    reply.blocks.length > 0 &&
    reply.blocks.length <= 24 &&
    reply.blocks.every((block) => allowed.has(block.t)) &&
    reply.links.every((link) => link.href.startsWith("/") && !link.href.startsWith("//")) &&
    reply.sources.every((source) => !source.href || (source.href.startsWith("/") && !source.href.startsWith("//")))
  );
}
