"use client";

import { useCart } from "@/context/cart-provider";
import { needsOptions } from "@/lib/commerce/store-product";
import { useEffect, useState } from "react";
import { usePurchase } from "./purchase";

/**
 * Phones only (≤720px, CSS): a slim bar with the pack's name and its one purchase action, shown
 * once the buy box's buttons have scrolled away above and hidden again near the footer, so it never
 * covers the page's end. Owned packs get no bar.
 */
export function StickyBuyBar() {
  const { product, configured, inCart, changed, owned, addToCart } = usePurchase();
  const { openCart } = useCart();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const actions = document.getElementById("buy-actions");
    const footer = document.querySelector("footer");
    if (!actions || typeof IntersectionObserver === "undefined") return;
    let above = false;
    let nearFooter = false;
    const sync = () => setVisible(above && !nearFooter);
    const watchActions = new IntersectionObserver(([entry]) => {
      above = Boolean(entry && !entry.isIntersecting && entry.boundingClientRect.top < 0);
      sync();
    });
    const watchFooter = new IntersectionObserver(([entry]) => {
      nearFooter = Boolean(entry?.isIntersecting);
      sync();
    });
    watchActions.observe(actions);
    if (footer) watchFooter.observe(footer);
    return () => {
      watchActions.disconnect();
      watchFooter.disconnect();
    };
  }, [owned]);

  if (owned) return null;

  const choose = needsOptions(product) && !configured && !inCart;
  const goToOptions = () => {
    const options = document.getElementById("options");
    options?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
    options?.querySelector<HTMLInputElement>("input")?.focus({ preventScroll: true });
  };

  return (
    <div className="sbar" data-visible={visible ? "" : undefined} aria-hidden={visible ? undefined : true} inert={!visible}>
      <div className="sbar__text">
        <p className="sbar__name">{product.title}</p>
        <p className="sbar__price">Price not set</p>
      </div>
      {choose ? (
        <button type="button" className="btn btn--primary btn--md" onClick={goToOptions}>
          Choose {product.optionsLabel.toLowerCase()}
        </button>
      ) : inCart && !changed ? (
        <button type="button" className="btn btn--neutral btn--md" onClick={openCart}>
          View cart
        </button>
      ) : (
        <button type="button" className="btn btn--primary btn--md" onClick={() => (addToCart() ? undefined : goToOptions())}>
          {inCart ? "Update cart" : "Add to cart"}
        </button>
      )}
    </div>
  );
}
