"use client";

import { ModalDialog } from "@papacambridge/ui";
import { ArrowLeft, RotateCcw, X } from "lucide-react";
import { Component, lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { AssistSession } from "./assistant-session";

/*
 * The study assistant's frame in the reader (Phase 1A.6C). Never opens by itself. Three modes:
 *  - "dock": a column beside the document when both still have room (the panes narrow; the PDF
 *    keeps its reading position because the viewer re-anchors on resize);
 *  - "overlay": over the right of the document where width is short; non-modal, Escape closes;
 *  - "sheet": full screen on phones, as a modal dialog with Back to paper.
 * The conversation itself (assistant-body) is a separate chunk, loaded on first open (or on hover).
 */

export type AssistantMode = "dock" | "overlay" | "sheet";

/** Keep in step with --asst-w in workspace.css. */
export const ASSISTANT_WIDTH = 380;
/** Narrowest document area that stays readable beside the docked panel. */
export const MIN_DOC_SINGLE = 520;
export const MIN_DOC_SPLIT = 812;

/** Dock only when the document keeps enough width; otherwise lay the panel over it. Also used by
 *  the solution panel (1B.6), which shares the assistant's place at its own width. */
export function assistantMode({
  phone,
  bodyWidth,
  indexWidth,
  split,
  width = ASSISTANT_WIDTH,
}: {
  phone: boolean;
  bodyWidth: number;
  indexWidth: number;
  split: boolean;
  width?: number;
}): AssistantMode {
  if (phone) return "sheet";
  const room = bodyWidth - indexWidth - width;
  return room >= (split ? MIN_DOC_SPLIT : MIN_DOC_SINGLE) ? "dock" : "overlay";
}

export const loadAssistantBody = () => import("./assistant-body");
const lazyBody = () => lazy(loadAssistantBody);

interface ShellProps {
  variant: "panel" | "sheet";
  onClose: () => void;
  titleId: string;
  /** The sheet's back button ("Back to paper"). */
  backLabel?: string;
}

/** What shows while the conversation's code loads, or if it fails to. */
export function AssistantFallback({ variant, onClose, titleId, backLabel = "Back to paper", error, onRetry }: ShellProps & { error?: boolean; onRetry?: () => void }) {
  return (
    <>
      <header className="asst__head">
        {variant === "sheet" ? (
          <button type="button" className="asst__back" data-asst-start onClick={onClose}>
            <ArrowLeft width={20} height={20} strokeWidth={2} aria-hidden="true" />
            <span>{backLabel}</span>
          </button>
        ) : null}
        <div className="asst__title">
          <h2 id={titleId}>Study assistant</h2>
          <span className="tag tag--amber">Prototype</span>
        </div>
        {variant === "panel" ? (
          <div className="asst__actions">
            <button type="button" className="asst__ibtn" data-asst-start aria-label="Close study assistant" title="Close" onClick={onClose}>
              <X width={18} height={18} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </header>
      {error ? (
        <div className="asst__error asst__error--load" role="alert">
          <p>The study assistant didn&rsquo;t load. Check your connection, then try again.</p>
          <button type="button" className="btn btn--outline btn--sm" onClick={onRetry}>
            <RotateCcw width={16} height={16} strokeWidth={2} aria-hidden="true" />
            Retry
          </button>
        </div>
      ) : (
        <div className="asst__skeleton" role="status">
          <span className="sr-only">Loading the study assistant</span>
          <i aria-hidden="true" />
          <i aria-hidden="true" />
          <i aria-hidden="true" />
        </div>
      )}
    </>
  );
}

class LoadBoundary extends Component<{ fallback: (retry: () => void) => ReactNode; onRetry: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  retry = () => {
    this.setState({ failed: false });
    this.props.onRetry();
  };
  render() {
    return this.state.failed ? this.props.fallback(this.retry) : this.props.children;
  }
}

export function Conversation({
  session,
  variant,
  onClose,
  titleId,
  wide,
  onToggleWide,
}: Omit<ShellProps, "backLabel"> & { session: AssistSession; wide?: boolean; onToggleWide?: () => void }) {
  // A failed chunk stays failed inside one lazy(): Retry makes a fresh one.
  const [Body, setBody] = useState(lazyBody);
  const shell = { variant, onClose, titleId, backLabel: session.backLabel };
  return (
    <LoadBoundary onRetry={() => setBody(lazyBody)} fallback={(retry) => <AssistantFallback {...shell} error onRetry={retry} />}>
      <Suspense fallback={<AssistantFallback {...shell} />}>
        <Body session={session} variant={variant} onClose={onClose} titleId={titleId} wide={wide} onToggleWide={onToggleWide} />
      </Suspense>
    </LoadBoundary>
  );
}

export interface AssistantPanelProps {
  id: string;
  open: boolean;
  mode: AssistantMode;
  session: AssistSession;
  /** Closes the panel; the workspace returns focus to the button that opened it. */
  onClose: () => void;
  /** The series index lies over the document (narrow screens): the panel is covered and inert. */
  covered: boolean;
}

export function AssistantPanel({ id, open, mode, session, onClose, covered }: AssistantPanelProps) {
  const titleId = `${id}-title`;
  if (mode === "sheet") return <AssistantSheet id={id} open={open} session={session} onClose={onClose} titleId={titleId} />;
  if (!open) return null;

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    // Only for keys pressed in the panel itself: not in a menu or dialog opened from it (portalled),
    // nor on the button of a menu that is open (Escape closes that menu first).
    const target = event.target as HTMLElement;
    if (event.key !== "Escape" || event.defaultPrevented || !event.currentTarget.contains(target)) return;
    if (target.closest("[aria-expanded='true']")) return;
    event.preventDefault();
    event.stopPropagation();
    onClose();
  };

  return (
    <aside id={id} className="asst" data-mode={mode} aria-labelledby={titleId} inert={covered} onKeyDown={onKeyDown}>
      <Conversation session={session} variant="panel" onClose={onClose} titleId={titleId} />
    </aside>
  );
}

/**
 * Phones: a full-screen dialog. The paper stays mounted underneath, so Back to paper returns to
 * the same page and scroll position. The composer stays above the on-screen keyboard (Android
 * resizes the page itself; iOS is followed through the visual viewport).
 */
export function AssistantSheet({ id, open, session, onClose, titleId }: Omit<ShellProps, "variant" | "backLabel"> & { id: string; open: boolean; session: AssistSession }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const keyboard = useKeyboardInset(open);

  useLayoutEffect(() => {
    rootRef.current?.style.setProperty("--asst-kb", `${keyboard}px`);
  }, [keyboard]);

  return (
    <ModalDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title="Study assistant"
      hideHeader
      placement="sheet"
      initialFocus={() => rootRef.current?.querySelector<HTMLElement>("[data-asst-start]") ?? true}
    >
      <div ref={rootRef} id={id} className="asst asst--sheet" data-mode="sheet">
        <Conversation session={session} variant="sheet" onClose={onClose} titleId={titleId} />
      </div>
    </ModalDialog>
  );
}

/** How much of the layout viewport the on-screen keyboard covers (0 where the page resizes). */
export function useKeyboardInset(active: boolean): number {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!active || !viewport) return;
    const update = () => setInset(Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop)));
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
      setInset(0);
    };
  }, [active]);
  return inset;
}
