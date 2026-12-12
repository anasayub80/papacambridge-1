"use client";

import { useCart } from "@/context/cart-provider";
import { priceSummary } from "@/lib/commerce/configuration";
import { useEffect, useState } from "react";
import { blockedText } from "./buy-box";
import { focusOptions } from "./configurator";
import { MoneyText, PriceSummaryText } from "./price";
import { OPTIONS_ID, usePurchase } from "./purchase";

/**
 * Phones only (≤720px, CSS): a slim bar with the pack's name, its price (exact once the options are
 * complete) and its one purchase action, shown once the buy box's buttons have scrolled away above
 * and hidden again near the footer, so it never covers the page's end. Owned packs, packs that
 * can't be bought and cart edits get no bar.
 */
export function StickyBuyBar() {
  const { product, config, resolution, missing, orderable, inCart, editing, ownership, addToCart } = usePurchase();
  const owned = ownership === "product" || ownership === "variation";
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

  if (owned || !config || editing) return null;

  const resolved = resolution?.status === "resolved" ? resolution : null;
  const choose = missing.length > 0 || resolution?.status === "no-match";
  const goToOptions = () => focusOptions(OPTIONS_ID, missing.map((group) => group.id));

  return (
    <div className="sbar" data-visible={visible ? "" : undefined} aria-hidden={visible ? undefined : true} inert={!visible}>
      <div className="sbar__text">
        <p className="sbar__name">{product.title}</p>
        <p className="sbar__price pc-tabular">
          {resolved ? (
            resolved.purchasable && resolved.variation.price ? <MoneyText money={resolved.variation.price} /> : blockedText(resolved.blocked)
          ) : (
            <PriceSummaryText price={priceSummary(config)} />
          )}
        </p>
      </div>
      {choose ? (
        <button type="button" className="btn btn--primary btn--md" onClick={goToOptions}>
          Choose options
        </button>
      ) : inCart ? (
        <button type="button" className="btn btn--neutral btn--md" onClick={openCart}>
          View cart
        </button>
      ) : orderable ? (
        <button type="button" className="btn btn--primary btn--md" onClick={() => (addToCart() ? undefined : goToOptions())}>
          Add to cart
        </button>
      ) : null}
    </div>
  );
}
