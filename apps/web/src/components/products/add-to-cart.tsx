"use client";

import { SaveButton } from "@/components/wishlist/save-button";
import { useCart } from "@/context/cart-provider";
import type { ProductOption } from "@/data/products";
import { routes } from "@/lib/routes";
import { useHydrated } from "@/lib/tab-store";
import { Check, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";

export interface AddToCartProps {
  slug: string;
  title: string;
  board: string;
  boardCode: string;
  category: string;
  /** "IGCSE · Mathematics 0580". */
  context: string;
  code?: string;
  subject: string;
  options: readonly ProductOption[];
  optionsLabel: string;
}

/**
 * Sample paper options, Add to cart and Save (Phase 1A.4, joined to the unified cart in 1A.7).
 * When the pack is already in the cart, its chosen options are shown (so "Edit options" from the
 * cart lands here with them selected) and the button updates that line instead of adding a copy.
 */
export function AddToCart({ slug, title, board, boardCode, category, context, code, subject, options, optionsLabel }: AddToCartProps) {
  const { items, addItem } = useCart();
  const hydrated = useHydrated();
  const hintId = useId();
  const inCart = hydrated ? items.find((item) => item.id === slug) : undefined;
  const [override, setOverride] = useState<readonly string[] | null>(null);
  const fromCart = inCart?.options?.filter((value) => options.some((option) => option.value === value));
  const chosen = override ?? (fromCart && fromCart.length > 0 ? fromCart : options.map((option) => option.value));
  const optionsNoun = optionsLabel.toLowerCase();
  const detail =
    options.length === 0
      ? undefined
      : chosen.length === options.length
        ? `All ${options.length} ${optionsNoun}`
        : options
            .filter((option) => chosen.includes(option.value))
            .map((option) => option.label)
            .join(", ");
  const nothingChosen = options.length > 0 && chosen.length === 0;
  const changed = Boolean(inCart && override && (inCart.detail ?? "") !== (detail ?? ""));

  return (
    <div className="pdp__buy">
      {options.length > 0 ? (
        <fieldset className="pdp__opts" aria-describedby={hintId} id="options">
          <legend className="pg__label">
            {optionsLabel} <span className="tag tag--amber">Sample options</span>
          </legend>
          <div className="pdp__opt-list">
            {options.map((option) => {
              const checked = chosen.includes(option.value);
              return (
                <label key={option.value} className="check pdp__opt">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setOverride(checked ? chosen.filter((v) => v !== option.value) : [...chosen, option.value])
                    }
                  />
                  <span>{option.label}</span>
                </label>
              );
            })}
          </div>
          <p id={hintId} className="sample-note">
            How packs are split (by paper, year or variant) and how that affects the price are not decided.
          </p>
          {nothingChosen ? (
            <p className="pdp__err" role="alert">
              Choose at least one {optionsNoun.replace(/s$/, "")}.
            </p>
          ) : null}
        </fieldset>
      ) : null}

      <div className="pdp__actions">
        <button
          type="button"
          className="btn btn--primary"
          disabled={nothingChosen}
          onClick={() => {
            addItem({
              id: slug,
              kind: "product",
              title,
              board,
              boardCode,
              category,
              context,
              subject,
              ...(code ? { code } : {}),
              href: routes.product(slug),
              ...(detail ? { detail, options: [...chosen], optionsLabel } : {}),
            });
            setOverride(null);
          }}
        >
          <ShoppingBag width={18} height={18} strokeWidth={2} aria-hidden="true" />
          {inCart ? "Update cart" : "Add to cart"}
        </button>
        {inCart ? (
          <Link href={routes.cart()} className="btn btn--outline">
            <Check width={18} height={18} strokeWidth={2.2} aria-hidden="true" />
            In your cart · View cart
          </Link>
        ) : null}
        <SaveButton
          item={{
            id: slug,
            kind: "product",
            title,
            board,
            boardCode,
            context,
            category,
            href: routes.product(slug),
            subject,
            ...(code ? { code } : {}),
          }}
        />
      </div>
      {changed ? (
        <p className="sample-note" role="status">
          Your changes aren&rsquo;t in the cart yet: choose Update cart to keep them.
        </p>
      ) : null}
      <p className="sample-note">
        Demo checkout only: no payment is taken. The cart and wishlist keep sample items in this tab only.
      </p>
    </div>
  );
}
