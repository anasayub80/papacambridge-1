import { createTabStore, isSitePath, parseList, useTabStore } from "./tab-store";

/*
 * Wishlist prototype (Phase 1A.7): study packs and courses saved in this browser tab only
 * (sessionStorage, like the cart). No account sync, no reminders, nothing sent anywhere. Past
 * papers are not saved here: the reader has its own tools, and one bookmarks system is enough.
 */

export type SavedKind = "product" | "course";

export interface SavedItem {
  readonly id: string;
  readonly kind: SavedKind;
  readonly title: string;
  /** Board slug and code, for grouping by board. */
  readonly board: string;
  readonly boardCode: string;
  /** "IGCSE · Mathematics 0580". */
  readonly context: string;
  /** "Topical Past Papers", "Past-Paper Solving Course". */
  readonly category: string;
  readonly href: string;
  readonly code?: string;
  readonly subject?: string;
  readonly art?: string;
}

export const WISHLIST_STORAGE_KEY = "pc_wishlist_v1";
const MAX_SAVED = 100;

const short = (value: unknown, max = 200) => typeof value === "string" && value.length <= max;
const optional = (value: unknown, max = 120) => value === undefined || short(value, max);

function isSaved(value: unknown): value is SavedItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    short(item.id) &&
    (item.kind === "product" || item.kind === "course") &&
    short(item.title) &&
    short(item.board, 40) &&
    short(item.boardCode, 20) &&
    short(item.context) &&
    short(item.category, 80) &&
    isSitePath(item.href) &&
    optional(item.code, 20) &&
    optional(item.subject) &&
    optional(item.art, 20)
  );
}

export const parseWishlist = (raw: string) => parseList(raw, isSaved, MAX_SAVED);

export const wishlistStore = createTabStore<SavedItem[]>(WISHLIST_STORAGE_KEY, parseWishlist, (items) =>
  items.length ? JSON.stringify(items) : null,
);

export function useWishlist(): readonly SavedItem[] {
  return useTabStore(wishlistStore, parseWishlist);
}

/** Saves the item (newest first) or removes it if it is already saved. Returns the new state. */
export function toggleSaved(item: SavedItem): boolean {
  const saved = wishlistStore.read().some((entry) => entry.id === item.id);
  wishlistStore.update((items) =>
    saved ? items.filter((entry) => entry.id !== item.id) : [item, ...items.filter((entry) => entry.id !== item.id)],
  );
  return !saved;
}

export function removeSaved(id: string) {
  wishlistStore.update((items) => items.filter((entry) => entry.id !== id));
}
