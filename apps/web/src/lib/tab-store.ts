import { useMemo, useSyncExternalStore } from "react";

/**
 * Prototype state kept in this browser tab only (sessionStorage): a refresh or Back keeps it, and
 * closing the tab clears it. Nothing is sent anywhere. If storage is blocked (private modes,
 * policies), the value lives in memory for the page instead. Keys use the `pc_` prefix.
 *
 * Used by the cart, wishlist, demo account, demo order and the cart's prototype scenarios, so they
 * all behave the same way. Components read a store with `useTabStore` (server snapshot: empty).
 */
export interface TabStore<T> {
  readonly key: string;
  read(): T;
  write(value: T | null): void;
  update(change: (current: T) => T | null): void;
  subscribe(callback: () => void): () => void;
  readRaw(): string;
  /** True once the browser refused storage: the value then lives in memory for this page only. */
  isBlocked(): boolean;
}

export function createTabStore<T>(
  key: string,
  parse: (raw: string) => T,
  serialise: (value: T) => string | null,
  /** "local" keeps the value on this device after the browser closes (see `createDeviceStore`). */
  area: "session" | "local" = "session",
): TabStore<T> {
  const event = `pc:store:${key}`;
  let memoryRaw = "";
  let blocked = false;
  const storage = () => (area === "local" ? window.localStorage : window.sessionStorage);

  function readRaw(): string {
    if (typeof window === "undefined") return "";
    if (blocked) return memoryRaw;
    try {
      return storage().getItem(key) ?? "";
    } catch {
      blocked = true;
      return memoryRaw;
    }
  }

  function writeRaw(value: string) {
    memoryRaw = value;
    if (!blocked) {
      try {
        if (value) storage().setItem(key, value);
        else storage().removeItem(key);
      } catch {
        blocked = true;
      }
    }
    window.dispatchEvent(new Event(event));
  }

  const store: TabStore<T> = {
    key,
    readRaw,
    isBlocked: () => blocked,
    read: () => parse(readRaw()),
    write(value) {
      writeRaw(value === null ? "" : (serialise(value) ?? ""));
    },
    update(change) {
      store.write(change(parse(readRaw())));
    },
    subscribe(callback) {
      // Device storage is shared by every tab: another tab's change arrives as a "storage" event.
      const other = (e: StorageEvent) => (e.key === key || e.key === null) && callback();
      window.addEventListener(event, callback);
      if (area === "local") window.addEventListener("storage", other);
      return () => {
        window.removeEventListener(event, callback);
        if (area === "local") window.removeEventListener("storage", other);
      };
    },
  };
  return store;
}

/**
 * Like `createTabStore`, but kept on this device (`localStorage`): it survives closing the browser
 * and is shared by every tab. Only for records the student expects to resume later on the same
 * device (interactive past papers); nothing is sent anywhere.
 */
export function createDeviceStore<T>(key: string, parse: (raw: string) => T, serialise: (value: T) => string | null): TabStore<T> {
  return createTabStore(key, parse, serialise, "local");
}

const serverSnapshot = () => "";

/** The store's current value; the server render (and first client render) sees the empty value. */
export function useTabStore<T>(store: TabStore<T>, parse: (raw: string) => T): T {
  const raw = useSyncExternalStore(store.subscribe, store.readRaw, serverSnapshot);
  return useMemo(() => parse(raw), [parse, raw]);
}

const noopSubscribe = () => () => {};

/** False during the server render and hydration, true afterwards: tab state is only known then. */
export function useHydrated(): boolean {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

/** A JSON array of records, filtered by a type guard and capped, for stores that hold lists. */
export function parseList<T>(raw: string, isValid: (value: unknown) => value is T, max: number): T[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isValid).slice(0, max) : [];
  } catch {
    return [];
  }
}

/** A same-site path such as `/products/x`: never another origin (`//host`, `/\host`, `https:`). */
export function isSitePath(value: unknown, maxLength = 600): value is string {
  return (
    typeof value === "string" &&
    value.length <= maxLength &&
    value.startsWith("/") &&
    !value.startsWith("//") &&
    !value.startsWith("/\\") &&
    !/[\s\u0000-\u001f]/.test(value)
  );
}
