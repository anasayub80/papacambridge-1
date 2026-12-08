"use client";

import { useSyncExternalStore } from "react";

/*
 * Study assistant prototype (Phase 1A.6C): conversations kept in memory, per paper, for this page
 * visit only. Nothing is stored, sent or logged: there is no network request, no AI provider and no
 * analytics. Replies are written in advance (assistant-samples.ts) and say so on screen.
 */

export interface AssistantContext {
  /** One conversation per paper: board/qualification/subject/item. */
  readonly key: string;
  /** "Mathematics 0580". */
  readonly subject: string;
  /** "Paper 4 · Variant 2" or the series document's name. */
  readonly paper: string;
  /** "May/June 2025". */
  readonly series: string;
  /** The document open in the active pane, e.g. "Question paper". */
  readonly doc: string;
}

export type PromptId = "approach" | "marks" | "plan";

export interface ChatMessage {
  readonly id: string;
  readonly role: "student" | "sample";
  readonly text: string;
  /** Sample replies: a lead line and optional steps. */
  readonly steps?: readonly string[];
}

export type Pending = { readonly kind: "loading" } | { readonly kind: "error" } | null;

export interface Conversation {
  readonly messages: readonly ChatMessage[];
  readonly pending: Pending;
  readonly draft: string;
}

/** Reviewer-only (dev builds): how the next sample reply behaves, to show loading and errors. */
export type ReplyMode = "normal" | "slow" | "fail";

/** How long a "slow" reviewer reply takes. Only reachable from the dev-only Preview states menu. */
export const SLOW_REPLY_MS = 1600;

const EMPTY: Conversation = { messages: [], pending: null, draft: "" };

type Reply = (context: AssistantContext, prompt: PromptId | null) => Pick<ChatMessage, "text" | "steps">;

let conversations = new Map<string, Conversation>();
let replyMode: ReplyMode = "normal";
let counter = 0;
const timers = new Map<string, ReturnType<typeof setTimeout>>();
const listeners = new Set<() => void>();
const modeListeners = new Set<() => void>();

const emit = () => listeners.forEach((listener) => listener());
const subscribeConversations = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const subscribeReplyMode = (listener: () => void) => {
  modeListeners.add(listener);
  return () => {
    modeListeners.delete(listener);
  };
};
const nextId = () => `m${++counter}`;

function set(key: string, next: Conversation) {
  conversations = new Map(conversations).set(key, next);
  emit();
}

function cancel(key: string) {
  const timer = timers.get(key);
  if (timer) clearTimeout(timer);
  timers.delete(key);
}

export const assistantStore = {
  get(key: string): Conversation {
    return conversations.get(key) ?? EMPTY;
  },

  setDraft(key: string, draft: string) {
    const current = this.get(key);
    if (current.draft !== draft) set(key, { ...current, draft });
  },

  /** Adds the student's message, then a sample reply (or a loading or error state in QA). */
  send(key: string, text: string, prompt: PromptId | null, context: AssistantContext, reply: Reply) {
    const body = text.trim();
    const current = this.get(key);
    if (!body || current.pending?.kind === "loading") return;
    cancel(key);
    const messages = [...current.messages, { id: nextId(), role: "student" as const, text: body }];
    this.respond(key, messages, prompt, context, reply, replyMode);
  },

  /** After an error: answer the last message again, this time without a simulated failure. */
  retry(key: string, prompt: PromptId | null, context: AssistantContext, reply: Reply) {
    const current = this.get(key);
    if (current.pending?.kind !== "error") return;
    this.respond(key, current.messages, prompt, context, reply, replyMode === "fail" ? "normal" : replyMode);
  },

  respond(
    key: string,
    messages: readonly ChatMessage[],
    prompt: PromptId | null,
    context: AssistantContext,
    reply: Reply,
    mode: ReplyMode,
  ) {
    const answered = (): Conversation => ({
      messages: [...messages, { id: nextId(), role: "sample", ...reply(context, prompt) }],
      pending: null,
      draft: "",
    });
    if (mode === "fail") {
      set(key, { messages, pending: { kind: "error" }, draft: "" });
    } else if (mode === "slow") {
      set(key, { messages, pending: { kind: "loading" }, draft: "" });
      timers.set(
        key,
        setTimeout(() => {
          timers.delete(key);
          set(key, answered());
        }, SLOW_REPLY_MS),
      );
    } else {
      set(key, answered());
    }
  },

  /** Fills an empty conversation with a labelled sample exchange. */
  loadSample(key: string, context: AssistantContext, reply: Reply) {
    cancel(key);
    const exchange: ChatMessage[] = [];
    for (const [question, prompt] of SAMPLE_EXCHANGE) {
      exchange.push({ id: nextId(), role: "student", text: question });
      exchange.push({ id: nextId(), role: "sample", ...reply(context, prompt) });
    }
    set(key, { messages: exchange, pending: null, draft: this.get(key).draft });
  },

  /** New conversation: clears this paper's messages (other papers keep theirs). */
  reset(key: string) {
    cancel(key);
    set(key, EMPTY);
  },

  /** Tests only. */
  resetAll() {
    for (const key of timers.keys()) cancel(key);
    conversations = new Map();
    replyMode = "normal";
    emit();
    modeListeners.forEach((listener) => listener());
  },

  subscribe: subscribeConversations,

  getMode: () => replyMode,
  setMode(mode: ReplyMode) {
    replyMode = mode;
    modeListeners.forEach((listener) => listener());
  },
  subscribeMode: subscribeReplyMode,
};

/** The two questions of "See a sample conversation". */
const SAMPLE_EXCHANGE: ReadonlyArray<readonly [string, PromptId]> = [
  ["How should I approach this paper?", "approach"],
  ["What does the mark scheme look for?", "marks"],
];

export function useConversation(key: string): Conversation {
  return useSyncExternalStore(subscribeConversations, () => assistantStore.get(key), () => EMPTY);
}

export function useReplyMode(): ReplyMode {
  return useSyncExternalStore(subscribeReplyMode, assistantStore.getMode, () => "normal");
}
