"use client";

import { SHOW_PROTOTYPE_QA_CONTROLS } from "@/lib/prototype-qa";
import { Menu, MenuRadioGroup } from "@papacambridge/ui/menu";
import { ArrowLeft, ArrowUp, FileText, FlaskConical, Info, MessagesSquare, RotateCcw, SquarePen, X } from "lucide-react";
import dynamic from "next/dynamic";
import { useId, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { PROMPTS, promptFor, sampleReply } from "./assistant-samples";
import {
  assistantStore,
  useConversation,
  useReplyMode,
  type AssistantContext,
  type PromptId,
  type ReplyMode,
} from "./assistant-store";

const loadInfo = () => import("@/components/pro/feature-info-dialog");
const FeatureInfoDialog = dynamic(() => loadInfo().then((module) => module.FeatureInfoDialog), { ssr: false });

const MODE_OPTIONS: ReadonlyArray<{ value: ReplyMode; label: string }> = [
  { value: "normal", label: "Reply at once" },
  { value: "slow", label: "Slow reply (loading)" },
  { value: "fail", label: "Failed reply (error)" },
];

/** Most lines the composer grows to before it scrolls. */
const MAX_COMPOSER_PX = 148;

/** Where each paper's conversation was scrolled to, so closing and reopening keeps the place. */
const savedScroll = new Map<string, number>();

export interface AssistantBodyProps {
  context: AssistantContext;
  /** "panel": beside or over the document (close button); "sheet": full screen on phones (Back). */
  variant: "panel" | "sheet";
  onClose: () => void;
  titleId: string;
}

/**
 * The study assistant prototype: context, conversation and composer. Replies are written in
 * advance and labelled; nothing typed here leaves the tab. Loaded only when the panel first opens.
 */
export default function AssistantBody({ context, variant, onClose, titleId }: AssistantBodyProps) {
  const { key } = context;
  const { messages, pending, draft } = useConversation(key);
  const replyMode = useReplyMode();
  const inputId = useId();
  const noteId = useId();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const mounted = useRef(false);
  const [info, setInfo] = useState(false);
  const [from, setFrom] = useState<string | null>(null);
  const lastPrompt = useRef<PromptId | null>(null);
  const busy = pending?.kind === "loading";
  const canSend = draft.trim().length > 0 && !busy;
  const empty = messages.length === 0 && !pending;

  // On open: desktop puts the cursor in the composer; phones keep it on Back to paper (no keyboard
  // jumping up), also when this replaces the loading shell and focus would otherwise be lost.
  useLayoutEffect(() => {
    if (variant === "panel") inputRef.current?.focus({ preventScroll: true });
    else if (!backRef.current?.closest("[role='dialog']")?.contains(document.activeElement)) backRef.current?.focus();
  }, [variant]);

  // The composer grows with its text, up to a few lines.
  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.style.height = "auto";
    input.style.height = `${Math.min(input.scrollHeight, MAX_COMPOSER_PX)}px`;
  }, [draft]);

  // Reopening returns to where the conversation was; new messages and states scroll into view.
  useLayoutEffect(() => {
    const log = logRef.current;
    if (!log) return;
    const saved = mounted.current ? undefined : savedScroll.get(key);
    mounted.current = true;
    log.scrollTop = saved ?? log.scrollHeight;
  }, [key, messages.length, pending]);

  const send = (text: string, prompt: PromptId | null) => {
    lastPrompt.current = prompt;
    assistantStore.send(key, text, prompt, context, sampleReply);
    inputRef.current?.focus({ preventScroll: true });
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (canSend) send(draft, promptFor(draft));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    // Touch keyboards keep Enter for new lines; the Send button sends.
    if (window.matchMedia("(pointer: coarse)").matches) return;
    event.preventDefault();
    if (canSend) send(draft, promptFor(draft));
  };

  const reset = () => {
    if (empty) return;
    assistantStore.reset(key);
    inputRef.current?.focus({ preventScroll: true });
  };

  return (
    <>
      <header className="asst__head">
        {variant === "sheet" ? (
          <button type="button" ref={backRef} className="asst__back" data-asst-start onClick={onClose}>
            <ArrowLeft width={20} height={20} strokeWidth={2} aria-hidden="true" />
            <span>Back to paper</span>
          </button>
        ) : null}
        <div className="asst__title">
          <h2 id={titleId}>Study assistant</h2>
          <span className="tag tag--amber">Prototype</span>
        </div>
        <div className="asst__actions">
          <button
            type="button"
            className="ws-ibtn"
            aria-label="New conversation"
            title="New conversation"
            aria-disabled={empty || undefined}
            onClick={reset}
          >
            <SquarePen width={18} height={18} strokeWidth={2} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="ws-ibtn"
            aria-label="About the study assistant"
            title="About the study assistant"
            aria-haspopup="dialog"
            onPointerEnter={() => void loadInfo()}
            onFocus={() => void loadInfo()}
            onClick={() => {
              // "Back to your paper" from the Pro page returns to this reader, as it is now.
              setFrom(`${window.location.pathname}${window.location.search}`);
              setInfo(true);
            }}
          >
            <Info width={18} height={18} strokeWidth={2} aria-hidden="true" />
          </button>
          {variant === "panel" ? (
            <button type="button" className="ws-ibtn" aria-label="Close study assistant" title="Close" onClick={onClose}>
              <X width={18} height={18} strokeWidth={2} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </header>

      <p className="asst__ctx">
        <FileText width={16} height={16} strokeWidth={2} aria-hidden="true" />
        <span>
          <span className="sr-only">Context: </span>
          <b>{context.subject}</b> · {context.paper} · {context.series}
          <span className="asst__doc">Reading the {context.doc.toLowerCase()}</span>
        </span>
      </p>

      <div className="asst__scroll" ref={logRef} onScroll={(event) => savedScroll.set(key, event.currentTarget.scrollTop)}>
        {empty ? (
          <div className="asst__empty">
            <MessagesSquare className="asst__empty-ic" width={28} height={28} strokeWidth={1.7} aria-hidden="true" />
            <p className="asst__empty-h">Ask about this paper</p>
            <p>
              A design prototype: replies are written in advance, not generated by AI, and nothing you type leaves this
              tab.
            </p>
            <ul className="asst__prompts" aria-label="Suggested questions">
              {PROMPTS.map((prompt) => (
                <li key={prompt.id}>
                  <button type="button" className="asst__prompt" onClick={() => send(prompt.label, prompt.id)}>
                    {prompt.label}
                  </button>
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="asst__sample"
              onClick={() => {
                assistantStore.loadSample(key, context, sampleReply);
                inputRef.current?.focus({ preventScroll: true });
              }}
            >
              See a sample conversation
            </button>
          </div>
        ) : null}

        <div className="asst__log" role="log" aria-live="polite" aria-label="Conversation" hidden={empty}>
          {messages.map((message) =>
            message.role === "student" ? (
              <div key={message.id} className="asst__msg asst__msg--you">
                <span className="sr-only">You: </span>
                <p>{message.text}</p>
              </div>
            ) : (
              <div key={message.id} className="asst__msg">
                <p className="asst__label">
                  <span className="tag tag--amber">Sample reply</span>
                  <span>Written in advance, not AI</span>
                </p>
                <p>{message.text}</p>
                {message.steps ? (
                  <ol>
                    {message.steps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                ) : null}
              </div>
            ),
          )}
          {pending?.kind === "loading" ? (
            <p className="asst__pending" role="status">
              <span className="asst__dots" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              Preparing a sample reply…
            </p>
          ) : null}
        </div>
        {pending?.kind === "error" ? (
          <div className="asst__error" role="alert">
            <p>The sample reply didn&rsquo;t load. Your message is kept.</p>
            <button
              type="button"
              className="btn btn--outline btn--sm"
              onClick={() => {
                assistantStore.retry(key, lastPrompt.current, context, sampleReply);
                inputRef.current?.focus({ preventScroll: true });
              }}
            >
              <RotateCcw width={16} height={16} strokeWidth={2} aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : null}
      </div>

      <form className="asst__compose" onSubmit={onSubmit}>
        <label htmlFor={inputId} className="sr-only">
          Message to the study assistant
        </label>
        <textarea
          id={inputId}
          ref={inputRef}
          rows={1}
          value={draft}
          maxLength={1000}
          enterKeyHint="send"
          placeholder="Ask about this paper"
          aria-describedby={noteId}
          onChange={(event) => assistantStore.setDraft(key, event.target.value)}
          onKeyDown={onKeyDown}
        />
        <button type="submit" className="asst__send" aria-label="Send message" aria-disabled={!canSend || undefined}>
          <ArrowUp width={20} height={20} strokeWidth={2.2} aria-hidden="true" />
        </button>
      </form>
      <div className="asst__foot">
        <p id={noteId} className="asst__fine">
          Prototype: messages stay in this tab and are never sent anywhere.
        </p>
        {SHOW_PROTOTYPE_QA_CONTROLS ? (
          <Menu
            side="top"
            trigger={
              <button type="button" className="asst__qa">
                <FlaskConical width={14} height={14} strokeWidth={2} aria-hidden="true" />
                Preview states (dev only)
              </button>
            }
          >
            <MenuRadioGroup
              label="Next sample reply"
              value={replyMode}
              onValueChange={(mode) => assistantStore.setMode(mode)}
              options={MODE_OPTIONS}
            />
          </Menu>
        ) : null}
      </div>

      {from !== null ? (
        <FeatureInfoDialog
          open={info}
          onOpenChange={setInfo}
          feature="assistant"
          from={from}
          closeLabel="Back to the paper"
          hideSample
        />
      ) : null}
    </>
  );
}
