"use client";

import { useCart } from "@/context/cart-provider";
import { useOwnedIds } from "@/lib/account/owned-items";
import { lineProductId, needsOptions, optionsHref, productSavedItem, simpleCartItem, type StoreProduct } from "@/lib/commerce/store-product";
import { routes } from "@/lib/routes";
import { useHydrated } from "@/lib/tab-store";
import { toggleSaved, useWishlist } from "@/lib/wishlist";
import { Bookmark, BookmarkCheck, Check, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { purchasePriceText } from "./price";
import { ProductCover } from "./product-cover";

/**
 * The storefront's product card (catalog grid, product page's related products): one design
 * everywhere. Image first: the sample cover at the card's full width, then the category, the title (the
 * card's one link, which covers the whole card), board · level · code, the price line (the
 * confirmed starting price, "From" only when options differ in price) and one purchase action. A pack
 * with options says "Choose options" and opens its page there: it is never added with options picked
 * for the buyer. A pack with nothing to choose is added directly; one that can't be bought yet offers
 * its details. Packs in the cart or already owned say so instead.
 */
export function ProductCard({ product, headingLevel = 3 }: { product: StoreProduct; headingLevel?: 2 | 3 }) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const titleId = useId();
  return (
    <article className="scard" aria-labelledby={titleId}>
      <div className="scard__media">
        <ProductCover product={product} />
      </div>
      <div className="scard__body">
        <p className="scard__cat">{product.typeTitle}</p>
        <Heading className="scard__title" id={titleId}>
          <Link href={routes.product(product.slug)} className="scard__link">
            {product.title}
          </Link>
        </Heading>
        <SaveToggle product={product} />
        <p className="scard__meta">
          {[product.boardCode, product.qualification.name, product.subject.code].filter(Boolean).join(" · ")}
        </p>
        <div className="scard__buy">
          <span className="scard__price pc-tabular">{purchasePriceText(product.purchase)}</span>
          <CardAction product={product} />
        </div>
      </div>
    </article>
  );
}

function CardAction({ product }: { product: StoreProduct }) {
  const { items, addItem, openCart } = useCart();
  const owned = useOwnedIds();
  const hydrated = useHydrated();
  // Owning a pack with options (bought before they were recorded) doesn't stop buying other options.
  const isOwned = hydrated && owned.includes(product.slug) && !needsOptions(product);
  const inCart = hydrated && items.some((item) => lineProductId(item) === product.slug);

  if (isOwned) {
    return (
      <Link href={routes.learnLibrary("products")} className="scard__state" aria-label={`Owned: open ${product.title} in My Library`}>
        <Check width={16} height={16} strokeWidth={2.4} aria-hidden="true" />
        Owned
      </Link>
    );
  }
  if (inCart) {
    return (
      <button type="button" className="scard__state" onClick={openCart} aria-label={`In cart: view your cart with ${product.title}`}>
        <Check width={16} height={16} strokeWidth={2.4} aria-hidden="true" />
        In cart
      </button>
    );
  }
  if (needsOptions(product)) {
    return (
      <Link href={optionsHref(product)} className="btn btn--outline btn--sm scard__act" aria-label={`Choose options for ${product.title}`}>
        Choose options
      </Link>
    );
  }
  if (product.purchase.kind !== "simple") {
    return (
      <Link href={routes.product(product.slug)} className="btn btn--neutral btn--sm scard__act" aria-label={`View details: ${product.title}`}>
        View details
      </Link>
    );
  }
  return (
    <button
      type="button"
      className="btn btn--primary btn--sm scard__act"
      aria-label={`Add to cart: ${product.title}`}
      onClick={() => addItem(simpleCartItem(product))}
    >
      <ShoppingBag width={16} height={16} strokeWidth={2} aria-hidden="true" />
      Add to cart
    </button>
  );
}

/**
 * Save / Saved: a bare bookmark beside the category and title (never on the cover), a pressed toggle
 * named by the product with a 44px target, saved in this tab's wishlist.
 */
export function SaveToggle({ product, className = "scard__save" }: { product: StoreProduct; className?: string }) {
  const saved = useWishlist();
  const hydrated = useHydrated();
  const [announce, setAnnounce] = useState("");
  const isSaved = hydrated && saved.some((entry) => entry.id === product.slug);
  return (
    <span className={className}>
      <button
        type="button"
        className="icon-btn savetog"
        aria-pressed={isSaved}
        aria-label={`Save ${product.title}`}
        title={isSaved ? "Saved to your wishlist" : "Save to your wishlist"}
        onClick={() => {
          const now = toggleSaved(productSavedItem(product));
          setAnnounce(now ? `Saved ${product.title} to your wishlist.` : `Removed ${product.title} from your wishlist.`);
        }}
      >
        {isSaved ? (
          <BookmarkCheck width={20} height={20} strokeWidth={2} aria-hidden="true" />
        ) : (
          <Bookmark width={20} height={20} strokeWidth={2} aria-hidden="true" />
        )}
      </button>
      <span className="sr-only" role="status">
        {announce}
      </span>
    </span>
  );
}
