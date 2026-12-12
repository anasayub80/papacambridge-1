"use client";

import { Select } from "@papacambridge/ui/select";
import { Menu, MenuItem, MenuRadioGroup, MenuSeparator } from "@papacambridge/ui/menu";
import { ArrowLeft, ArrowUp, ChevronDown, Ellipsis, FlaskConical, Lock, Maximize2, MessagesSquare, Minimize2, RotateCcw, Square, SquarePen, X } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { planCta, planPhrase } from "@/data/learner-access";
import { STUDENT_PLAN } from "@/data/pricing";
import { assistantAccess, AVAILABILITY_PREVIEWS, type AssistantAccess } from "@/lib/assistant/access";
import type { AnswerFeedback } from "@/lib/assistant/marking/feedback";
import { sampleAnswersFor } from "@/lib/assistant/marking/samples";
import { ACTIONS, CONTEXT_KIND_LABELS, type AssistActionId, type AssistRequest } from "@/lib/assistant/reply";
import { useLearnerSession } from "@/lib/learner-state";
import { useStudyOwner } from "@/lib/owner";
import { routes } from "@/lib/routes";
import { MarkingStart, FeedbackView } from "./answer-feedback";
import { AssistantMessage, FollowUps, LinkList } from "./assistant-message";
import { assistantUi, useAssistantUi, type AssistSession } from "./assistant-session";
import { assistantStore, useAssistantOwner, useAvailabilityPreview, useConversation, type Responder } from "./assistant-store";

const loadInfo = () => import("@/components/pro/feature-info-dialog");
const FeatureInfoDialog = dynamic(() => loadInfo().then((module) => module.FeatureInfoDialog), { ssr: false });

/** Most lines the composer grows to before it scrolls. */
const MAX_COMPOSER_PX = 148;

/** Where each conversation was scrolled to, so closing and reopening keeps the place. */
const savedScroll = new Map<string, number>();

export interface AssistantBodyProps {
  session: AssistSession;
  /** "panel": beside or over the page (close button); "sheet": full screen on phones (Back). */
  variant: "panel" | "sheet";
  onClose: () => void;
  titleId: string;
  /** Panel only: the wider layout (Expand / Make narrower). */
  wide?: boolean;
  onToggleWide?: () => void;
}

/** Who may use it, from the synthetic account and its sample pass (display only). */
function useAccess(): AssistantAccess {
  const learner = useLearnerSession();
  if (learner.status === "loading") return assistantAccess(null);
  if (learner.status !== "ready") return assistantAccess({ signedIn: false, accessState: "free" });
  return assistantAccess({ signedIn: true, accessState: learner.session.accessState });
}

/**
 * The study assistant (Phase 1B.7): context, conversation and composer, the same on every surface.
 * Replies come from the local sample adapter (loaded when the student first asks) and are labelled
 * as written in advance; nothing typed here leaves the tab. Loaded only when the panel first opens.
 */
export default function AssistantBody({ session, variant, onClose, titleId, wide, onToggleWide }: AssistantBodyProps) {
  const { context } = session;
  const { key } = context;
  const { owner } = useStudyOwner();
  const access = useAccess();
  const previewState = useAvailabilityPreview();
  // Reviewer previews: fixture environment only (a default build folds this to "normal" and drops their screens).
  const preview = process.env.PC_FIXTURES === "1" ? previewState : "normal";
  const { opened } = useAssistantUi();
  const conversation = useConversation(key);
  // Another account's conversations are never shown, not even for the frame before they are dropped.
  const current = useAssistantOwner() === owner;
  const { messages, pending, draft, rated, reported } = current ? conversation : { ...conversation, messages: [], pending: null, draft: "" };

  const inputId = useId();
  const noteId = useId();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const mounted = useRef(false);
  const [info, setInfo] = useState(false);
  const [from, setFrom] = useState<string | null>(null);
  const [markOpen, setMarkOpen] = useState(true);
  const [marking, setMarking] = useState(false);
  const [switched, setSwitched] = useState<string | null>(null);
  const lastKey = useRef(key);
  // The picked question or chapter: starts at the page's (the playing chapter), then the student's.
  const pickerValue = session.picker?.value ?? null;
  const [pick, setPick] = useState({ from: pickerValue, value: pickerValue });
  let picked = pick.value;
  if (pick.from !== pickerValue) {
    setPick({ from: pickerValue, value: pickerValue });
    picked = pickerValue;
  }

  // No AI service is connected: outside the fixture environment the assistant says so and never
  // shows prewritten sample replies or sample marks (the sample adapter exists for reviewers only).
  const open = process.env.PC_FIXTURES === "1" && access.status === "open" && preview !== "unavailable" && preview !== "limit";
  const busy = pending?.kind === "loading" || marking;
  const canSend = open && draft.trim().length > 0 && !busy;
  const empty = messages.length === 0 && !pending;

  useLayoutEffect(() => {
    assistantStore.bindOwner(owner);
  }, [owner]);

  // A different context while open: say so, once, until the student asks something there.
  useLayoutEffect(() => {
    if (lastKey.current === key) return;
    lastKey.current = key;
    setSwitched(context.title);
    setMarkOpen(true);
  }, [key, context.title]);

  // On open: desktop puts the cursor in the composer; phones keep it on Back (no keyboard jumping up).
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

  const respond: Responder = (request) =>
    process.env.PC_FIXTURES === "1"
      ? import("@/lib/assistant/samples").then((module) => module.answer(context, session.material, request, session.offered))
      : Promise.reject(new Error("The study assistant isn't connected."));

  /** Adds what the surface already knows: the section in focus, the picked question or chapter. */
  const withParams = (request: AssistRequest): AssistRequest => {
    const params = { ...request.params };
    if (context.ref.noteSection && !params.section) params.section = context.ref.noteSection;
    if (picked && session.picker?.param === "chapter" && !params.chapter) params.chapter = picked;
    if (picked && session.picker?.param === "question" && params.question === undefined) params.question = Number(picked);
    return { ...request, params };
  };

  const ask = (request: AssistRequest) => {
    if (!open) return;
    setSwitched(null);
    assistantStore.send(key, withParams(request), respond);
    if (variant === "panel") inputRef.current?.focus({ preventScroll: true });
  };
  const askAction = (id: AssistActionId) => ask({ action: id, text: ACTIONS[id].label });

  // "Ask about this section" and similar: run the request the page queued for this context, once.
  const runQueued = useEffectEvent(() => {
    const queued = assistantUi.take(key);
    if (!queued) return;
    assistantStore.send(key, withParams(queued), respond);
    if (variant === "panel") inputRef.current?.focus({ preventScroll: true });
  });
  useEffect(() => {
    if (open && current) runQueued();
  }, [key, open, current, opened]);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (canSend) ask({ action: null, text: draft });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    // Touch keyboards keep Enter for new lines; the Send button sends.
    if (window.matchMedia("(pointer: coarse)").matches) return;
    event.preventDefault();
    if (canSend) ask({ action: null, text: draft });
  };

  const reset = () => {
    if (empty) return;
    assistantStore.reset(key);
    setMarkOpen(true);
    inputRef.current?.focus({ preventScroll: true });
  };

  const mark = (choice: { text: string; sampleId: string | null; version: number }) => {
    const setup = session.marking;
    if (process.env.PC_FIXTURES !== "1" || !setup || !open || marking) return;
    setMarking(true);
    setSwitched(null);
    const label = choice.sampleId ? `Get feedback on ${sampleAnswersFor(setup.question.id, setup.part.id).find((entry) => entry.id === choice.sampleId)?.label ?? "a sample answer"}` : `Get feedback on my answer (version ${choice.version})`;
    import("@/lib/assistant/marking/adapter")
      .then((module) =>
        module.sampleMarkingAdapter.mark({
          assessment: setup.assessment ?? "topic-practice",
          subjectKey: setup.subjectKey,
          question: { id: setup.question.id, version: setup.question.version },
          scheme: setup.schemeRequest,
          partId: setup.part.id,
          answer: { text: choice.text, kind: setup.part.response === "numeric" ? "maths" : "typed", sampleId: choice.sampleId, version: choice.version },
          links: setup.links,
          now: Date.now(),
        }),
      )
      .then((result) => {
        assistantStore.addFeedback(key, label, result);
        setMarkOpen(false);
      })
      .catch(() => assistantStore.addNotice(key, "The feedback didn't load. Nothing was marked. Try again."))
      .finally(() => setMarking(false));
  };

  // Earlier feedback on this part from the same kind of attempt (an exam review never shows practice feedback).
  const earlierFeedback: readonly AnswerFeedback[] = session.marking
    ? assistantStore.feedbackFor(session.marking.question.id, session.marking.part.id).filter((entry) => entry.ref.assessment === (session.marking?.assessment ?? "topic-practice"))
    : [];
  const lastIndex = messages.length - 1;
  const lastMessage = messages[lastIndex];

  return (
    <>
      <header className="asst__head">
        {variant === "sheet" ? (
          <button type="button" ref={backRef} className="asst__back" data-asst-start onClick={onClose}>
            <ArrowLeft width={20} height={20} strokeWidth={2} aria-hidden="true" />
            <span>{session.backLabel}</span>
          </button>
        ) : null}
        <div className="asst__title">
          <h2 id={titleId}>Study assistant</h2>
          <span className="tag tag--amber">Prototype</span>
        </div>
        <div className="asst__actions">
          <button type="button" className="asst__ibtn" aria-label="New conversation" title="New conversation" aria-disabled={empty || undefined} onClick={reset}>
            <SquarePen width={18} height={18} strokeWidth={2} aria-hidden="true" />
          </button>
          {variant === "panel" && onToggleWide ? (
            <button type="button" className="asst__ibtn" aria-label={wide ? "Make narrower" : "Expand"} title={wide ? "Make narrower" : "Expand"} aria-pressed={Boolean(wide)} onClick={onToggleWide}>
              {wide ? <Minimize2 width={18} height={18} strokeWidth={2} aria-hidden="true" /> : <Maximize2 width={18} height={18} strokeWidth={2} aria-hidden="true" />}
            </button>
          ) : null}
          <Menu
            trigger={
              <button type="button" className="asst__ibtn" aria-label="More assistant options" title="More" onPointerEnter={() => void loadInfo()} onFocus={() => void loadInfo()}>
                <Ellipsis width={18} height={18} strokeWidth={2} aria-hidden="true" />
              </button>
            }
          >
            <MenuItem
              onClick={() => {
                // "Back" from the Pro page returns to this page, as it is now.
                setFrom(`${window.location.pathname}${window.location.search}`);
                setInfo(true);
              }}
            >
              About the study assistant
            </MenuItem>
            <MenuSeparator />
            <MenuItem
              onClick={() => {
                assistantStore.clearAll();
                setMarkOpen(true);
              }}
            >
              Clear all conversations
            </MenuItem>
          </Menu>
          {variant === "panel" ? (
            <button type="button" className="asst__ibtn" aria-label="Close study assistant" title="Close" onClick={onClose}>
              <X width={18} height={18} strokeWidth={2} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </header>

      <div className="asst__ctx">
        <p>
          <span className="asst__kind">{CONTEXT_KIND_LABELS[context.kind]}</span>
          <span className="sr-only">: </span>
          <b>{context.title}</b>
          {context.detail ? <span className="asst__detail">{context.detail}</span> : null}
        </p>
        {session.scope && open ? (
          <button type="button" className="asst__scope" onClick={session.scope.run}>
            {session.scope.label}
          </button>
        ) : null}
        {access.status === "open" && access.ending ? <p className="asst__ending">Your sample {STUDENT_PLAN} ends soon.</p> : null}
        {session.picker && open ? (
          <div className="asst__picker">
            <Select
              className="fsel"
              data-set={picked ? "" : undefined}
              aria-label={session.picker.label}
              value={picked ?? ""}
              options={[...(picked ? [] : [{ value: "", label: "Choose…" }]), ...session.picker.options]}
              onValueChange={(value) => {
                if (!value) return;
                setPick({ from: pickerValue, value });
                session.picker?.onChange?.(value);
              }}
            >
              <span className="fsel__k" aria-hidden="true">
                {session.picker.label}
              </span>
              <span className="fsel__v">{session.picker.options.find((option) => option.value === picked)?.label ?? "Choose…"}</span>
              <ChevronDown className="fsel__chev" width={16} height={16} strokeWidth={2} aria-hidden="true" />
            </Select>
          </div>
        ) : null}
        <p className="sr-only" role="status">
          {switched ? `Now helping with ${switched}.` : ""}
        </p>
        {switched && !empty ? (
          <p className="asst__switched">Switched to {switched}. Each one keeps its own conversation.</p>
        ) : null}
      </div>

      <div className="asst__scroll" ref={logRef} onScroll={(event) => savedScroll.set(key, event.currentTarget.scrollTop)}>
        {process.env.PC_FIXTURES !== "1" ? (
          <div className="asst__state" role="status">
            <p className="asst__empty-h">The study assistant isn&rsquo;t connected yet</p>
            <p>
              It can&rsquo;t answer questions or give feedback on answers in this version. Your notes, papers, MCQ explanations
              and self-marking work as usual.
            </p>
          </div>
        ) : access.status === "checking" ? (
          <div className="asst__skeleton" role="status">
            <span className="sr-only">Checking access</span>
            <i aria-hidden="true" />
            <i aria-hidden="true" />
          </div>
        ) : access.status === "locked" ? (
          <Locked reason={access.reason} course={context.kind === "course-lesson"} />
        ) : preview === "unavailable" ? (
          <div className="asst__state" role="status">
            <p className="asst__empty-h">The study assistant isn&rsquo;t available right now</p>
            <p>Your notes, papers, explanations and self-marking work as usual. Try the assistant again later.</p>
          </div>
        ) : preview === "limit" ? (
          <div className="asst__state" role="status">
            <p className="asst__empty-h">Usage limit reached (future state)</p>
            <p>A real assistant may have a fair-use limit, shown here with when it resets. No limit is set in this prototype.</p>
          </div>
        ) : (
          <>
            {empty ? (
              <div className="asst__empty">
                <MessagesSquare className="asst__empty-ic" width={28} height={28} strokeWidth={1.7} aria-hidden="true" />
                <p className="asst__empty-h">Ask about {session.subject}</p>
                <p>A design prototype: replies are written in advance or taken from the sample notes and mark schemes, not generated by AI. Nothing you type leaves this tab.</p>
                {context.limitation ? <p className="asst__limit">{context.limitation}</p> : null}
                <FollowUps ids={session.offered} onAsk={askAction} label="Suggested" />
              </div>
            ) : null}

            <div className="asst__log" role="log" aria-live="polite" aria-label="Conversation" hidden={empty}>
              {messages.map((message, index) => {
                const latest = index === lastIndex;
                if (message.role === "student") {
                  return (
                    <div key={message.id} className="asst__msg asst__msg--you">
                      <span className="sr-only">You: </span>
                      <p>{message.text}</p>
                    </div>
                  );
                }
                if (message.role === "notice") {
                  return (
                    <div key={message.id} className="asst__notice" data-tone={message.tone}>
                      <p>{message.text}</p>
                      {latest && message.suggestions?.length ? <FollowUps ids={message.suggestions.filter((id) => session.offered.includes(id))} onAsk={askAction} /> : null}
                      {message.links?.length ? <LinkList links={message.links} /> : null}
                      {latest && message.tone === "cancelled" ? (
                        <button type="button" className="btn btn--outline btn--sm" onClick={() => assistantStore.retry(key, respond)}>
                          <RotateCcw width={16} height={16} strokeWidth={2} aria-hidden="true" />
                          Ask again
                        </button>
                      ) : null}
                    </div>
                  );
                }
                const rate = (value: "helpful" | "not-helpful" | null) => assistantStore.rate(key, message.id, value);
                const report = (reason: string) => assistantStore.report(key, message.id, reason);
                if (message.role === "feedback") {
                  return (
                    <FeedbackView
                      key={message.id}
                      feedback={message.feedback}
                      session={session}
                      latest={latest}
                      rated={rated[message.id]}
                      reported={reported[message.id]}
                      onRate={rate}
                      onReport={report}
                      versions={earlierFeedback}
                    />
                  );
                }
                return (
                  <AssistantMessage
                    key={message.id}
                    reply={message.reply}
                    session={session}
                    latest={latest}
                    busy={busy}
                    rated={rated[message.id]}
                    reported={reported[message.id]}
                    onAsk={askAction}
                    onRequest={ask}
                    onRate={rate}
                    onReport={report}
                  />
                );
              })}
              {pending?.kind === "loading" ? (
                <div className="asst__pending">
                  <p role="status">
                    <span className="asst__dots" aria-hidden="true">
                      <i />
                      <i />
                      <i />
                    </span>
                    Preparing a sample reply…
                  </p>
                  <button type="button" className="btn btn--outline btn--sm" onClick={() => assistantStore.stop(key)}>
                    <Square width={14} height={14} strokeWidth={2} aria-hidden="true" />
                    Stop
                  </button>
                </div>
              ) : null}
              {marking ? (
                <p className="asst__pending" role="status">
                  Preparing sample feedback…
                </p>
              ) : null}
            </div>
            {pending?.kind === "error" ? (
              <div className="asst__error" role="alert">
                <p>The sample reply didn&rsquo;t load. Your question is kept.</p>
                <button
                  type="button"
                  className="btn btn--outline btn--sm"
                  onClick={() => {
                    assistantStore.retry(key, respond);
                    inputRef.current?.focus({ preventScroll: true });
                  }}
                >
                  <RotateCcw width={16} height={16} strokeWidth={2} aria-hidden="true" />
                  Retry
                </button>
              </div>
            ) : null}

            {session.marking && (empty || markOpen) ? (
              <MarkingStart marking={session.marking} earlier={earlierFeedback} busy={busy} onMark={mark} />
            ) : session.marking && lastMessage?.role === "feedback" && !busy ? (
              <button type="button" className="btn btn--outline btn--sm asst__again" onClick={() => setMarkOpen(true)}>
                Get feedback on another answer
              </button>
            ) : null}
          </>
        )}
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
          placeholder={open ? `Ask about ${session.subject}` : process.env.PC_FIXTURES === "1" ? "The assistant isn't available" : "The assistant isn't connected yet"}
          aria-describedby={noteId}
          disabled={!open}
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
        {process.env.PC_FIXTURES === "1" ? (
          <Menu
            side="top"
            trigger={
              <button type="button" className="asst__qa">
                <FlaskConical width={14} height={14} strokeWidth={2} aria-hidden="true" />
                Preview states (dev only)
              </button>
            }
          >
            <MenuRadioGroup label="Next reply" value={preview} onValueChange={(value) => assistantStore.setPreview(value)} options={AVAILABILITY_PREVIEWS} />
          </Menu>
        ) : null}
      </div>

      {from !== null ? (
        <FeatureInfoDialog open={info} onOpenChange={setInfo} target={{ benefit: "ai-study-tools" }} from={from} closeLabel="Back to studying" hideSample wording="plan" />
      ) : null}
    </>
  );
}

/** Guests, Free students and ended passes: what the assistant is, and one way on. Never a pop-up. */
function Locked({ reason, course }: { reason: "guest" | "free" | "expired"; course: boolean }) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const here = `${pathname}${search ? `?${search}` : ""}`;
  return (
    <div className="asst__state asst__locked">
      <Lock className="asst__empty-ic" width={24} height={24} strokeWidth={1.8} aria-hidden="true" />
      <p className="asst__empty-h">
        {reason === "expired" ? `Your sample ${STUDENT_PLAN} has ended` : `The study assistant is part of ${planPhrase("study-assistant")}`}
      </p>
      <p>
        {reason === "expired"
          ? "Choose a plan to use the assistant again. Notes, papers, MCQ explanations and self-marking stay free."
          : "It explains notes, gives step-by-step hints and shows answer feedback. Notes, papers, MCQ explanations and self-marking stay free."}
      </p>
      {course ? <p>Buying a course gives you its lessons, not the assistant, which comes with a {STUDENT_PLAN}.</p> : null}
      <div className="asst__acts">
        {reason === "guest" ? (
          <Link className="btn btn--primary btn--sm" href={routes.signIn(here)}>
            Sign in
          </Link>
        ) : null}
        <Link className={`btn btn--sm ${reason === "guest" ? "btn--outline" : "btn--primary"}`} href={planCta("study-assistant").href}>
          {planCta("study-assistant").label}
        </Link>
      </div>
    </div>
  );
}
