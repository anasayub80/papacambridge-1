"use client";

import { useCart } from "@/context/cart-provider";
import { useOwnedIds } from "@/lib/account/owned-items";
import { isConfigured, optionsDetail, productCartItem, validChoice, type StoreProduct } from "@/lib/commerce/store-product";
import { useHydrated } from "@/lib/tab-store";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

/*
 * One product page's purchase state (storefront redesign): the papers chosen for this pack, shared
 * by the buy box, the "Complete your revision" pairing and the phone purchase bar, so all three
 * add the same configuration through the one 1A.7 cart. Nothing is chosen for the buyer: a pack with
 * options starts with none chosen unless it is already in the cart, when its cart options show.
 */

interface PurchaseValue {
  readonly product: StoreProduct;
  /** The papers chosen now (the cart's, until the buyer changes them). */
  readonly chosen: readonly string[];
  setChosen: (next: readonly string[]) => void;
  readonly configured: boolean;
  readonly inCart: boolean;
  /** The chosen papers differ from the cart line's. */
  readonly changed: boolean;
  readonly owned: boolean;
  /** The buy box's options error, shown after an attempt to add an incomplete choice. */
  readonly showError: boolean;
  setShowError: (show: boolean) => void;
  /** Adds or updates this pack in the cart. False (and the error shown) when papers are missing. */
  addToCart: (options?: { open?: boolean }) => boolean;
  /** Slugs this page has added to the cart: the pairing keeps them listed as "In cart". */
  readonly addedHere: readonly string[];
  markAdded: (slugs: readonly string[]) => void;
  /** What recommendations leave out: owned packs, and packs put in the cart elsewhere. */
  readonly exclude: readonly string[];
}

const PurchaseContext = createContext<PurchaseValue | null>(null);

export function PurchaseProvider({ product, children }: { product: StoreProduct; children: ReactNode }) {
  const { items, addItem } = useCart();
  const ownedIds = useOwnedIds();
  const hydrated = useHydrated();
  const line = hydrated ? items.find((item) => item.id === product.slug) : undefined;
  const fromCart = line?.options ? validChoice(product, line.options) : [];
  const [override, setOverride] = useState<readonly string[] | null>(null);
  const [showError, setShowError] = useState(false);
  const [addedHere, setAddedHere] = useState<readonly string[]>([]);
  const chosen = override ?? fromCart;
  const configured = isConfigured(product, chosen);
  const owned = hydrated && ownedIds.includes(product.slug);
  const changed = Boolean(line && override && (line.detail ?? "") !== (optionsDetail(product, override) ?? ""));

  const setChosen = useCallback((next: readonly string[]) => {
    setOverride(next);
    if (next.length > 0) setShowError(false);
  }, []);

  const addToCart = useCallback(
    (options?: { open?: boolean }) => {
      if (!isConfigured(product, chosen)) {
        setShowError(true);
        return false;
      }
      addItem(productCartItem(product, chosen), options);
      setOverride(null);
      setShowError(false);
      return true;
    },
    [addItem, chosen, product],
  );

  const markAdded = useCallback((slugs: readonly string[]) => setAddedHere((prev) => [...new Set([...prev, ...slugs])]), []);

  const exclude = useMemo(() => {
    if (!hydrated) return [];
    const cartIds = items.map((item) => item.id).filter((id) => !addedHere.includes(id));
    return [...new Set([...cartIds, ...ownedIds])];
  }, [hydrated, items, addedHere, ownedIds]);

  const value = useMemo<PurchaseValue>(
    () => ({
      product,
      chosen,
      setChosen,
      configured,
      inCart: Boolean(line),
      changed,
      owned,
      showError,
      setShowError,
      addToCart,
      addedHere,
      markAdded,
      exclude,
    }),
    [product, chosen, setChosen, configured, line, changed, owned, showError, addToCart, addedHere, markAdded, exclude],
  );
  return <PurchaseContext.Provider value={value}>{children}</PurchaseContext.Provider>;
}

export function usePurchase(): PurchaseValue {
  const value = useContext(PurchaseContext);
  if (!value) throw new Error("usePurchase must be used within PurchaseProvider");
  return value;
}
