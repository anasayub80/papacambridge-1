"use client";

import { ThemeToggle } from "@/components/header/theme-toggle";
import { routes } from "@/lib/routes";
import { BrandMark } from "@papacambridge/ui";
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

/*
 * The account screens' frame (sign in, sign up, recovery, verification), adapted from the reference
 * account app's sign-in card: a full-height page with the theme toggle at the top right, one wide
 * card (logo top left, the step's title beside its form; one centred column on smaller screens)
 * and a minimal footer. It lives in the `(auth)` layout, so the logo, the card and the footer stay
 * mounted while steps and even account routes change; only a step's title and form move in.
 */

/** How long the progress bar keeps running once a step has arrived. */
const BAR_LINGER_MS = 350;

interface Busy {
  readonly loading: boolean;
  /** What is happening while loading ("Signing in…"), for screen readers. */
  readonly status?: string;
}

const FrameContext = createContext<((busy: Busy) => void) | null>(null);

/** Wraps `children` in a box whose height follows theirs with a transition (the card growing to fit a new step). */
function AutoHeight({ children }: { children: ReactNode }) {
  const inner = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  useEffect(() => {
    const element = inner.current;
    if (!element || typeof ResizeObserver !== "function") return;
    const observer = new ResizeObserver(() => setHeight(element.offsetHeight));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <div className="au__height" style={height === null ? undefined : { height }}>
      <div ref={inner}>{children}</div>
    </div>
  );
}

function AuthFooter({ inert }: { inert: boolean }) {
  return (
    <footer className="au__foot" inert={inert || undefined}>
      <span className="au__foot-id">
        <Link href="/" aria-label="PapaCambridge home" className="au__foot-brand">
          <BrandMark />
        </Link>
        <span>Prototype · nothing you enter here is sent or stored</span>
      </span>
      <nav aria-label="Help and policies" className="au__foot-nav">
        <Link href={routes.help()}>Help</Link>
        <Link href={routes.legal("privacy")}>Privacy (draft)</Link>
        <Link href={routes.legal("terms")}>Terms (draft)</Link>
      </nav>
    </footer>
  );
}

/**
 * The frame. While a step is `loading` (a demo request in progress, never a pause for show) a bar
 * runs along the card's top edge, the page is washed out and inert, and the status is read out
 * from a live region outside the inert part; the bar lingers a moment after.
 */
export function AuthFrame({ children }: { children: ReactNode }) {
  const [busy, setBusyState] = useState<Busy>({ loading: false });
  const setBusy = useCallback((next: Busy) => {
    setBusyState((current) => (current.loading === next.loading && current.status === next.status ? current : next));
  }, []);
  const loading = busy.loading;
  // When loading stops, the bar finishes its run for a moment before it goes (adjusted while rendering).
  const [wasLoading, setWasLoading] = useState(false);
  const [leaving, setLeaving] = useState(false);
  if (loading !== wasLoading) {
    setWasLoading(loading);
    setLeaving(!loading);
  }
  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => setLeaving(false), BAR_LINGER_MS);
    return () => window.clearTimeout(timer);
  }, [leaving]);
  const bar = loading ? "on" : leaving ? "leaving" : "off";
  return (
    <FrameContext.Provider value={setBusy}>
      <div className="au">
        <div className="au__top" inert={loading || undefined}>
          <ThemeToggle />
        </div>
        <main id="main-content" className="au__main" inert={loading || undefined}>
          <div className="au__card" aria-busy={loading || undefined}>
            {bar !== "off" ? <div className={`au__bar${bar === "leaving" ? " is-out" : ""}`} aria-hidden="true" /> : null}
            <AutoHeight>
              <div className="au__grid">
                <Link href="/" aria-label="PapaCambridge home" className="au__brand">
                  <BrandMark />
                </Link>
                {children}
              </div>
            </AutoHeight>
          </div>
        </main>
        <AuthFooter inert={loading} />
        <p role="status" className="sr-only">
          {loading ? (busy.status ?? "Loading…") : ""}
        </p>
        {loading ? <div className="au__veil" aria-hidden="true" /> : null}
      </div>
    </FrameContext.Provider>
  );
}

export interface AuthStepProps {
  /** Which step this is: a new value replays the arrival of the title and form. */
  step: string;
  title: string;
  subtitle?: ReactNode;
  /** "Step 2 of 3" (sign-up). */
  progress?: string;
  direction?: "forward" | "back";
  loading?: boolean;
  status?: string;
  children?: ReactNode;
}

/**
 * One step of an account flow: its title (left column) and its form (right column). A flow renders
 * one `AuthStep` for all its steps, so React keeps it and only the keyed title and form remount:
 * they arrive from the right going on and from the left going `back`, while the card eases to the
 * new height. When a new step puts focus nowhere (no field asks for it), focus moves to its title.
 */
export function AuthStep({ step, title, subtitle, progress, direction = "forward", loading = false, status, children }: AuthStepProps) {
  const setBusy = useContext(FrameContext);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const firstStep = useRef(true);

  useEffect(() => {
    document.title = `${title} · PapaCambridge`;
  }, [title]);
  useEffect(() => {
    setBusy?.({ loading, status });
  }, [setBusy, loading, status]);
  useEffect(() => () => setBusy?.({ loading: false }), [setBusy]);
  useEffect(() => {
    if (firstStep.current) {
      firstStep.current = false;
      return;
    }
    const frame = requestAnimationFrame(() => {
      const active = document.activeElement;
      const inside = active && (bodyRef.current?.contains(active) || titleRef.current?.contains(active));
      if (!inside) titleRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [step]);

  const enter = direction === "back" ? "au-in-back" : "au-in";
  return (
    <>
      <div key={`lead-${step}`} className={`au__lead ${enter}`}>
        {progress ? <p className="au__steps">{progress}</p> : null}
        <h1 className="au__title" ref={titleRef} tabIndex={-1}>
          {title}
        </h1>
        {subtitle ? <div className="au__sub">{subtitle}</div> : null}
      </div>
      <div key={`body-${step}`} ref={bodyRef} className={`au__body ${enter}`}>
        {children}
      </div>
    </>
  );
}
