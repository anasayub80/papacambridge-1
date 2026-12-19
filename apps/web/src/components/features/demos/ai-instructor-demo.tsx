"use client";

import "@/app/features/demos/ai-instructor.css";
import { useMedia } from "@/components/mcq/solver/use-solver-env";
import type { AiInstructorDemoSetup, CallSpeaker } from "@/data/features/ai-instructor-demo";
import { Captions, CaptionsOff, Check, Mic, MicOff, Pause, Phone, PhoneOff, Play, RotateCcw, SkipForward } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

/*
 * The AI Instructor 24/7 Calling page's DESIGN PREVIEW (owner brief, 19 Dec 2026, Phase 5). No calling
 * interface is built or approved, so this is a proposed call window, labelled as one: start a sample
 * call, and a short guided lesson written in advance plays as captions, one line at a time, with its
 * steps beside it. Mute and captions only change what the window shows; End call shows what the
 * lesson covered. It never plays sound, asks for the microphone or camera, records, stores or sends
 * anything: the call lives in this component's state only. Built from the site's own pieces (the
 * player's light-on-dark stage and caption style, `.btn`, `.tag`); no single-letter shortcuts. With
 * reduced motion the captions never move on by themselves: Next moves them.
 */

type Phase = "ready" | "live" | "ended";
type Focus = "start" | "controls" | "summary";

/** How long a caption stays before the next one, by its length (an unhurried reading pace). */
const captionMs = (text: string): number => Math.min(8000, Math.max(3500, 1200 + text.split(/\s+/).length * 330));

/** "01:05" */
const clock = (seconds: number): string => `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

const SPEAKER: Readonly<Record<CallSpeaker, string>> = { instructor: "Instructor", student: "You" };

/** Level bars beside whoever is speaking: decoration only (the caption names the speaker). */
function Voice({ on, small = false }: { on: boolean; small?: boolean }) {
  return (
    <span className={`fl-call__voice${small ? " fl-call__voice--sm" : ""}`} data-on={on || undefined} aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}

export default function AiInstructorDemo({ setup }: { setup: AiInstructorDemoSetup }) {
  const reducedMotion = useMedia("(prefers-reduced-motion: reduce)");
  const [phase, setPhase] = useState<Phase>("ready");
  const [line, setLine] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [muted, setMuted] = useState(false);
  const [captions, setCaptions] = useState(true);
  const [paused, setPaused] = useState(false);
  /** The current line is being "spoken": its caption's time has not run out yet. */
  const [talking, setTalking] = useState(false);
  /** Where focus goes after the next render, when the control that moved it disappears. */
  const pendingFocus = useRef<Focus | null>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  const muteRef = useRef<HTMLButtonElement>(null);
  const summaryRef = useRef<HTMLHeadingElement>(null);
  const stepsId = useId();

  const lines = setup.lines;
  const last = lines.length - 1;
  const current = lines[line]!;
  const live = phase === "live";
  const playing = live && talking && !paused;

  // The call's clock: whole seconds since Start, while the call is on.
  useEffect(() => {
    if (!live) return;
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [live]);

  // A line is spoken for its caption's time. Then the next one follows by itself, unless the viewer
  // prefers reduced motion (Next moves on) or it was the last line; Pause holds the line.
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      if (reducedMotion || line === last) setTalking(false);
      else setLine(line + 1);
    }, captionMs(current.text));
    return () => clearTimeout(timer);
  }, [playing, reducedMotion, line, last, current.text]);

  // Focus follows the window's state when the control that moved it disappears.
  useEffect(() => {
    const want = pendingFocus.current;
    if (!want) return;
    pendingFocus.current = null;
    (want === "start" ? startRef.current : want === "controls" ? muteRef.current : summaryRef.current)?.focus();
  });

  const start = () => {
    setLine(0);
    setSeconds(0);
    setMuted(false);
    setCaptions(true);
    setPaused(false);
    setTalking(true);
    setPhase("live");
    pendingFocus.current = "controls";
  };

  const end = () => {
    setPhase("ended");
    pendingFocus.current = "summary";
  };

  /** Back to the start; focus goes to "Start sample call" when the button pressed goes away. */
  const reset = (moveFocus: boolean) => {
    setPhase("ready");
    setLine(0);
    setSeconds(0);
    setMuted(false);
    setCaptions(true);
    setPaused(false);
    setTalking(false);
    if (moveFocus) pendingFocus.current = "start";
  };

  const next = () => {
    if (line === last) return;
    setLine(line + 1);
    setTalking(true);
  };

  const instructorSpeaking = playing && current.speaker === "instructor";
  const youSpeaking = playing && current.speaker === "student";
  const reached = phase === "ended" ? (line === last ? lines.length : line + 1) : 0;

  return (
    <div className="fl-call" data-phase={phase}>
      <div className="fl-call__bar">
        <p className="fl-call__title">
          <span>{setup.title}</span>
          <small>{setup.detail}</small>
        </p>
        <span className="tag tag--amber">Design preview</span>
        <button type="button" className="btn btn--sm btn--neutral fl-call__reset" onClick={() => reset(false)}>
          <RotateCcw width={16} height={16} strokeWidth={2} aria-hidden="true" />
          Start again
        </button>
      </div>

      <div className="fl-call__body">
        <div className="fl-call__main">
          <div className="fl-call__stage">
            {phase === "ready" ? (
              <div className="fl-call__card">
                <p className="fl-call__k">AI instructor</p>
                <h3 className="fl-call__h">Guided lesson: {setup.topic}</h3>
                <p className="fl-call__p">A scripted sample call. No sound plays, and your microphone is never used.</p>
                <button type="button" ref={startRef} className="btn fl-call__go" onClick={start}>
                  <Phone width={18} height={18} strokeWidth={2} aria-hidden="true" />
                  Start sample call
                </button>
              </div>
            ) : phase === "live" ? (
              <>
                <div className="fl-call__status">
                  <span className="fl-call__on">
                    <i aria-hidden="true" />
                    On call
                  </span>
                  <span className="fl-call__you" data-speaking={youSpeaking || undefined}>
                    {muted ? (
                      <MicOff width={16} height={16} strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <Mic width={16} height={16} strokeWidth={2} aria-hidden="true" />
                    )}
                    <span>{muted ? "You · Muted" : "You"}</span>
                    <Voice on={youSpeaking && !muted} small />
                  </span>
                </div>
                <div className="fl-call__who">
                  <Voice on={instructorSpeaking} />
                  <p className="fl-call__name">AI instructor</p>
                  <p className="fl-call__state">{paused ? "Paused" : instructorSpeaking ? "Speaking" : "Listening"}</p>
                </div>
                <div className="fl-call__cc" aria-live="polite">
                  {captions ? (
                    <p key={line} className="fl-call__line">
                      <span className="fl-call__who-k">{SPEAKER[current.speaker]}</span> {current.text}
                    </p>
                  ) : (
                    <p className="fl-call__off">Captions off</p>
                  )}
                </div>
              </>
            ) : (
              <div className="fl-call__card fl-call__card--end">
                <p className="fl-call__k">
                  Call ended · <span className="fl-call__tnum">{clock(seconds)}</span>
                </p>
                <h3 className="fl-call__h" ref={summaryRef} tabIndex={-1}>
                  What this sample lesson covers
                </h3>
                <ul className="fl-call__covered">
                  {setup.covered.map((item) => (
                    <li key={item}>
                      <Check width={18} height={18} strokeWidth={2.2} aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <p className="fl-call__p">
                  {reached < lines.length ? `You ended at step ${reached} of ${lines.length}. ` : ""}Nothing was recorded or sent.
                </p>
                <button type="button" className="btn fl-call__go" onClick={() => reset(true)}>
                  <RotateCcw width={18} height={18} strokeWidth={2} aria-hidden="true" />
                  Start again
                </button>
              </div>
            )}
          </div>

          {live ? (
            <div className="fl-call__ctrls" role="group" aria-label="Call controls">
              <p className="fl-call__clock">
                <span className="sr-only">Call time </span>
                <span className="fl-call__tnum">{clock(seconds)}</span>
              </p>
              <div className="fl-call__btns">
                <button type="button" ref={muteRef} className="fl-call__btn" aria-pressed={muted} onClick={() => setMuted(!muted)}>
                  <span className="fl-call__ic">
                    {muted ? <MicOff width={20} height={20} strokeWidth={2} aria-hidden="true" /> : <Mic width={20} height={20} strokeWidth={2} aria-hidden="true" />}
                  </span>
                  Mute
                </button>
                <button type="button" className="fl-call__btn" aria-pressed={captions} onClick={() => setCaptions(!captions)}>
                  <span className="fl-call__ic">
                    {captions ? (
                      <Captions width={20} height={20} strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <CaptionsOff width={20} height={20} strokeWidth={2} aria-hidden="true" />
                    )}
                  </span>
                  Captions
                </button>
                <button type="button" className="fl-call__btn fl-call__btn--end" onClick={end}>
                  <span className="fl-call__ic">
                    <PhoneOff width={20} height={20} strokeWidth={2} aria-hidden="true" />
                  </span>
                  End call
                </button>
              </div>
            </div>
          ) : null}
        </div>

        <aside className="fl-call__side" aria-labelledby={stepsId}>
          <div className="fl-call__side-head">
            <h3 id={stepsId} className="fl-call__side-h">
              Lesson steps
            </h3>
            <p className="fl-call__count">
              {phase === "ready" ? `${lines.length} steps` : phase === "ended" ? (reached === lines.length ? "Complete" : `Ended at ${reached} of ${lines.length}`) : `Step ${line + 1} of ${lines.length}`}
            </p>
          </div>
          <span className="fl-call__seg" aria-hidden="true">
            {lines.map((item, index) => (
              <i key={index} data-on={(live && index <= line) || index < reached || undefined} />
            ))}
          </span>
          <ol className="fl-call__steps">
            {lines.map((item, index) => {
              const state = live ? (index < line ? "done" : index === line ? "now" : "next") : index < reached ? "done" : "next";
              return (
                <li key={index} data-state={state} aria-current={state === "now" ? "step" : undefined}>
                  <span className="fl-call__n" aria-hidden="true">
                    {state === "done" ? <Check width={14} height={14} strokeWidth={2.6} /> : index + 1}
                  </span>
                  <span className="fl-call__st">
                    <span>{item.step}</span>
                    <small>{SPEAKER[item.speaker]}</small>
                  </span>
                  {state === "done" ? <span className="sr-only">, done</span> : null}
                </li>
              );
            })}
          </ol>
          {live ? (
            <div className="fl-call__play">
              {reducedMotion ? null : (
                <button type="button" className="btn btn--sm btn--neutral" aria-disabled={line === last && !talking} onClick={() => (line < last || talking) && setPaused(!paused)}>
                  {paused ? (
                    <Play width={16} height={16} strokeWidth={2} aria-hidden="true" />
                  ) : (
                    <Pause width={16} height={16} strokeWidth={2} aria-hidden="true" />
                  )}
                  {paused ? "Resume" : "Pause"}
                </button>
              )}
              <button type="button" className="btn btn--sm btn--neutral" aria-disabled={line === last} onClick={next}>
                Next
                <SkipForward width={16} height={16} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          ) : null}
          {live && line === last ? <p className="fl-call__hint">That’s the whole sample lesson. End the call to see its summary.</p> : null}
          {phase === "ready" ? <p className="fl-call__hint">Start the call to begin. Each step’s captions appear in the call window.</p> : null}
        </aside>
      </div>
    </div>
  );
}
