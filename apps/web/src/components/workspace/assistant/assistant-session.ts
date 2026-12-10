"use client";

import { useSyncExternalStore } from "react";
import type { StudyContext } from "@/lib/assistant/context";
import type { MarkingRequest } from "@/lib/assistant/marking/adapter";
import type { AssistActionId, AssistRequest, ReplyControl } from "@/lib/assistant/reply";
import type { AssistMaterialInput } from "@/lib/assistant/samples";
import type { PartScheme, QuestionPart } from "@/data/learning/model";

/*
 * What a surface hands the study assistant (Phase 1B.7): the context, the material it already holds,
 * the suggested actions, and the controls it can carry out (Review answer, Reveal answer, Compare
 * with the mark scheme). Plus a small store for the assistant's open state outside the reader: one
 * assistant per page, opened by any "Ask" button, optionally with a request to run once it is open.
 */

/** A choice the student makes before an action that needs it: a paper's question, a video's chapter. */
export interface AssistPicker {
  readonly param: "question" | "chapter";
  readonly label: string;
  readonly options: readonly { readonly value: string; readonly label: string }[];
  /** The current choice (a video's playing chapter, say); the student can change it. */
  readonly value: string | null;
  readonly onChange?: (value: string) => void;
}

/** Answer feedback (1B.7D): the written part, its scheme, and the student's answer as written. */
export interface AssistMarking {
  /** Where the answer was written; topic practice when absent. */
  readonly assessment?: "topic-practice" | "mock-exam";
  readonly subjectKey: string;
  readonly question: { readonly id: string; readonly version: string; readonly number: number; readonly label: string };
  readonly part: Pick<QuestionPart, "id" | "label" | "marks" | "response">;
  readonly scheme: PartScheme;
  /** The whole question's scheme (for its version and listed mistakes). */
  readonly schemeRequest: MarkingRequest["scheme"];
  readonly answer: string;
  readonly links: MarkingRequest["links"];
}

export interface AssistSession {
  readonly context: StudyContext;
  readonly material: AssistMaterialInput;
  readonly offered: readonly AssistActionId[];
  /** What the sheet's back button says on phones ("Back to paper", "Back to notes"). */
  readonly backLabel: string;
  /** The words after "Ask about" in the empty state and the composer ("this note"). */
  readonly subject: string;
  readonly picker?: AssistPicker;
  /** A way back to the wider context ("Ask about the whole note"). */
  readonly scope?: { readonly label: string; readonly run: () => void };
  readonly controls?: Partial<Record<ReplyControl, { readonly label: string; readonly run: () => void }>>;
  readonly marking?: AssistMarking;
}

/* ---------- Open state for the page's assistant (outside the reader) ---------- */

interface UiState {
  readonly open: boolean;
  readonly wide: boolean;
  /** A request to run when the assistant shows this context ("Ask about this section"). */
  readonly queued: { readonly key: string; readonly request: AssistRequest } | null;
  /** Bumps each time the assistant is asked to open, so it can take focus again. */
  readonly opened: number;
}

let ui: UiState = { open: false, wide: false, queued: null, opened: 0 };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());
const SERVER_UI: UiState = { open: false, wide: false, queued: null, opened: 0 };

export const assistantUi = {
  get: () => ui,
  open(queued?: { key: string; request: AssistRequest }) {
    ui = { ...ui, open: true, queued: queued ?? ui.queued, opened: ui.opened + 1 };
    emit();
  },
  close() {
    if (!ui.open) return;
    ui = { ...ui, open: false, queued: null };
    emit();
  },
  setWide(wide: boolean) {
    ui = { ...ui, wide };
    emit();
  },
  /** Hands over a queued request for this context, once. */
  take(key: string): AssistRequest | null {
    if (ui.queued?.key !== key) return null;
    const { request } = ui.queued;
    ui = { ...ui, queued: null };
    emit();
    return request;
  },
  /** Tests only. */
  reset() {
    ui = { open: false, wide: false, queued: null, opened: 0 };
    emit();
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

export function useAssistantUi(): UiState {
  return useSyncExternalStore(assistantUi.subscribe, assistantUi.get, () => SERVER_UI);
}
