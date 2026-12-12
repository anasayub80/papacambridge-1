"use client";

import { CartArt } from "@/components/cart/cart-art";
import { useCart } from "@/context/cart-provider";
import { itemKind } from "@/lib/cart-model";
import { cartRecommendations } from "@/lib/commerce/recommend";
import { needsOptions, optionsHref, productCartItem, type StoreProduct } from "@/lib/commerce/store-product";
import { routes } from "@/lib/routes";
import { Check } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

/** The drawer keeps checkout in front: two suggestions at most. */
export const CART_SUGGESTION_LIMIT = 2;

/**
 * A small "Complete your revision" list under the cart drawer's checkout buttons: other packs for
 * the same syllabus as the packs in the cart (the shared recommendation utility), never ones in the
 * cart or already owned. Nothing is added until the customer chooses Add; a pack that needs papers
 * says Choose options, as the catalog cards do, and opens its page there. The catalog loads only
 * when the drawer shows a pack, so it stays out of the site's main bundle. A pack added from here
 * stays listed as Added, so keyboard focus never drops.
 */
export function CartSuggestions({ owned, onNavigate }: { owned: readonly string[]; onNavigate: () => void }) {
  const { items, addItem } = useCart();
  const [catalog, setCatalog] = useState<readonly StoreProduct[] | null>(null);
  const [addedHere, setAddedHere] = useState<readonly string[]>([]);
  const hasPack = items.some((item) => itemKind(item) === "product");

  useEffect(() => {
    if (!hasPack || catalog) return;
    let live = true;
    void import("@/data/products").then((module) => {
      if (live) setCatalog(module.getStoreProducts());
    });
    return () => {
      live = false;
    };
  }, [hasPack, catalog]);

  if (!hasPack || !catalog) return null;

  const inCart = new Set(items.map((item) => item.id));
  const seeds = items.map((item) => item.id).filter((id) => !addedHere.includes(id));
  const picks = cartRecommendations(seeds, catalog, { exclude: owned, limit: CART_SUGGESTION_LIMIT });
  if (picks.length === 0) return null;

  return (
    <section className="csugg" aria-labelledby="csugg-title">
      <h3 className="csugg__title" id="csugg-title">
        Complete your revision
      </h3>
      <p className="csugg__sub">Other packs for the same syllabus. Nothing is added until you choose.</p>
      <ul className="csugg__list">
        {picks.map((product) => {
          const added = addedHere.includes(product.slug) && inCart.has(product.slug);
          return (
            <li key={product.slug} className="csugg__row">
              <CartArt
                item={{
                  kind: "product",
                  title: product.title,
                  subject: product.subject.name,
                  category: product.typeTitle,
                  ...(product.subject.code ? { code: product.subject.code } : {}),
                }}
                size="sm"
              />
              <div className="csugg__main">
                <p className="csugg__kind">{product.typeTitle}</p>
                <p className="csugg__name">
                  <Link href={routes.product(product.slug)} onClick={onNavigate}>
                    {product.title}
                  </Link>
                </p>
                <div className="csugg__foot">
                  <span className="csugg__price">Price not set</span>
                  {added ? (
                    <button type="button" className="btn btn--neutral btn--sm" aria-disabled="true" aria-label={`Added: ${product.title}`}>
                      <Check width={16} height={16} strokeWidth={2.2} aria-hidden="true" />
                      Added
                    </button>
                  ) : needsOptions(product) ? (
                    <Link
                      href={optionsHref(product)}
                      onClick={onNavigate}
                      className="btn btn--outline btn--sm"
                      aria-label={`Choose options for ${product.title}`}
                    >
                      Choose options
                    </Link>
                  ) : (
                    <button
                      type="button"
                      className="btn btn--outline btn--sm"
                      aria-label={`Add to cart: ${product.title}`}
                      onClick={() => {
                        addItem(productCartItem(product));
                        setAddedHere((list) => [...list, product.slug]);
                      }}
                    >
                      Add
                    </button>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
