import { useMemo, useSyncExternalStore } from "react";
import { createAttempt, isAttempt, type McqAttempt, type NewAttempt } from "./attempt";
import { GUEST, useStudyOwner } from "@/lib/owner";

/*
 * MCQ attempts kept in this browser tab only (sessionStorage `pc_mcq_attempts_v1`): a refresh, Back
 * or a later visit in the same tab resumes them; closing the tab clears them. Nothing is sent
 * anywhere. Writes are debounced and flushed when the page is hidden. If storage is blocked or
 * full, attempts stay in memory for this page and the workspace says so plainly.
 *
 * A submitted attempt is never changed again (retries create new attempts). Guest attempts belong
 * to "guest" and move to a demo account only when the student chooses to add them.
 */

export const MCQ_ATTEMPTS_KEY = "pc_mcq_attempts_v1";
const MAX_ATTEMPTS = 100;
const SAVE_DELAY_MS = 300;

export type McqSaveStatus = "idle" | "saving" | "saved" | "error";

export interface McqStoreState {
  readonly attempts: readonly McqAttempt[];
  readonly status: McqSaveStatus;
}

const EMPTY: McqStoreState = { attempts: [], status: "idle" };
let state: McqStoreState | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

export function parseAttempts(raw: string | null): McqAttempt[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as { v?: unknown; attempts?: unknown };
    if (parsed?.v !== 1 || !Array.isArray(parsed.attempts)) return [];
    return parsed.attempts.filter(isAttempt).slice(0, MAX_ATTEMPTS);
  } catch {
    return [];
  }
}

function load(): McqStoreState {
  if (state) return state;
  if (typeof window === "undefined") return EMPTY;
  let attempts: McqAttempt[] = [];
  let status: McqSaveStatus = "idle";
  try {
    attempts = parseAttempts(storage()?.getItem(MCQ_ATTEMPTS_KEY) ?? null);
    if (attempts.length) status = "saved";
  } catch {
    status = "error";
  }
  state = { attempts, status };
  return state;
}

function emit(next: McqStoreState) {
  state = next;
  listeners.forEach((listener) => listener());
}

/** Keeps the newest attempts; in-progress attempts are never dropped to make room. */
function prune(attempts: readonly McqAttempt[]): McqAttempt[] {
  if (attempts.length <= MAX_ATTEMPTS) return [...attempts];
  const sorted = [...attempts].sort((a, b) => b.updatedAt - a.updatedAt);
  const open = sorted.filter((a) => a.status === "in-progress");
  const done = sorted.filter((a) => a.status === "submitted").slice(0, Math.max(0, MAX_ATTEMPTS - open.length));
  return [...open, ...done];
}

function save() {
  timer = null;
  const current = load();
  let status: McqSaveStatus = "saved";
  try {
    const store = storage();
    if (!store) throw new Error("Storage unavailable");
    if (current.attempts.length) store.setItem(MCQ_ATTEMPTS_KEY, JSON.stringify({ v: 1, attempts: current.attempts }));
    else store.removeItem(MCQ_ATTEMPTS_KEY);
  } catch {
    status = "error";
  }
  emit({ attempts: current.attempts, status });
}

function commit(attempts: McqAttempt[]) {
  emit({ attempts: prune(attempts), status: "saving" });
  if (timer) clearTimeout(timer);
  timer = setTimeout(save, SAVE_DELAY_MS);
}

export const mcqAttemptStore = {
  get: (): McqStoreState => load(),
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  find: (id: string): McqAttempt | null => load().attempts.find((a) => a.id === id) ?? null,
  /** Adds a new attempt (newest first). */
  add(attempt: McqAttempt) {
    commit([attempt, ...load().attempts.filter((a) => a.id !== attempt.id)]);
  },
  /**
   * Changes an in-progress attempt. A submitted attempt is immutable: the change is ignored.
   * Returns the stored attempt after the change.
   */
  update(id: string, change: (attempt: McqAttempt) => McqAttempt): McqAttempt | null {
    const current = load().attempts;
    const index = current.findIndex((a) => a.id === id);
    if (index < 0) return null;
    const before = current[index]!;
    if (before.status === "submitted") return before;
    const after = change(before);
    if (after === before) return before;
    const next = [...current];
    next[index] = { ...after, id: before.id, owner: before.owner, createdAt: before.createdAt };
    commit(next);
    return next[index]!;
  },
  /** Removes an unfinished attempt the student chose to discard. Submitted attempts stay. */
  discard(id: string) {
    const current = load().attempts;
    if (current.some((a) => a.id === id && a.status === "in-progress")) commit(current.filter((a) => a.id !== id));
  },
  /** Moves this tab's guest attempts to a demo account, only when the student asks. */
  claimGuestAttempts(owner: string): number {
    if (owner === GUEST) return 0;
    const current = load().attempts;
    const moving = current.filter((a) => a.owner === GUEST).length;
    if (moving) commit(current.map((a) => (a.owner === GUEST ? { ...a, owner } : a)));
    return moving;
  },
  /** Removes every attempt of one demo account (Settings › Privacy and data's reset), written at once. */
  removeOwner(owner: string): number {
    if (owner === GUEST) return 0;
    const current = load().attempts;
    const removing = current.filter((a) => a.owner === owner).length;
    if (removing) {
      commit(current.filter((a) => a.owner !== owner));
      mcqAttemptStore.flush();
    }
    return removing;
  },
  /** Writes pending changes now (page hidden or leaving). */
  flush() {
    if (timer) {
      clearTimeout(timer);
      save();
    }
  },
  /** Tests only. */
  reset() {
    if (timer) clearTimeout(timer);
    timer = null;
    state = null;
  },
};

/** Creates and stores a new attempt, written at once so a refresh straight after finds it. */
export function startAttempt(input: NewAttempt): McqAttempt {
  const attempt = createAttempt(input, Date.now());
  mcqAttemptStore.add(attempt);
  mcqAttemptStore.flush();
  return attempt;
}

const serverSnapshot = () => EMPTY;

export function useMcqStore(): McqStoreState {
  return useSyncExternalStore(mcqAttemptStore.subscribe, mcqAttemptStore.get, serverSnapshot);
}

/** The attempts of one owner, newest first. */
export function useOwnerAttempts(owner: string): readonly McqAttempt[] {
  const { attempts } = useMcqStore();
  return useMemo(() => attempts.filter((a) => a.owner === owner).sort((a, b) => b.updatedAt - a.updatedAt), [attempts, owner]);
}

export function useAttempt(id: string | null): McqAttempt | null {
  const { attempts } = useMcqStore();
  return useMemo(() => (id ? (attempts.find((a) => a.id === id) ?? null) : null), [attempts, id]);
}

/** Whose attempts this tab shows: the signed-in demo account, or the guest. */
export const useMcqOwner = useStudyOwner;

/** Plain-language save status for the workspace. */
export function saveStatusText(status: McqSaveStatus): string {
  switch (status) {
    case "saving":
      return "Saving…";
    case "error":
      return "Not saved: this browser blocked storage. Your answers stay while this page is open.";
    default:
      return "Saved in this tab";
  }
}
