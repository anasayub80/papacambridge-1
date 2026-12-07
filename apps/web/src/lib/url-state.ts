/**
 * Mirror filter state into the address bar without a navigation, so refresh, back and shared
 * links keep a search. Next.js syncs `history.replaceState` with its router (pass `null` state so
 * Next.js copies its own). Calls are debounced: browsers throttle rapid history updates.
 */
let pending: ReturnType<typeof setTimeout> | null = null;
let queued: Record<string, string | null | undefined> = {};

export function replaceSearchParams(
  updates: Record<string, string | null | undefined>,
  delayMs = 250,
) {
  if (typeof window === "undefined") return;
  // Merge with updates still waiting, so a quick change of two filters keeps both.
  queued = { ...queued, ...updates };
  const pathname = window.location.pathname;
  if (pending) clearTimeout(pending);
  pending = setTimeout(() => {
    pending = null;
    const next = queued;
    queued = {};
    // The student followed a link before the update ran: never rewrite the new page's URL.
    if (window.location.pathname !== pathname) return;
    const url = new URL(window.location.href);
    for (const [key, value] of Object.entries(next)) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    if (url.href === window.location.href) return;
    try {
      window.history.replaceState(null, "", url);
    } catch {
      // Throttled by the browser: the in-page state is still correct.
    }
  }, delayMs);
}
