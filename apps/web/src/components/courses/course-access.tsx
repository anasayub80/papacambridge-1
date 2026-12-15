"use client";

import { SaveButton } from "@/components/wishlist/save-button";
import { useCart } from "@/context/cart-provider";
import { routes } from "@/lib/routes";
import { useHydrated } from "@/lib/tab-store";
import { Check, ShoppingBag } from "lucide-react";
import Link from "next/link";

export interface CourseAccessProps {
  slug: string;
  title: string;
  board: string;
  boardCode: string;
  /** "Past-Paper Solving Course". */
  category: string;
  context: string;
  code?: string;
  subject: string;
  art: string;
  /** False outside the fixture environment: no course price is confirmed, so only Save is offered (D2). */
  onSale: boolean;
}

/**
 * The course page's access actions (Phase 1A.7): Add to cart for the demo checkout, and Save. A
 * course is one line in the cart: adding it again never adds a second copy. Nothing grants access;
 * the reason is beside the button. Where no course can be bought (`onSale` false), only Save.
 */
export function CourseAccess({ slug, title, board, boardCode, category, context, code, subject, art, onSale }: CourseAccessProps) {
  const { items, addItem } = useCart();
  const hydrated = useHydrated();
  const inCart = hydrated && items.some((item) => item.id === slug);
  const href = routes.course(slug);

  return (
    <div className="cdp__buy">
      {!onSale ? null : inCart ? (
        <Link href={routes.cart()} className="btn btn--outline cdp__cta">
          <Check width={18} height={18} strokeWidth={2.2} aria-hidden="true" />
          In your cart · View cart
        </Link>
      ) : (
        <button
          type="button"
          className="btn btn--primary cdp__cta"
          aria-describedby="access-why"
          onClick={() =>
            addItem({
              id: slug,
              kind: "course",
              title,
              board,
              boardCode,
              category,
              context,
              subject,
              ...(code ? { code } : {}),
              art,
              href,
            })
          }
        >
          <ShoppingBag width={18} height={18} strokeWidth={2} aria-hidden="true" />
          Add to cart
        </button>
      )}
      <SaveButton
        item={{ id: slug, kind: "course", title, board, boardCode, context, category, href, subject, art, ...(code ? { code } : {}) }}
      />
    </div>
  );
}
