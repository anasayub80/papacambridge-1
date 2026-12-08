"use client";

import { useCart } from "@/context/cart-provider";
import { routes } from "@/lib/routes";
import { EmptyState } from "@papacambridge/ui";
import { ShoppingBag, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/**
 * The full cart: lines on the left, a summary on the right. There is no price, total, order or
 * payment: the summary says so, and Checkout stays disabled with the reason next to it.
 */
export function CartContents() {
  const { items, removeItem, clearCart } = useCart();
  // The cart lives in this tab's storage: render the empty shell until the browser has read it.
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);
  // A removed line takes its focused button with it: move focus to the line that took its place,
  // or to the empty state's link, so keyboard users are never dropped at the top of the page.
  const refocus = useRef<number | null>(null);
  useEffect(() => {
    const index = refocus.current;
    if (index === null) return;
    refocus.current = null;
    const buttons = document.querySelectorAll<HTMLElement>(".cartp [data-cart-remove]");
    const target =
      buttons[Math.min(index, buttons.length - 1)] ?? document.querySelector<HTMLElement>(".cartp-empty a");
    target?.focus();
  }, [items]);

  if (!hydrated) return <div className="cartp cartp--pending" aria-hidden="true" />;

  if (items.length === 0) {
    return (
      <div className="cartp-empty">
        <EmptyState
          icon={<ShoppingBag className="h-6 w-6" strokeWidth={1.75} />}
          title="Your cart is empty"
          description="Add a sample study pack from its page to see how the cart works. Nothing is kept after you close this tab."
          action={
            <Link href={routes.products()} className="btn btn--outline btn--sm">
              Browse study packs
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="cartp">
      <section aria-labelledby="cart-items-heading">
        <div className="cartp__head">
          <h2 id="cart-items-heading" className="pg-h2">
            Items <small>{items.length}</small>
          </h2>
          <button
            type="button"
            className="pp__clear"
            onClick={() => {
              refocus.current = 0;
              clearCart();
            }}
          >
            Remove all
          </button>
        </div>
        <ul className="rows">
          {items.map((item, index) => (
            <li key={item.id} className="cartp__row">
              <div className="cartp__main">
                {item.href ? (
                  <Link href={item.href} className="cartx__title">
                    {item.title}
                  </Link>
                ) : (
                  <p className="cartx__title">{item.title}</p>
                )}
                <p className="row-link__sub">
                  {[item.boardCode, item.category, item.detail].filter(Boolean).join(" · ")}
                </p>
              </div>
              <span className="cartp__price">Price not set</span>
              <button
                type="button"
                className="icon-btn"
                aria-label={`Remove ${item.title} from cart`}
                data-cart-remove
                onClick={() => {
                  refocus.current = index;
                  removeItem(item.id);
                }}
              >
                <Trash2 width={18} height={18} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </section>

      <aside className="cartp__sum" aria-labelledby="cart-summary-heading">
        <h2 id="cart-summary-heading" className="cartp__sum-h">
          Summary
        </h2>
        <dl className="cartp__lines">
          <div>
            <dt>Items</dt>
            <dd>{items.length}</dd>
          </div>
          <div>
            <dt>Total</dt>
            <dd>Not set</dd>
          </div>
        </dl>
        <p className="sample-note">Prices and currency are not decided, so there is no total.</p>
        <button type="button" className="btn btn--primary btn--block" disabled aria-describedby="checkout-why">
          Checkout not available
        </button>
        <p id="checkout-why" className="sample-note">
          Checkout isn&rsquo;t available in this prototype: there are no payments, orders or accounts yet.
        </p>
      </aside>
    </div>
  );
}
