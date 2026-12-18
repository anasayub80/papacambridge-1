/**
 * Mirror filter state into the address bar without a navigation, so refresh, back and shared
 * links keep a search. Next.js syncs `history.replaceState` with its router (pass `null` state so
 * Next.js copies its own). Calls are debounced: browsers throttle rapid history updates.
 */
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

let pending: ReturnType<typeof setTimeout> | null = null;
let queued: Record<string, string | null | undefined> = {};
/** Queries written here that the page has not seen yet: its own state coming back, not a link. */
const mirrored = new Set<string>();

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
      mirrored.add(url.searchParams.toString());
    } catch {
      // Throttled by the browser: the in-page state is still correct.
    }
  }, delayMs);
}

/**
 * A number that changes when a link, the header menus or Back and Forward give this page another
 * query, and not when `replaceSearchParams` mirrors the page's own filters there. A list that reads
 * its filters from the URL once, when it mounts, is keyed with it, so a menu link to the same page
 * with another category shows that category straight away instead of only after a refresh.
 */
export function useSearchNavigationKey(): number {
  const search = useSearchParams().toString();
  const [state, setState] = useState({ search, key: 0 });
  if (state.search !== search) {
    setState({ search, key: mirrored.has(search) ? state.key : state.key + 1 });
  }
  useEffect(() => {
    // Seen: whatever was mirrored before this query can no longer arrive as our own.
    mirrored.clear();
  }, [search]);
  useEffect(() => {
    if (state.key === 0) return;
    // Another query arrived while an update of the old filters waited: drop it, or it would write
    // the old filters over the new address.
    if (pending) clearTimeout(pending);
    pending = null;
    queued = {};
  }, [state.key]);
  return state.key;
}
