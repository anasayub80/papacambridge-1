"use client";

import "@/app/content.css";
import "@/app/assistant.css";
import "@/app/features/demos/study-assistant.css";
import { ContentBlocks } from "@/components/learning/content/blocks";
import { AssistantMessage, FollowUps } from "@/components/workspace/assistant/assistant-message";
import type { AssistSession } from "@/components/workspace/assistant/assistant-session";
import { demoReplyKey, type StudyAssistantDemoSetup } from "@/data/features/study-assistant-demo";
import { ACTIONS, CONTEXT_KIND_LABELS, type AssistActionId, type AssistReply, type AssistRequest } from "@/lib/assistant/reply";
import { actionForText } from "@/lib/assistant/suggest";
import { ArrowUp, MessagesSquare, RotateCcw, SquarePen } from "lucide-react";
import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";

/*
 * The Study Assistant page's demonstration (owner brief, 19 Dec 2026, Phase 5: "demonstrate an approved
 * AI study interaction"). The assistant's own panel, in the parts it is made of: its frame and context
 * bar (`assistant.css`), its suggestions (`FollowUps`) and its replies (`AssistantMessage`: hint levels,
 * guided steps with checks, "what it's based on", follow-ups and Helpful / Not helpful / Report), beside
 * a synthetic practice question. Differences, all on purpose: the conversation is a script worked out on
 * the server (`data/features/study-assistant-demo.ts`) and lives in this component only, never the
 * assistant's store, the sample adapter or the network; the panel has no Expand, menu or Close (it is
 * not opened from a page here); and replies appear at once, with no loading state, since nothing loads.
 */

const MAX_COMPOSER_PX = 148;

type DemoMessage =
  | { readonly id: string; readonly role: "student"; readonly text: string }
  | { readonly id: string; readonly role: "sample"; readonly reply: AssistReply }
  | { readonly id: string; readonly role: "notice"; readonly text: string; readonly suggestions: readonly AssistActionId[] };

/** Touch keyboards keep Enter for new lines and shouldn't pop up after a tap (as in the real panel's sheet). */
const coarsePointer = () => typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;

export default function StudyAssistantDemo({ setup }: { setup: StudyAssistantDemoSetup }) {
  const { context } = setup;
  const [messages, setMessages] = useState<readonly DemoMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [rated, setRated] = useState<Readonly<Record<string, "helpful" | "not-helpful">>>({});
  const [reported, setReported] = useState<Readonly<Record<string, string>>>({});
  const [solution, setSolution] = useState(false);
  const [scrollTo, setScrollTo] = useState<string | null>(null);
  const count = useRef(0);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const solutionRef = useRef<HTMLHeadingElement>(null);
  const ids = useId();
  const questionTitle = `${ids}-q`;
  const panelTitle = `${ids}-panel`;
  const solutionTitle = `${ids}-solution`;
  const inputId = `${ids}-input`;
  const noteId = `${ids}-note`;

  const empty = messages.length === 0;
  const canSend = draft.trim().length > 0;
  const lastIndex = messages.length - 1;
  const nextId = () => `m${++count.current}`;

  const showSolution = useCallback(() => {
    setSolution(true);
    // Keyboard and screen-reader users land on what they asked for.
    requestAnimationFrame(() => solutionRef.current?.focus());
  }, []);

  /** What the assistant's reply parts need from a session: its suggestions and the page's buttons. */
  const session = useMemo<AssistSession>(
    () => ({
      context,
      // The demo answers from its own script and never loads the sample adapter: no material to hand over.
      material: { kind: "note", subjectKey: context.ref.subjectKey, topicId: context.ref.topicId ?? "", note: null, links: {} },
      offered: setup.offered,
      backLabel: "Back to the question",
      subject: setup.subject,
      controls: { "review-answer": { label: setup.solution.label, run: showSolution } },
    }),
    [context, setup.offered, setup.subject, setup.solution.label, showSolution],
  );

  // The composer grows with its text, up to a few lines (as in the panel).
  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.style.height = "auto";
    input.style.height = `${Math.min(input.scrollHeight, MAX_COMPOSER_PX)}px`;
  }, [draft]);

  // A new question scrolls the conversation (never the page) so it starts at the top, reply below it.
  useLayoutEffect(() => {
    const log = logRef.current;
    if (!log || !scrollTo) return;
    const message = log.querySelector<HTMLElement>(`[data-msg="${scrollTo}"]`);
    if (message) log.scrollTop += message.getBoundingClientRect().top - log.getBoundingClientRect().top - 16;
  }, [scrollTo, messages]);

  const focusComposer = () => {
    if (!coarsePointer()) inputRef.current?.focus({ preventScroll: true });
  };

  const ask = (request: AssistRequest) => {
    const text = request.text.trim();
    if (!text) return;
    // Typed text that matches a suggestion runs it (the assistant's own rule); anything else gets a notice.
    const action = request.action ?? actionForText(text, setup.offered);
    const key = action ? demoReplyKey({ ...request, action }) : null;
    const reply = key ? setup.replies[key] : undefined;
    const student: DemoMessage = { id: nextId(), role: "student", text };
    const answer: DemoMessage = reply
      ? { id: nextId(), role: "sample", reply }
      : { id: nextId(), role: "notice", text: setup.typed, suggestions: setup.offered };
    setMessages((current) => [...current, student, answer]);
    setScrollTo(student.id);
    focusComposer();
  };
  const askAction = (id: AssistActionId) => ask({ action: id, text: ACTIONS[id].label });

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!canSend) return;
    ask({ action: null, text: draft });
    setDraft("");
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing || coarsePointer()) return;
    event.preventDefault();
    if (!canSend) return;
    ask({ action: null, text: draft });
    setDraft("");
  };

  const clearConversation = () => {
    setMessages([]);
    setRated({});
    setReported({});
    setScrollTo(null);
    if (logRef.current) logRef.current.scrollTop = 0;
  };

  const newConversation = () => {
    if (empty) return;
    clearConversation();
    focusComposer();
  };

  const startAgain = () => {
    clearConversation();
    setDraft("");
    setSolution(false);
  };

  return (
    <div className="fl-sa">
      <div className="fl-mcq__bar">
        <p className="fl-mcq__title">
          <span>{setup.title}</span>
          <small>{setup.detail}</small>
        </p>
        <span className="tag tag--amber">Synthetic sample</span>
        <button type="button" className="btn btn--sm btn--neutral fl-mcq__reset" onClick={startAgain}>
          <RotateCcw width={16} height={16} strokeWidth={2} aria-hidden="true" />
          Start again
        </button>
      </div>

      <div className="fl-sa__body">
        <section className="fl-sa__q" aria-labelledby={questionTitle}>
          <div className="fl-sa__sheet">
            <div className="fl-sa__qhead">
              <h3 id={questionTitle}>{setup.question.label}</h3>
              <span className="fl-sa__marks">{setup.question.marks} marks</span>
              <span className="tag">{setup.question.topic}</span>
            </div>
            <div className="fl-sa__stem">
              <ContentBlocks blocks={setup.question.blocks} headingLevel={4} />
            </div>
            {solution ? (
              <section className="fl-sa__solution" aria-labelledby={solutionTitle}>
                <h4 id={solutionTitle} ref={solutionRef} tabIndex={-1} className="fl-sa__solh">
                  {setup.solution.title}
                </h4>
                <ContentBlocks blocks={setup.solution.blocks} headingLevel={4} />
              </section>
            ) : null}
          </div>
        </section>

        <aside className="asst fl-sa__panel" aria-labelledby={panelTitle}>
          <header className="asst__head">
            <div className="asst__title">
              <h3 id={panelTitle}>Study assistant</h3>
            </div>
            <div className="asst__actions">
              <button type="button" className="asst__ibtn" aria-label="New conversation" title="New conversation" aria-disabled={empty || undefined} onClick={newConversation}>
                <SquarePen width={18} height={18} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          </header>

          <div className="asst__ctx">
            <p>
              <span className="asst__kind">{CONTEXT_KIND_LABELS[context.kind]}</span>
              <span className="sr-only">: </span>
              <b>{context.title}</b>
              {context.detail ? <span className="asst__detail">{context.detail}</span> : null}
            </p>
          </div>

          <div className="asst__scroll" ref={logRef}>
            {empty ? (
              <div className="asst__empty">
                <MessagesSquare className="asst__empty-ic" width={28} height={28} strokeWidth={1.7} aria-hidden="true" />
                <p className="asst__empty-h">Ask about {setup.subject}</p>
                <p>{setup.intro}</p>
                {context.limitation ? <p className="asst__limit">{context.limitation}</p> : null}
                <FollowUps ids={setup.offered} onAsk={askAction} label="Suggested" />
              </div>
            ) : null}

            <div className="asst__log" role="log" aria-live="polite" aria-label="Conversation" hidden={empty}>
              {messages.map((message, index) => {
                const latest = index === lastIndex;
                if (message.role === "student") {
                  return (
                    <div key={message.id} data-msg={message.id} className="asst__msg asst__msg--you">
                      <span className="sr-only">You: </span>
                      <p>{message.text}</p>
                    </div>
                  );
                }
                if (message.role === "notice") {
                  return (
                    <div key={message.id} className="asst__notice" data-tone="unsupported">
                      <p>{message.text}</p>
                      {latest ? <FollowUps ids={message.suggestions} onAsk={askAction} /> : null}
                    </div>
                  );
                }
                return (
                  <AssistantMessage
                    key={message.id}
                    reply={message.reply}
                    session={session}
                    latest={latest}
                    busy={false}
                    rated={rated[message.id]}
                    reported={reported[message.id]}
                    onAsk={askAction}
                    onRequest={ask}
                    onRate={(value) =>
                      setRated((current) => {
                        const next = { ...current };
                        if (value) next[message.id] = value;
                        else delete next[message.id];
                        return next;
                      })
                    }
                    onReport={(reason) => setReported((current) => ({ ...current, [message.id]: reason }))}
                  />
                );
              })}
            </div>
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
              placeholder={`Ask about ${setup.subject}`}
              aria-describedby={noteId}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={onKeyDown}
            />
            <button type="submit" className="asst__send" aria-label="Send message" aria-disabled={!canSend || undefined}>
              <ArrowUp width={20} height={20} strokeWidth={2.2} aria-hidden="true" />
            </button>
          </form>
          <div className="asst__foot">
            <p id={noteId} className="asst__fine">
              Sample conversation: nothing is sent or saved.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
