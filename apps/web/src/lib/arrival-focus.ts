import { useEffect, useRef } from "react";

/**
 * Moves focus to a page's heading once it is on screen, if nothing else holds focus (QA-21). After a
 * client-side route change the browser leaves focus on <body>, so a keyboard or screen-reader user
 * would carry on from the top of the document instead of from the new page. It runs once per mount,
 * when `ready` is first true, and never takes focus from a control the student is using.
 *
 * The heading needs `tabIndex={-1}`, and its stylesheet hides the ring (it is not a control), as on
 * the account screens.
 */
export function useArrivalFocus(id: string, ready = true): void {
  const done = useRef(false);
  useEffect(() => {
    if (!ready || done.current) return;
    done.current = true;
    const active = document.activeElement;
    if (active && active !== document.body) return;
    document.getElementById(id)?.focus({ preventScroll: true });
  }, [id, ready]);
}
