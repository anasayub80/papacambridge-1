"use client";

import { useCart, type PrototypeCartItem } from "@/context/cart-provider";
import { useOwnedIds } from "@/lib/account/owned-items";
import type { OptionGroup, ProductConfiguration, Variation } from "@/lib/commerce/configuration";
import {
  applyChoice,
  initialSelection,
  isSimpleConfiguration,
  missingGroups,
  normalizeSelection,
  resolveSelection,
  sameSelection,
  type Resolution,
  type Selection,
} from "@/lib/commerce/selection";
import { solvedTypeOf, type SolvedType } from "@/lib/commerce/solved-type";
import { configuredCartItem, lineIdFor, lineProductId, type ConfiguredProduct, type StoreProduct } from "@/lib/commerce/store-product";
import { routes } from "@/lib/routes";
import { useHydrated } from "@/lib/tab-store";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { clearedText, focusOptions } from "./configurator";

/*
 * One product page's purchase state (storefront redesign; variations since 12 Dec 2026): the
 * choices made in the configurator, the exact variation they resolve to, and the cart actions,
 * shared by the buy box, the "Complete your revision" pairing and the phone purchase bar so all
 * three add the same variation through the one 1A.7 cart. Nothing is chosen for the buyer (only
 * owner-approved defaults). "Edit options" from the cart opens the page with `?edit=<line id>`:
 * that line's choices are shown and saving replaces that line only.
 */

export type Ownership =
  /** Not owned. */
  | "none"
  /** A pack with nothing to choose that the account owns: it can't be bought again. */
  | "product"
  /** A configurable pack the account bought before variations were recorded: other options can be bought. */
  | "earlier"
  /** The exact variation chosen is owned. */
  | "variation";

interface PurchaseValue {
  readonly product: ConfiguredProduct;
  readonly config: ProductConfiguration | null;
  readonly selection: Selection;
  choose: (group: OptionGroup, valueIds: readonly string[]) => void;
  /** Why later choices were cleared (polite status), or "". */
  readonly notice: string;
  readonly resolution: Resolution | null;
  readonly missing: readonly OptionGroup[];
  /** The resolved variation, orderable or not. */
  readonly variation: Variation | null;
  /** The resolved variation can be added now. */
  readonly orderable: boolean;
  readonly lineId: string | null;
  /** The resolved variation is already a cart line. */
  readonly inCart: boolean;
  /** This pack's lines in the cart (each a different variation). */
  readonly productLines: readonly PrototypeCartItem[];
  /** The cart line being edited (`?edit=`), while it is. */
  readonly editing: PrototypeCartItem | null;
  /** Editing: the choices differ from the line's. */
  readonly changed: boolean;
  readonly ownership: Ownership;
  /** The missing-choice messages, shown only after an attempt to add. */
  readonly showMissing: boolean;
  setShowMissing: (show: boolean) => void;
  /** Adds the variation (or saves the edited line). False, with the reason shown, when it can't. */
  addToCart: (options?: { open?: boolean }) => boolean;
  buyNow: () => void;
  cancelEdit: () => void;
  /** Slugs this page has added to the cart: the pairing keeps them listed as "In cart". */
  readonly addedHere: readonly string[];
  markAdded: (slugs: readonly string[]) => void;
  /** What recommendations leave out: owned packs, and packs put in the cart elsewhere. */
  readonly exclude: readonly string[];
}

const PurchaseContext = createContext<PurchaseValue | null>(null);

export const OPTIONS_ID = "options";

export function PurchaseProvider({ product, editId, children }: { product: ConfiguredProduct; editId?: string; children: ReactNode }) {
  const { items, addItem, replaceItem } = useCart();
  const router = useRouter();
  const ownedIds = useOwnedIds();
  const hydrated = useHydrated();
  const config = product.configuration;
  const [override, setOverride] = useState<Selection | null>(null);
  const [notice, setNotice] = useState("");
  const [showMissing, setShowMissing] = useState(false);
  const [editDone, setEditDone] = useState(false);
  const [addedHere, setAddedHere] = useState<readonly string[]>([]);

  const productLines = useMemo(
    () => (hydrated ? items.filter((item) => item.kind !== "course" && item.kind !== "pro" && lineProductId(item) === product.slug) : []),
    [hydrated, items, product.slug],
  );
  const editing = (!editDone && editId && productLines.find((item) => item.id === editId)) || null;
  const base = useMemo(() => {
    if (!config) return {};
    return editing ? normalizeSelection(config, editing.selection ?? {}).selection : initialSelection(config);
  }, [config, editing]);
  const selection = override ?? base;

  const resolution = useMemo(() => (config ? resolveSelection(config, selection) : null), [config, selection]);
  const missing = useMemo(() => (config ? missingGroups(config, selection) : []), [config, selection]);
  const variation = resolution?.status === "resolved" ? resolution.variation : null;
  const simple = config ? isSimpleConfiguration(config) : true;
  const lineId = variation ? lineIdFor(product.slug, variation.id, simple) : null;
  const inCart = Boolean(lineId && productLines.some((item) => item.id === lineId));

  const ownership: Ownership = !hydrated
    ? "none"
    : simple
      ? ownedIds.includes(product.slug)
        ? "product"
        : "none"
      : lineId && ownedIds.includes(lineId)
        ? "variation"
        : ownedIds.includes(product.slug)
          ? "earlier"
          : "none";
  const orderable = resolution?.status === "resolved" && resolution.purchasable && ownership !== "variation" && ownership !== "product";
  const changed = Boolean(editing && config && !sameSelection(normalizeSelection(config, editing.selection ?? {}).selection, selection));

  const choose = useCallback(
    (group: OptionGroup, valueIds: readonly string[]) => {
      if (!config) return;
      const result = applyChoice(config, selection, group.id, valueIds);
      setOverride(result.selection);
      setNotice(clearedText(result.cleared, group, group.values.filter((value) => valueIds.includes(value.id))));
    },
    [config, selection],
  );

  const addToCart = useCallback(
    (options?: { open?: boolean }) => {
      if (!config || !resolution) return false;
      if (resolution.status !== "resolved") {
        setShowMissing(true);
        if (resolution.status === "incomplete") {
          focusOptions(OPTIONS_ID, resolution.missing.map((group) => group.id));
          setNotice(`Choose ${resolution.missing.map((group) => group.label.toLowerCase()).join(", ")} first.`);
        } else {
          setNotice("This combination isn’t offered. Change one of your choices.");
        }
        return false;
      }
      if (!orderable || !variation) return false;
      const item = configuredCartItem(product, config, variation);
      if (editing) {
        const result = replaceItem(editing.id, item);
        setEditDone(true);
        setOverride(selection);
        setNotice(
          result === "merged"
            ? "That choice was already in your cart, so the edited item was combined with it."
            : "Cart item updated. Your other cart items were not changed.",
        );
      } else {
        addItem(item, options);
        setNotice("");
      }
      setShowMissing(false);
      return true;
    },
    [addItem, config, editing, orderable, product, replaceItem, resolution, selection, variation],
  );

  const buyNow = useCallback(() => {
    if (inCart || addToCart({ open: false })) router.push(routes.checkout());
  }, [addToCart, inCart, router]);

  const cancelEdit = useCallback(() => {
    setEditDone(true);
    setOverride(null);
    setNotice("");
  }, []);

  const markAdded = useCallback((slugs: readonly string[]) => setAddedHere((prev) => [...new Set([...prev, ...slugs])]), []);

  const exclude = useMemo(() => {
    if (!hydrated) return [];
    const cartIds = items.map((item) => lineProductId(item)).filter((id) => !addedHere.includes(id));
    return [...new Set([...cartIds, ...ownedIds])];
  }, [hydrated, items, addedHere, ownedIds]);

  const value = useMemo<PurchaseValue>(
    () => ({
      product,
      config,
      selection,
      choose,
      notice,
      resolution,
      missing,
      variation,
      orderable,
      lineId,
      inCart,
      productLines,
      editing,
      changed,
      ownership,
      showMissing,
      setShowMissing,
      addToCart,
      buyNow,
      cancelEdit,
      addedHere,
      markAdded,
      exclude,
    }),
    [
      product,
      config,
      selection,
      choose,
      notice,
      resolution,
      missing,
      variation,
      orderable,
      lineId,
      inCart,
      productLines,
      editing,
      changed,
      ownership,
      showMissing,
      addToCart,
      buyNow,
      cancelEdit,
      addedHere,
      markAdded,
      exclude,
    ],
  );
  return <PurchaseContext.Provider value={value}>{children}</PurchaseContext.Provider>;
}

/**
 * The page's own pack as its covers draw it: a solved pack takes the type chosen in the options, so the
 * gallery, its thumbnails and lightbox and "Complete your revision" change colour and name the moment
 * the Type choice changes (owner brief, 17 Dec 2026). Before a type is chosen, and outside a product
 * page, the pack's own cover.
 */
export function usePageCover<T extends StoreProduct>(product: T): T & { readonly solvedType?: SolvedType } {
  const selection = useContext(PurchaseContext)?.selection;
  const solvedType = solvedTypeOf(product.type, selection);
  return useMemo(() => (solvedType ? { ...product, solvedType } : product), [product, solvedType]);
}

export function usePurchase(): PurchaseValue {
  const value = useContext(PurchaseContext);
  if (!value) throw new Error("usePurchase must be used within PurchaseProvider");
  return value;
}
