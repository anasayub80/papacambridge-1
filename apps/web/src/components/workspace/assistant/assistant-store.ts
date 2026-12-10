"use client";

import { useSyncExternalStore } from "react";
import type { AvailabilityPreview } from "@/lib/assistant/access";
import type { AnswerFeedback } from "@/lib/assistant/marking/feedback";
import type { AssistActionId, AssistReply, AssistRequest, AssistResult, ResourceLink } from "@/lib/assistant/reply";

/*
 * Study assistant conversations (Phase 1A.6, generalised in 1B.7): kept in memory for this page
 * visit only, one per study context (`StudyContext.key`), for one owner at a time. When the signed-in
 * demo account changes or signs out, every conversation, draft and feedback version is dropped
 * before anything is shown, so one account never sees another's. Nothing is stored, sent or logged:
 * no network request, AI provider or analytics. Replies come from the local sample adapter.
 */

export type ChatMessage =
  | { readonly id: string; readonly role: "student"; readonly text: string; readonly action: AssistActionId | null }
  | { readonly id: string; readonly role: "sample"; readonly reply: AssistReply }
  | {
      readonly id: string;
      readonly role: "notice";
      readonly tone: "unsupported" | "no-context" | "cancelled" | "safety";
      readonly text: string;
      readonly suggestions?: readonly AssistActionId[];
      readonly links?: readonly ResourceLink[];
    }
  | { readonly id: string; readonly role: "feedback"; readonly feedback: AnswerFeedback };

export type Pending = { readonly kind: "loading"; readonly request: AssistRequest } | { readonly kind: "error"; readonly request: AssistRequest } | null;

export interface Conversation {
  readonly messages: readonly ChatMessage[];
  readonly pending: Pending;
  readonly draft: string;
  /** The last request, so a stopped reply can be asked again. */
  readonly last: AssistRequest | null;
  /** Reactions and reports on replies, by message id: kept in this tab only, never sent. */
  readonly rated: Readonly<Record<string, "helpful" | "not-helpful">>;
  readonly reported: Readonly<Record<string, string>>;
}

export type Responder = (request: AssistRequest) => AssistResult | Promise<AssistResult>;

/** How long a "slow" reviewer reply takes. Only reachable from the dev-only Preview states menu. */
export const SLOW_REPLY_MS = 1600;

const EMPTY: Conversation = { messages: [], pending: null, draft: "", last: null, rated: {}, reported: {} };

let owner: string | null = null;
let conversations = new Map<string, Conversation>();
let feedback = new Map<string, readonly AnswerFeedback[]>();
let preview: AvailabilityPreview = "normal";
let counter = 0;
/** One token per conversation's pending reply: a stopped or replaced reply is ignored when it lands. */
const tokens = new Map<string, number>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();
const listeners = new Set<() => void>();
const previewListeners = new Set<() => void>();

const emit = () => listeners.forEach((listener) => listener());
const nextId = () => `m${++counter}`;

function set(key: string, next: Conversation) {
  conversations = new Map(conversations).set(key, next);
  emit();
}

function cancel(key: string) {
  const timer = timers.get(key);
  if (timer) clearTimeout(timer);
  timers.delete(key);
  tokens.delete(key);
}

function cancelAll() {
  for (const key of [...timers.keys()]) cancel(key);
  tokens.clear();
}

function resultMessage(result: AssistResult): ChatMessage {
  if (result.kind === "reply") return { id: nextId(), role: "sample", reply: result.reply };
  if (result.kind === "unsupported") return { id: nextId(), role: "notice", tone: "unsupported", text: result.text, suggestions: result.suggestions };
  return { id: nextId(), role: "notice", tone: "no-context", text: result.text, links: result.links };
}

export const assistantStore = {
  /** Called by every assistant surface with the current owner: a different owner drops everything. */
  bindOwner(next: string) {
    if (owner === next) return;
    const had = owner !== null;
    owner = next;
    if (had) {
      cancelAll();
      conversations = new Map();
      feedback = new Map();
    }
    // Always: the body hides everything until its owner is bound, then shows (and runs a queued request).
    emit();
  },
  getOwner: () => owner,

  get(key: string): Conversation {
    return conversations.get(key) ?? EMPTY;
  },

  setDraft(key: string, draft: string) {
    const current = this.get(key);
    if (current.draft !== draft) set(key, { ...current, draft });
  },

  /** Adds the student's message, then the reply (or a loading, error or restriction state). */
  send(key: string, request: AssistRequest, respond: Responder) {
    const body = request.text.trim();
    const current = this.get(key);
    if (!body || current.pending?.kind === "loading") return;
    cancel(key);
    const messages = [...current.messages, { id: nextId(), role: "student" as const, text: body, action: request.action }];
    // A typed message clears the draft; a suggested action keeps whatever the student was typing.
    const draft = request.action === null ? "" : current.draft;
    this.run(key, { ...current, messages, draft, last: request }, request, respond, preview);
  },

  /** After an error, or a stopped reply: ask the last request again (without the simulated failure). */
  retry(key: string, respond: Responder) {
    const current = this.get(key);
    const request = current.pending?.kind === "error" ? current.pending.request : current.last;
    if (!request || current.pending?.kind === "loading") return;
    const lastMessage = current.messages.at(-1);
    const messages = lastMessage?.role === "notice" && lastMessage.tone === "cancelled" ? current.messages.slice(0, -1) : current.messages;
    this.run(key, { ...current, messages }, request, respond, preview === "fail" ? "normal" : preview);
  },

  /** Stop a reply that is still coming: nothing more arrives for it, and the question stays. */
  stop(key: string) {
    const current = this.get(key);
    if (current.pending?.kind !== "loading") return;
    cancel(key);
    set(key, {
      ...current,
      pending: null,
      messages: [...current.messages, { id: nextId(), role: "notice", tone: "cancelled", text: "Stopped. Nothing was sent anywhere. Ask again, or pick something else." }],
    });
  },

  run(key: string, base: Conversation, request: AssistRequest, respond: Responder, preview: AvailabilityPreview) {
    // Reviewer previews exist in development builds only; production builds drop these branches.
    const mode: AvailabilityPreview = process.env.NODE_ENV !== "production" ? preview : "normal";
    if (process.env.NODE_ENV !== "production" && mode === "fail") {
      set(key, { ...base, pending: { kind: "error", request } });
      return;
    }
    if (process.env.NODE_ENV !== "production" && mode === "safety") {
      set(key, {
        ...base,
        pending: null,
        messages: [
          ...base.messages,
          {
            id: nextId(),
            role: "notice",
            tone: "safety",
            text: "Future safety restriction (preview): a real assistant would decline some requests and say why, with a way to get help. No safety rules exist in this prototype.",
          },
        ],
      });
      return;
    }
    const token = (tokens.get(key) ?? 0) + 1;
    tokens.set(key, token);
    const land = (result: AssistResult) => {
      if (tokens.get(key) !== token) return;
      tokens.delete(key);
      const now = this.get(key);
      set(key, { ...now, pending: null, messages: [...now.messages, resultMessage(result)] });
    };
    const fail = () => {
      if (tokens.get(key) !== token) return;
      tokens.delete(key);
      set(key, { ...this.get(key), pending: { kind: "error", request } });
    };
    const answer = () => {
      try {
        const result = respond(request);
        if (result instanceof Promise) result.then(land, fail);
        else land(result);
      } catch {
        fail();
      }
    };
    if (process.env.NODE_ENV !== "production" && mode === "slow") {
      set(key, { ...base, pending: { kind: "loading", request } });
      timers.set(
        key,
        setTimeout(() => {
          timers.delete(key);
          answer();
        }, SLOW_REPLY_MS),
      );
      return;
    }
    set(key, { ...base, pending: { kind: "loading", request } });
    answer();
  },

  /** Adds a structured answer-feedback result (answer marking, 1B.7D) with the student's request. */
  addFeedback(key: string, label: string, result: AnswerFeedback) {
    const current = this.get(key);
    cancel(key);
    set(key, {
      ...current,
      pending: null,
      messages: [...current.messages, { id: nextId(), role: "student", text: label, action: null }, { id: nextId(), role: "feedback", feedback: result }],
    });
    const versionKey = feedbackKey(result.ref.questionId, result.ref.partId);
    feedback = new Map(feedback).set(versionKey, [...(feedback.get(versionKey) ?? []), result]);
    emit();
  },

  /** A plain notice in the conversation (a step that failed before anything was asked). */
  addNotice(key: string, text: string) {
    const current = this.get(key);
    set(key, { ...current, messages: [...current.messages, { id: nextId(), role: "notice", tone: "unsupported", text }] });
  },

  /** Earlier feedback versions for one written part (this page visit only). */
  feedbackFor(questionId: string, partId: string): readonly AnswerFeedback[] {
    return feedback.get(feedbackKey(questionId, partId)) ?? [];
  },

  rate(key: string, messageId: string, value: "helpful" | "not-helpful" | null) {
    const current = this.get(key);
    const rated = { ...current.rated };
    if (value) rated[messageId] = value;
    else delete rated[messageId];
    set(key, { ...current, rated });
  },

  report(key: string, messageId: string, reason: string) {
    const current = this.get(key);
    set(key, { ...current, reported: { ...current.reported, [messageId]: reason } });
  },

  /** New conversation: clears this context's messages (other contexts keep theirs). */
  reset(key: string) {
    cancel(key);
    set(key, EMPTY);
  },

  /** Clear: every conversation, draft and feedback version in this tab's memory. */
  clearAll() {
    cancelAll();
    conversations = new Map();
    feedback = new Map();
    emit();
  },

  /** Tests only. */
  resetAll() {
    cancelAll();
    conversations = new Map();
    feedback = new Map();
    owner = null;
    preview = "normal";
    emit();
    previewListeners.forEach((listener) => listener());
  },

  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  getPreview: () => preview,
  setPreview(next: AvailabilityPreview) {
    preview = next;
    previewListeners.forEach((listener) => listener());
  },
  subscribePreview(listener: () => void) {
    previewListeners.add(listener);
    return () => {
      previewListeners.delete(listener);
    };
  },
};

const feedbackKey = (questionId: string, partId: string) => `${questionId}#${partId}`;

/** How many hints this conversation has given (progressive hints continue from here). */
export function hintsGiven(conversation: Conversation): number {
  return conversation.messages.reduce((count, message) => (message.role === "sample" && message.reply.hint ? Math.max(count, message.reply.hint.level) : count), 0);
}

export function useConversation(key: string): Conversation {
  return useSyncExternalStore(assistantStore.subscribe, () => assistantStore.get(key), () => EMPTY);
}

/** The account the conversations belong to (null until a body binds one). */
export function useAssistantOwner(): string | null {
  return useSyncExternalStore(assistantStore.subscribe, assistantStore.getOwner, () => null);
}

export function useAvailabilityPreview(): AvailabilityPreview {
  return useSyncExternalStore(assistantStore.subscribePreview, assistantStore.getPreview, () => "normal");
}
