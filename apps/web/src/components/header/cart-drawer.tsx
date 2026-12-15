"use client";

import { CartLine } from "@/components/cart/cart-line";
import { OrderTotals } from "@/components/cart/order-totals";
import { CartSuggestions } from "@/components/store/cart-suggestions";
import { hasPricedLine, needsReselection } from "@/lib/cart-lines";
import { useCart } from "@/context/cart-provider";
import { CART_RULES } from "@/data/commerce";
import { useOwnedIds } from "@/lib/account/owned-items";
import { routes } from "@/lib/routes";
import { EmptyState, ModalDialog } from "@papacambridge/ui";
import { Check, ShoppingBag } from "lucide-react";
import Link from "next/link";

/**
 * The cart drawer: opens when something is added (or from the header). It says whether the item
 * was added or was already in the cart (updated, never a second copy), lists the lines with their
 * sample prices in US dollars (printed copies with their quantity), and leads to the demo checkout,
 * the cart page or back to shopping. Below those, it suggests up to two
 * packs for the same syllabus (never added for you), so checkout stays in front.
 */
export function CartDrawer() {
  const { items, isOpen, closeCart, removeItem, setQuantity, lastChange } = useCart();
  const owned = useOwnedIds();
  const changed = lastChange ? items.find((item) => item.id === lastChange.id) : undefined;
  const blocked = CART_RULES.ownedItems === "block-checkout" && items.some((item) => owned.includes(item.id));
  const stale = items.some((item) => needsReselection(item));

  return (
    <ModalDialog
      open={isOpen}
      onOpenChange={(next) => {
        if (!next) closeCart();
      }}
      title="Your cart"
      description="Prototype: sample items with sample prices in US dollars, kept in this tab only. Nothing is charged."
      placement="drawer-right"
    >
      <div className="cdrawer">
        {items.length === 0 ? (
          <EmptyState
            icon={<ShoppingBag className="h-6 w-6" strokeWidth={1.75} />}
            title="Your cart is empty"
            description="Add a product or a course to see how the cart works."
            action={
              <Link href={routes.products()} onClick={closeCart} className="btn btn--outline btn--sm">
                Browse products
              </Link>
            }
          />
        ) : (
          <>
            {changed && lastChange ? (
              <p className="cdrawer__notice" role="status">
                <Check width={18} height={18} strokeWidth={2.2} aria-hidden="true" />
                {lastChange.change === "added"
                  ? `Added ${changed.title}.`
                  : changed.format === "printed"
                    ? `Added another copy of ${changed.title}.`
                    : `${changed.title} was already in your cart, so we updated it instead of adding it twice.`}
              </p>
            ) : null}
            <ul className="clines clines--drawer">
              {items.map((item) => (
                <CartLine
                  key={item.id}
                  item={item}
                  variant="drawer"
                  owned={owned.includes(item.id)}
                  onRemove={() => removeItem(item.id)}
                  onQuantity={(quantity) => setQuantity(item.id, quantity)}
                  onNavigate={closeCart}
                />
              ))}
            </ul>
          </>
        )}

        {items.length > 0 ? (
          <div className="cdrawer__foot">
            <OrderTotals items={items} />
            {stale ? (
              <p className="cartp__blocked" role="note">
                Update or remove the lines that can&rsquo;t be bought as they are to continue.
              </p>
            ) : blocked ? (
              <p className="cartp__blocked" role="note">
                Remove the item the demo account already owns to continue (prototype scenario).
              </p>
            ) : (
              <Link href={routes.checkout()} onClick={closeCart} className="btn btn--primary btn--block">
                Checkout
              </Link>
            )}
            <Link href={routes.cart()} onClick={closeCart} className="btn btn--outline btn--block">
              View cart
            </Link>
            <button type="button" className="cdrawer__continue" onClick={closeCart}>
              Continue shopping
            </button>
            <p className="sample-note">
              {hasPricedLine(items) ? "Sample prices in US dollars." : "Nothing here has a price yet."} Demo checkout only: no payment is taken.
            </p>
          </div>
        ) : null}
        {items.length > 0 ? <CartSuggestions owned={owned} onNavigate={closeCart} /> : null}
      </div>
    </ModalDialog>
  );
}
