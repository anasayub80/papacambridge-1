import { forgetDeviceAnnotations } from "@/components/workspace/annotations/store";
import type { InteractivePaper } from "@/data/papers/interactive/model";
import { createDeviceStore, useTabStore } from "@/lib/tab-store";
import { useMemo } from "react";
import { createPaperAttempt, finishAttempt, hasWork, isPaperAttempt, paperInkKey, type PaperAttempt } from "./attempt";

/*
 * Interactive past paper attempts, kept on this device (`localStorage`, `pc_paper_attempts_v1`) so a
 * student can close the browser and carry on later. Nothing is sent anywhere. If the browser blocks
 * storage, attempts live in memory for this page and the workspace says so instead of pretending to
 * save. Every record names its owner ("guest" or the demo account's id): one account never sees
 * another's attempts on the same device.
 *
 * Prototype default (not decided): device storage, not an account. Production keeps attempts on the
 * server under the student's account (BLUEPRINT §3), with a reviewed retention period.
 */

export const PAPER_ATTEMPTS_KEY = "pc_paper_attempts_v1";
/** Attempts kept per device; open ones are never dropped to make room. */
export const MAX_PAPER_ATTEMPTS = 30;

export function parsePaperAttempts(raw: string): PaperAttempt[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as { v?: unknown; items?: unknown };
    return parsed?.v === 1 && Array.isArray(parsed.items) ? parsed.items.filter(isPaperAttempt).slice(0, MAX_PAPER_ATTEMPTS) : [];
  } catch {
    return [];
  }
}

export const paperAttemptsStore = createDeviceStore<PaperAttempt[]>(PAPER_ATTEMPTS_KEY, parsePaperAttempts, (items) =>
  items.length ? JSON.stringify({ v: 1, items }) : null,
);

/** Keeps the newest attempts (open ones always), and forgets the drawings of any it drops. */
export function prunePaperAttempts(items: readonly PaperAttempt[]): { kept: PaperAttempt[]; dropped: PaperAttempt[] } {
  const sorted = [...items].sort((a, b) => b.updatedAt - a.updatedAt);
  if (sorted.length <= MAX_PAPER_ATTEMPTS) return { kept: sorted, dropped: [] };
  const open = sorted.filter((a) => a.status === "open");
  const done = sorted.filter((a) => a.status === "finished");
  const room = Math.max(0, MAX_PAPER_ATTEMPTS - open.length);
  const keep = new Set([...open, ...done.slice(0, room)]);
  return { kept: sorted.filter((a) => keep.has(a)), dropped: sorted.filter((a) => !keep.has(a)) };
}

function write(items: readonly PaperAttempt[]) {
  const { kept, dropped } = prunePaperAttempts(items);
  paperAttemptsStore.write(kept);
  dropped.forEach((attempt) => forgetDeviceAnnotations(`paper/${attempt.id}/`));
}

/** Applies a change to one attempt (no change when it isn't found or the change returns it as it was). */
export function updatePaperAttempt(id: string, change: (attempt: PaperAttempt) => PaperAttempt) {
  const items = paperAttemptsStore.read();
  const index = items.findIndex((attempt) => attempt.id === id);
  if (index < 0) return;
  const next = change(items[index]!);
  if (next === items[index]) return;
  const copy = [...items];
  copy[index] = next;
  write(copy);
}

/** Saves an attempt whether or not it is stored yet: a page's unsaved draft becomes a record on its first change. */
export function putPaperAttempt(attempt: PaperAttempt) {
  const items = paperAttemptsStore.read();
  const index = items.findIndex((entry) => entry.id === attempt.id);
  write(index < 0 ? [attempt, ...items] : items.map((entry, i) => (i === index ? attempt : entry)));
}

/**
 * Starts a new attempt at a paper for an owner. The owner's open attempt at the same paper is
 * finished first when it has any work (it stays in their progress) and discarded when it is empty.
 */
export function startPaperAttempt(paper: InteractivePaper, owner: string, now = Date.now()): PaperAttempt {
  const fresh = createPaperAttempt(paper, owner, now);
  const items = paperAttemptsStore.read();
  const next: PaperAttempt[] = [fresh];
  for (const attempt of items) {
    const same = attempt.owner === owner && attempt.paper.id === paper.id && attempt.status === "open";
    if (!same) next.push(attempt);
    else if (hasWork(attempt)) next.push(finishAttempt(attempt, now));
    else forgetDeviceAnnotations(`paper/${attempt.id}/`);
  }
  write(next);
  return fresh;
}

/** The owner's attempts, newest first. */
export function usePaperAttempts(owner: string): PaperAttempt[] {
  const all = useTabStore(paperAttemptsStore, parsePaperAttempts);
  return useMemo(() => all.filter((attempt) => attempt.owner === owner).sort((a, b) => b.updatedAt - a.updatedAt), [all, owner]);
}

/** The ink key prefix of an attempt (for tests and cleanup). */
export const attemptInkPrefix = (attemptId: string) => paperInkKey(attemptId, "");
