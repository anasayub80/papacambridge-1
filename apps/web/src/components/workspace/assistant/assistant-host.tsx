"use client";

import { MessagesSquare } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useSyncExternalStore, type KeyboardEvent } from "react";
import type { AssistRequest } from "@/lib/assistant/reply";
import { AssistantSheet, Conversation, loadAssistantBody, type AssistantMode } from "./assistant-panel";
import { assistantUi, useAssistantUi, type AssistSession } from "./assistant-session";

/*
 * The study assistant outside the reader (Phase 1B.7): the topic workspace, topic practice, the
 * MCQ solver and the course player. One per page. It never opens by itself: an "Ask" button
 * (`AssistantLauncher`, or `openAssistant` from a surface action) opens it, optionally with a
 * request to run. Wide screens dock it at the right edge and the page gives up its width; narrower
 * ones lay it over the right of the page (non-modal, Escape closes); phones get a full-screen sheet.
 * With no session (an exam in progress), nothing renders and an open panel closes.
 */

export const ASSISTANT_HOST_ID = "study-assistant";
const PHONE = "(max-width: 720px)";
const DOCKS = "(min-width: 1280px)";

function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (callback) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", callback);
      return () => list.removeEventListener("change", callback);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Opens the page's assistant; with a request, runs it once the assistant shows that context. */
export function openAssistant(key?: string, request?: AssistRequest) {
  void loadAssistantBody();
  assistantUi.open(key && request ? { key, request } : undefined);
}

export function AssistantLauncher({ label = "Ask the assistant", small, className = "" }: { label?: string; small?: boolean; className?: string }) {
  const { open } = useAssistantUi();
  return (
    <button
      type="button"
      className={`asst-launch${small ? " asst-launch--sm" : ""} ${className}`.trim()}
      aria-expanded={open}
      aria-controls={open ? ASSISTANT_HOST_ID : undefined}
      onPointerEnter={() => void loadAssistantBody()}
      onFocus={() => void loadAssistantBody()}
      onClick={() => (open ? assistantUi.close() : openAssistant())}
    >
      <MessagesSquare width={18} height={18} strokeWidth={2} aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}

export function AssistantHost({ session }: { session: AssistSession | null }) {
  const { open, wide, opened } = useAssistantUi();
  const phone = useMedia(PHONE);
  const docks = useMedia(DOCKS);
  const mode: AssistantMode = phone ? "sheet" : docks ? "dock" : "overlay";
  const opener = useRef<HTMLElement | null>(null);
  const titleId = `${ASSISTANT_HOST_ID}-title`;
  const shown = open && session !== null;

  // Remember what opened it, to return focus there on close.
  useLayoutEffect(() => {
    if (opened > 0) opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }, [opened]);

  // No session (an exam started, the page changed what it shows): close.
  useEffect(() => {
    if (open && !session) assistantUi.close();
  }, [open, session]);

  // Closed when the page goes away, so the next page starts with it closed.
  useEffect(() => () => assistantUi.close(), []);

  // Docked: the page gives up the panel's width.
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (shown && mode === "dock") root.setAttribute("data-asst-dock", wide ? "wide" : "");
    else root.removeAttribute("data-asst-dock");
    return () => root.removeAttribute("data-asst-dock");
  }, [shown, mode, wide]);

  const close = () => {
    assistantUi.close();
    const target = opener.current;
    if (mode !== "sheet" && target?.isConnected) requestAnimationFrame(() => target.focus({ preventScroll: true }));
  };

  if (!session) return null;
  if (mode === "sheet") return <AssistantSheet id={ASSISTANT_HOST_ID} open={open} session={session} onClose={close} titleId={titleId} />;
  if (!open) return null;

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const target = event.target as HTMLElement;
    if (event.key !== "Escape" || event.defaultPrevented || !event.currentTarget.contains(target)) return;
    if (target.closest("[aria-expanded='true']")) return;
    event.preventDefault();
    event.stopPropagation();
    close();
  };

  return (
    <aside id={ASSISTANT_HOST_ID} className="asst asst--fixed" data-mode={mode} data-wide={wide || undefined} aria-labelledby={titleId} onKeyDown={onKeyDown}>
      <Conversation session={session} variant="panel" onClose={close} titleId={titleId} wide={wide} onToggleWide={() => assistantUi.setWide(!wide)} />
    </aside>
  );
}
