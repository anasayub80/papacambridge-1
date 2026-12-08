"use client";

import { useCart } from "@/context/cart-provider";
import type { ProductOption } from "@/data/products";
import { routes } from "@/lib/routes";
import { Check, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";

/**
 * Sample paper options and the add-to-cart button. The cart only keeps the line in this tab: there
 * is no price, order or payment behind it, and the page says so next to the button.
 */
export function AddToCart({
  slug,
  title,
  boardCode,
  category,
  options,
  optionsLabel,
}: {
  slug: string;
  title: string;
  boardCode: string;
  category: string;
  options: readonly ProductOption[];
  optionsLabel: string;
}) {
  const { items, addItem } = useCart();
  const hintId = useId();
  const inCart = items.find((item) => item.id === slug);
  const [chosen, setChosen] = useState<readonly string[]>(() => options.map((option) => option.value));
  const detail =
    options.length > 0 && chosen.length < options.length
      ? options
          .filter((option) => chosen.includes(option.value))
          .map((option) => option.label)
          .join(", ")
      : undefined;
  const nothingChosen = options.length > 0 && chosen.length === 0;

  return (
    <div className="pdp__buy">
      {options.length > 0 ? (
        <fieldset className="pdp__opts" aria-describedby={hintId}>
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
                      setChosen((current) =>
                        checked ? current.filter((v) => v !== option.value) : [...current, option.value],
                      )
                    }
                  />
                  <span>{option.label}</span>
                </label>
              );
            })}
          </div>
          <p id={hintId} className="sample-note">
            How packs are split (by paper, year or variant) is not decided.
          </p>
          {nothingChosen ? (
            <p className="pdp__err" role="alert">
              Choose at least one {optionsLabel.toLowerCase().replace(/s$/, "")}.
            </p>
          ) : null}
        </fieldset>
      ) : null}

      <div className="pdp__actions">
        <button
          type="button"
          className="btn btn--primary"
          disabled={nothingChosen}
          onClick={() =>
            addItem({ id: slug, title, boardCode, category, href: routes.product(slug), ...(detail ? { detail } : {}) })
          }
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
      </div>
      <p className="sample-note">
        Buying isn&rsquo;t available in this prototype. The cart keeps sample items in this tab only.
      </p>
    </div>
  );
}
