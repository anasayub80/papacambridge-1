"use client";

import { useEffect, useState } from "react";

/**
 * Unsaved-change protection for admin forms (Phase 1C.1D). While `dirty`:
 * - leaving or reloading the page asks the browser's own question (beforeunload);
 * - a click on a link to another page of this site is held, and `blocked` names it, so the form
 *   can ask in its own dialog; `leave` follows the link, `stay` keeps editing.
 * Closing a panel or dialog that holds the form is the caller's to ask about.
 */
export function useUnsavedChanges(dirty: boolean, navigate: (href: string) => void): { blocked: string | null; leave: () => void; stay: () => void } {
  const [blocked, setBlocked] = useState<string | null>(null);

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      // Older browsers need a value to show their prompt.
      event.returnValue = "";
    };
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin || (url.pathname === window.location.pathname && url.search === window.location.search)) return;
      event.preventDefault();
      event.stopPropagation();
      setBlocked(`${url.pathname}${url.search}${url.hash}`);
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty]);

  return {
    blocked,
    leave: () => {
      const href = blocked;
      setBlocked(null);
      if (href) navigate(href);
    },
    stay: () => setBlocked(null),
  };
}
