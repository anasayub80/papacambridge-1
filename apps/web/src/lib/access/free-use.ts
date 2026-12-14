"use client";

import { createTabStore, useTabStore } from "@/lib/tab-store";
import { useMemo } from "react";
import type { FreeMeterId } from "./free-limits";

/*
 * What a visitor has opened against the free limits (prototype): per category and subject, the
 * items already counted. Kept in this browser tab only, and written only while a limit applies,
 * which is never in an ordinary build (no limit is approved), so nothing is stored there. Production
 * counts on the server (BLUEPRINT §6). Listed in the storage notice (data/legal.ts).
 */

export const FREE_USE_KEY = "pc_free_use_v1";
/** Items kept per category and subject: far above any limit, so a bad value can't grow without end. */
const MAX_ITEMS = 50;

type FreeUseRecord = Readonly<Record<string, readonly string[]>>;

const isItem = (value: unknown): value is string => typeof value === "string" && value.length > 0 && value.length <= 120;

export function parseFreeUse(raw: string): FreeUseRecord {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const record: Record<string, readonly string[]> = {};
    for (const [key, items] of Object.entries(parsed)) {
      if (Array.isArray(items)) record[key] = [...new Set(items.filter(isItem))].slice(0, MAX_ITEMS);
    }
    return record;
  } catch {
    return {};
  }
}

export const freeUseStore = createTabStore<FreeUseRecord>(FREE_USE_KEY, parseFreeUse, (value) =>
  Object.keys(value).length ? JSON.stringify(value) : null,
);

/** One allowance per category and subject ("topical-papers|caie/igcse/mathematics-0580"). */
export const freeUseKey = (meter: FreeMeterId, subjectKey: string) => `${meter}|${subjectKey}`;

const NONE: readonly string[] = [];

export function useFreeUse(meter: FreeMeterId, subjectKey: string): readonly string[] {
  const record = useTabStore(freeUseStore, parseFreeUse);
  const key = freeUseKey(meter, subjectKey);
  return useMemo(() => record[key] ?? NONE, [record, key]);
}

export function recordFreeUse(meter: FreeMeterId, subjectKey: string, item: string): void {
  const key = freeUseKey(meter, subjectKey);
  freeUseStore.update((record) => {
    const items = record[key] ?? [];
    return items.includes(item) ? record : { ...record, [key]: [...items, item].slice(0, MAX_ITEMS) };
  });
}

/** Starts every count again (reviewers, fixture environment). */
export function resetFreeUse(): void {
  freeUseStore.write(null);
}
