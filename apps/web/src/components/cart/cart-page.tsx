"use client";

import { useCart } from "@/context/cart-provider";
import { CART_RULES } from "@/data/commerce";
import { PLANS_COMPARE_HREF, STUDENT_PLANS } from "@/data/pricing";
import { itemKind, type PrototypeCartItem } from "@/lib/cart-model";
import { hasPricedLine, needsReselection, sampleSubtotal } from "@/lib/cart-lines";
import { formatUsd } from "@/data/commerce";
import { useOwnedIds } from "@/lib/account/owned-items";
import { routes } from "@/lib/routes";
import { useHydrated } from "@/lib/tab-store";
import { toggleSaved, useWishlist } from "@/lib/wishlist";
import { EmptyState } from "@papacambridge/ui";
import { ArrowRight, Bookmark, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CartLine } from "./cart-line";
import { CartScenarios } from "./cart-scenarios";
import { OrderTotals, SampleAmountsNote } from "./order-totals";

/** Where "Continue shopping" goes: the catalogue of the most recently added item. */
export function continueShoppingHref(items: readonly PrototypeCartItem[]): string {
  const last = items[items.length - 1];
  if (!last) return routes.products();
  const kind = itemKind(last);
  return kind === "course" ? routes.courses() : kind === "pro" ? PLANS_COMPARE_HREF : routes.products();
}

/** The item's wishlist record, for "Save for later". */
function toSaved(item: PrototypeCartItem) {
  return {
    id: item.id,
    kind: itemKind(item) === "course" ? ("course" as const) : ("product" as const),
    title: item.title,
    board: item.board ?? item.boardCode.toLowerCase(),
    boardCode: item.boardCode,
    context: item.context ?? "",
    category: item.category,
    href: item.href ?? routes.products(),
    ...(item.code ? { code: item.code } : {}),
    ...(item.subject ? { subject: item.subject } : {}),
    ...(item.art ? { art: item.art } : {}),
  };
}

/**
 * The full cart (Phase 1A.7): lines on the left, the order summary on the right (it follows the
 * lines on narrow screens, with a compact total and Checkout above the lines so checkout is always
 * near, and nothing sticky that could cover a line). Sample amounts only; nothing is charged.
 */
export function CartContents() {
  const { items, removeItem, clearCart, setQuantity } = useCart();
  const owned = useOwnedIds();
  const saved = useWishlist();
  const hydrated = useHydrated();
  const [notice, setNotice] = useState("");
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

  const ownedIds = new Set(owned);
  const owns = CART_RULES.ownedItems === "block-checkout" && items.some((item) => ownedIds.has(item.id));
  // A line that can't be bought as it is (options to choose again, or only to remove) holds checkout.
  const stale = items.some((item) => needsReselection(item));
  const blocked = owns || stale;
  const total = formatUsd(sampleSubtotal(items));
  const priced = hasPricedLine(items);

  if (items.length === 0) {
    return (
      <>
        <div className="cartp-empty">
          <EmptyState
            icon={<ShoppingBag className="h-6 w-6" strokeWidth={1.75} />}
            title="Your cart is empty"
            description="Add a product or a course to see how the cart and demo checkout work. Nothing is kept after you close this tab."
            action={
              <>
                <Link href={routes.products()} className="btn btn--outline btn--sm">
                  Browse products
                </Link>
                <Link href={routes.courses()} className="btn btn--neutral btn--sm">
                  Explore courses
                </Link>
                <Link href={PLANS_COMPARE_HREF} className="btn btn--neutral btn--sm">
                  See {STUDENT_PLANS}
                </Link>
              </>
            }
          />
          {saved.length > 0 ? (
            <p className="cartp__saved">
              <Link className="link-arrow" href={routes.wishlist()}>
                <Bookmark width={18} height={18} strokeWidth={2} aria-hidden="true" />
                Your wishlist ({saved.length})
              </Link>
            </p>
          ) : null}
        </div>
        {notice ? (
          <p className="sr-only" role="status">
            {notice}
          </p>
        ) : null}
        {process.env.PC_FIXTURES === "1" ? <CartScenarios /> : null}
      </>
    );
  }

  const checkout = blocked ? (
    <button type="button" className="btn btn--primary btn--block" disabled aria-describedby="cart-blocked">
      Proceed to checkout
    </button>
  ) : (
    <Link href={routes.checkout()} className="btn btn--primary btn--block">
      Proceed to checkout
      <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
    </Link>
  );

  return (
    <>
      <div className="cartp">
        <section aria-labelledby="cart-items-heading" className="cartp__items">
          <div className="cartp__head">
            <h2 id="cart-items-heading" className="pg-h2">
              Items <small className="pc-tabular">{items.length}</small>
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

          {/* Narrow screens: the total and checkout before the lines (the full summary follows them). */}
          <div className="cartp__quick">
            {priced ? (
              <p>
                <span>Total</span> <b className="pc-tabular">{total}</b> <span className="tag tag--amber">Sample</span>
              </p>
            ) : (
              <p>
                <span>Nothing here can be bought yet</span>
              </p>
            )}
            {blocked ? null : (
              <Link href={routes.checkout()} className="btn btn--primary btn--md">
                Checkout
              </Link>
            )}
          </div>

          <ul className="clines">
            {items.map((item, index) => (
              <CartLine
                key={item.id}
                item={item}
                owned={ownedIds.has(item.id)}
                onRemove={() => {
                  refocus.current = index;
                  removeItem(item.id);
                  setNotice(`Removed ${item.title}.`);
                }}
                onQuantity={(quantity) => setQuantity(item.id, quantity)}
                onSaveForLater={() => {
                  refocus.current = index;
                  if (!saved.some((entry) => entry.id === item.id)) toggleSaved(toSaved(item));
                  removeItem(item.id);
                  setNotice(`Moved ${item.title} to your wishlist.`);
                }}
              />
            ))}
          </ul>
          <div className="cartp__after">
            <Link className="link-arrow" href={continueShoppingHref(items)}>
              Continue shopping
              <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
            </Link>
            {saved.length > 0 ? (
              <Link className="link-arrow" href={routes.wishlist()}>
                <Bookmark width={18} height={18} strokeWidth={2} aria-hidden="true" />
                Your wishlist ({saved.length})
              </Link>
            ) : null}
          </div>
        </section>

        <aside className="cartp__sum" aria-labelledby="cart-summary-heading">
          <h2 id="cart-summary-heading" className="cartp__sum-h">
            Order summary
          </h2>
          <OrderTotals items={items} />
          {checkout}
          {stale ? (
            <p id="cart-blocked" className="cartp__blocked" role="note">
              Some lines in your cart can&rsquo;t be bought as they are. Update or remove them to continue: nothing in them
              is changed for you.
            </p>
          ) : owns ? (
            <p id="cart-blocked" className="cartp__blocked" role="note">
              Remove the item the demo account already owns to continue. This is a prototype scenario, not a decided rule.
            </p>
          ) : null}
          <SampleAmountsNote priced={priced} />
        </aside>
      </div>
      <p className="sr-only" role="status">
        {notice}
      </p>
      {process.env.PC_FIXTURES === "1" ? <CartScenarios /> : null}
    </>
  );
}
