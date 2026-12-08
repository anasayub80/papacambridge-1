"use client";

import { useCart, type PrototypeCartItem } from "@/context/cart-provider";
import { SHOW_PROTOTYPE_QA_CONTROLS } from "@/lib/prototype-qa";
import { routes } from "@/lib/routes";
import { Badge, Button, EmptyState, ModalDialog } from "@papacambridge/ui";
import { ShoppingBag, Trash2 } from "lucide-react";
import Link from "next/link";

// Reviewer-only fixture so the populated cart state can be checked without visiting a product.
const SAMPLE_CART_ITEM: PrototypeCartItem = {
  id: "caie-igcse-mathematics-0580-topical-papers",
  title: "Mathematics 0580 Topical Past Papers",
  boardCode: "CAIE",
  category: "Topical Past Papers",
  href: routes.product("caie-igcse-mathematics-0580-topical-papers"),
};

export function CartDrawer() {
  const { items, isOpen, closeCart, addItem, removeItem, clearCart } = useCart();

  return (
    <ModalDialog
      open={isOpen}
      onOpenChange={(next) => {
        if (!next) closeCart();
      }}
      title="Study Cart"
      description="Prototype: items stay in this tab only. Prices and checkout are not set up."
      placement="drawer-right"
    >
      <div className="flex h-full flex-col justify-between p-6">
        {items.length === 0 ? (
          <EmptyState
            icon={<ShoppingBag className="h-6 w-6" strokeWidth={1.75} />}
            title="Your cart is empty"
            description="Add a sample study pack from its page to see how the cart works."
            action={
              <div className="flex flex-col items-center gap-2">
                <Link href={routes.products()} onClick={closeCart} className="btn btn--outline btn--sm">
                  Browse study packs
                </Link>
                {SHOW_PROTOTYPE_QA_CONTROLS ? (
                  <button
                    type="button"
                    onClick={() => addItem(SAMPLE_CART_ITEM)}
                    className="text-[12px] text-muted underline underline-offset-2 hover:text-text cursor-pointer"
                  >
                    Preview with a sample item
                  </button>
                ) : null}
              </div>
            }
          />
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Badge tone="neutral">Sample items</Badge>
              <button
                type="button"
                onClick={clearCart}
                className="text-[12px] text-muted underline underline-offset-2 hover:text-text cursor-pointer"
              >
                Clear all
              </button>
            </div>
            <ul className="divide-y divide-line-2 border-y border-line-2">
              {items.map((item) => (
                <li key={item.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    {item.href ? (
                      <Link href={item.href} onClick={closeCart} className="cartx__title">
                        {item.title}
                      </Link>
                    ) : (
                      <p className="cartx__title">{item.title}</p>
                    )}
                    <p className="mt-0.5 text-[12px] text-muted">
                      {[item.boardCode, item.category, item.detail].filter(Boolean).join(" · ")}
                    </p>
                    <p className="mt-0.5 text-[12px] text-muted">Price not set</p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove ${item.title} from cart`}
                    onClick={() => removeItem(item.id)}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-gray-100 hover:text-text cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
            <Link href={routes.cart()} onClick={closeCart} className="btn btn--outline btn--sm btn--block">
              View cart
            </Link>
          </div>
        )}

        <div className="mt-6 border-t border-line-2 pt-4 space-y-3">
          <p className="text-[12px] leading-relaxed text-muted">
            Checkout isn&rsquo;t available in this prototype: there are no prices, payments or orders yet.
          </p>
          <Button variant="accent" className="w-full" disabled>
            Checkout not available
          </Button>
        </div>
      </div>
    </ModalDialog>
  );
}
