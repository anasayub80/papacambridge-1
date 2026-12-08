"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

/** A synthetic cart line. Prices are not set anywhere in the prototype, so lines carry none. */
export interface PrototypeCartItem {
  readonly id: string;
  readonly title: string;
  readonly boardCode: string;
  readonly category: string;
  /** Product page, when the item came from one. */
  readonly href?: string;
  /** The chosen sample options, e.g. "Paper 2, Paper 4". */
  readonly detail?: string;
}

interface CartContextValue {
  items: readonly PrototypeCartItem[];
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  /** Adds the item (or replaces the line with the same id) and opens the cart. */
  addItem: (item: PrototypeCartItem) => void;
  removeItem: (id: string) => void;
  clearCart: () => void;
}

/**
 * Prototype cart storage: this tab only (sessionStorage), so a refresh or Back keeps the cart and
 * closing the tab empties it. Nothing is sent anywhere. If storage is blocked, the cart lives in
 * memory for the page instead.
 */
export const CART_STORAGE_KEY = "pc_cart_v1";
const CART_EVENT = "pc:cart-change";
let memoryRaw = "";
let storageBlocked = false;

function readRaw(): string {
  if (storageBlocked) return memoryRaw;
  try {
    return window.sessionStorage.getItem(CART_STORAGE_KEY) ?? "";
  } catch {
    storageBlocked = true;
    return memoryRaw;
  }
}

function writeRaw(value: string) {
  memoryRaw = value;
  if (!storageBlocked) {
    try {
      if (value) window.sessionStorage.setItem(CART_STORAGE_KEY, value);
      else window.sessionStorage.removeItem(CART_STORAGE_KEY);
    } catch {
      storageBlocked = true;
    }
  }
  window.dispatchEvent(new Event(CART_EVENT));
}

function subscribe(callback: () => void): () => void {
  window.addEventListener(CART_EVENT, callback);
  return () => window.removeEventListener(CART_EVENT, callback);
}

const getServerSnapshot = () => "";

function isItem(value: unknown): value is PrototypeCartItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === "string" &&
    typeof item.title === "string" &&
    typeof item.boardCode === "string" &&
    typeof item.category === "string" &&
    (item.href === undefined || (typeof item.href === "string" && item.href.startsWith("/"))) &&
    (item.detail === undefined || typeof item.detail === "string")
  );
}

export function parseCart(raw: string): PrototypeCartItem[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isItem).slice(0, 50) : [];
  } catch {
    return [];
  }
}

function update(change: (items: PrototypeCartItem[]) => PrototypeCartItem[]) {
  const next = change(parseCart(readRaw()));
  writeRaw(next.length ? JSON.stringify(next) : "");
}

export function CartProvider({ children }: { children: ReactNode }) {
  const raw = useSyncExternalStore(subscribe, readRaw, getServerSnapshot);
  const items = useMemo(() => parseCart(raw), [raw]);
  const [isOpen, setIsOpen] = useState(false);

  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);

  const addItem = useCallback((item: PrototypeCartItem) => {
    update((prev) => {
      const index = prev.findIndex((p) => p.id === item.id);
      if (index === -1) return [...prev, item];
      const next = [...prev];
      next[index] = item;
      return next;
    });
    setIsOpen(true);
  }, []);

  const removeItem = useCallback((id: string) => update((prev) => prev.filter((p) => p.id !== id)), []);
  const clearCart = useCallback(() => update(() => []), []);

  const value = useMemo(
    () => ({ items, isOpen, openCart, closeCart, addItem, removeItem, clearCart }),
    [items, isOpen, openCart, closeCart, addItem, removeItem, clearCart],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

const CartContext = createContext<CartContextValue | null>(null);

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within CartProvider");
  }
  return ctx;
}
