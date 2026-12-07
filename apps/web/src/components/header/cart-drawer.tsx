"use client";

import { useCart, type PrototypeCartItem } from "@/context/cart-provider";
import { SHOW_PROTOTYPE_QA_CONTROLS } from "@/lib/prototype-qa";
import { Badge, Button, EmptyState, ModalDialog } from "@papacambridge/ui";
import { ShoppingBag, Trash2 } from "lucide-react";
import Link from "next/link";

// Reviewer-only fixture so the populated cart state can be checked before commerce UI exists.
const SAMPLE_CART_ITEM: PrototypeCartItem = {
  id: "sample-res-0580-topical",
  title: "IGCSE Mathematics 0580 — Topical Solved Pack (Synthetic)",
  boardCode: "CAIE",
  category: "Study pack",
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
      description="Prototype preview only — pricing and checkout are not enabled in Phase 1A.1."
      placement="drawer-right"
    >
      <div className="flex h-full flex-col justify-between p-5">
        {items.length === 0 ? (
          <EmptyState
            icon={<ShoppingBag className="h-6 w-6" strokeWidth={1.75} />}
            title="Your cart is empty"
            description="Paid study packs, books and standalone courses will appear here when commerce flows are built in later phases."
            action={
              <div className="flex flex-col items-center gap-2">
                <Link
                  href="/preview/products"
                  onClick={closeCart}
                  className="inline-flex h-9 items-center justify-center rounded-[var(--radius-sm)] border border-border px-3.5 text-[13px] font-medium text-text hover:bg-hover"
                >
                  Browse product categories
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
              <Badge tone="neutral">Synthetic prototype items</Badge>
              <button
                type="button"
                onClick={clearCart}
                className="text-[12px] text-muted underline underline-offset-2 hover:text-text cursor-pointer"
              >
                Clear all
              </button>
            </div>
            <ul className="divide-y divide-border border-y border-border">
              {items.map((item) => (
                <li key={item.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="text-[14px] font-medium text-text">{item.title}</p>
                    <p className="mt-0.5 text-[12px] text-muted">
                      {item.boardCode} · {item.category}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove ${item.title} from cart`}
                    onClick={() => removeItem(item.id)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-muted hover:bg-hover hover:text-text cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-6 border-t border-border pt-4 space-y-3">
          <p className="text-[12px] leading-relaxed text-muted">
            UI prototype notice: no live payment gateway, order processing or unapproved pricing is active in Phase 1A.1.
          </p>
          <Button variant="accent" className="w-full" disabled>
            Checkout available in later phase
          </Button>
        </div>
      </div>
    </ModalDialog>
  );
}
