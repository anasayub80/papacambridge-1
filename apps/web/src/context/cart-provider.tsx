"use client";

import {
  cartStore,
  lineQuantity,
  mergeItem,
  migrateLegacyCart,
  parseCart,
  replaceLine,
  type CartChange,
  type PrototypeCartItem,
} from "@/lib/cart-model";
import { CART_RULES } from "@/data/commerce";
import { useTabStore } from "@/lib/tab-store";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export {
  CART_STORAGE_KEY,
  itemKind,
  lineQuantity,
  parseCart,
  type CartChange,
  type CartItemKind,
  type PrototypeCartItem,
} from "@/lib/cart-model";

interface CartContextValue {
  items: readonly PrototypeCartItem[];
  /** Copies across all lines (a digital line counts as one). */
  count: number;
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  /** Adds the item, or updates the line with the same id (never a second copy), and opens the cart
   *  unless `open: false`. Returns whether a line was added or an existing one updated. */
  addItem: (item: PrototypeCartItem, options?: { open?: boolean }) => CartChange;
  /** "Edit options" saved: replaces line `oldId` in place (or merges into an identical line). */
  replaceItem: (oldId: string, item: PrototypeCartItem) => "replaced" | "merged" | "added";
  removeItem: (id: string) => void;
  /** Printed copies only; clamped to 1…`CART_RULES.maxPrintedQuantity`. */
  setQuantity: (id: string, quantity: number) => void;
  clearCart: () => void;
  /** The last add, for the drawer's "Added" / "Already in your cart" notice. */
  lastChange: { id: string; change: CartChange } | null;
}

export function CartProvider({ children }: { children: ReactNode }) {
  const items = useTabStore(cartStore, parseCart);
  const [isOpen, setIsOpen] = useState(false);
  const [lastChange, setLastChange] = useState<CartContextValue["lastChange"]>(null);

  const openCart = useCallback(() => {
    setLastChange(null);
    setIsOpen(true);
  }, []);
  const closeCart = useCallback(() => setIsOpen(false), []);

  // A cart saved before variations (pc_cart_v1) moves into this one once; its pack lines then ask
  // for their options again.
  useEffect(() => migrateLegacyCart(), []);

  const addItem = useCallback((item: PrototypeCartItem, options?: { open?: boolean }) => {
    const [next, change] = mergeItem(cartStore.read(), item);
    cartStore.write(next);
    setLastChange({ id: item.id, change });
    if (options?.open !== false) setIsOpen(true);
    return change;
  }, []);

  const replaceItem = useCallback((oldId: string, item: PrototypeCartItem) => {
    const [next, result] = replaceLine(cartStore.read(), oldId, item);
    cartStore.write(next);
    return result;
  }, []);

  const removeItem = useCallback((id: string) => cartStore.update((prev) => prev.filter((p) => p.id !== id)), []);
  const setQuantity = useCallback(
    (id: string, quantity: number) =>
      cartStore.update((prev) =>
        prev.map((line) =>
          line.id === id && line.format === "printed"
            ? { ...line, quantity: Math.min(Math.max(Math.round(quantity), 1), CART_RULES.maxPrintedQuantity) }
            : line,
        ),
      ),
    [],
  );
  const clearCart = useCallback(() => cartStore.write(null), []);

  const count = items.reduce((sum, item) => sum + lineQuantity(item), 0);
  const value = useMemo(
    () => ({ items, count, isOpen, openCart, closeCart, addItem, replaceItem, removeItem, setQuantity, clearCart, lastChange }),
    [items, count, isOpen, openCart, closeCart, addItem, replaceItem, removeItem, setQuantity, clearCart, lastChange],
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
