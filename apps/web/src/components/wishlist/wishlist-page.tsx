"use client";

import { CartArt } from "@/components/cart/cart-art";
import { useBoard } from "@/context/board-provider";
import { useCart } from "@/context/cart-provider";
import { COURSES_ON_SALE, PURCHASE_UNAVAILABLE } from "@/lib/commerce/availability";
import { routes } from "@/lib/routes";
import { useHydrated } from "@/lib/tab-store";
import { removeSaved, useWishlist, type SavedItem } from "@/lib/wishlist";
import { EmptyState } from "@papacambridge/ui";
import { ArrowRight, Bookmark, Check, ShoppingBag, SlidersHorizontal, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

interface BoardGroup {
  board: string;
  boardCode: string;
  items: SavedItem[];
}

/** Saved items grouped by exam board, the student's current board first, then in saved order. */
export function groupByBoard(items: readonly SavedItem[], activeBoard: string): BoardGroup[] {
  const groups = new Map<string, BoardGroup>();
  for (const item of items) {
    const group = groups.get(item.board) ?? { board: item.board, boardCode: item.boardCode, items: [] };
    group.items.push(item);
    groups.set(item.board, group);
  }
  const list = [...groups.values()];
  return [...list.filter((group) => group.board === activeBoard), ...list.filter((group) => group.board !== activeBoard)];
}

/**
 * The wishlist (Phase 1A.7C): study packs and courses saved in this tab, grouped by board. Each
 * line opens its page, a course can go straight to the cart, and a pack opens its paper choice
 * first. Removing keeps keyboard focus in the list. Nothing is synced or sent anywhere.
 */
/** How each saved product can be bought, from the shop's own model (`StoreProduct.purchase`); absent = not on sale. */
export type WishlistPurchase = Readonly<Record<string, "configurable" | "simple">>;

/**
 * `purchasable` lists the products that can be bought, by slug, as the page reads them on the server.
 * Only a product with options gets "Choose papers" (its page's options section); any other product
 * links to its page, and one that can't be bought says so (QA-35).
 */
export function WishlistContents({ purchasable = {} }: { readonly purchasable?: WishlistPurchase } = {}) {
  const saved = useWishlist();
  const hydrated = useHydrated();
  // The header's board comes first; nothing is called "your board" until one is chosen.
  const { selectedBoardSlug: boardSlug, selectedBoard: board } = useBoard();
  const { items: cartItems, addItem } = useCart();
  const [notice, setNotice] = useState("");
  const refocus = useRef<number | null>(null);

  useEffect(() => {
    const index = refocus.current;
    if (index === null) return;
    refocus.current = null;
    const buttons = document.querySelectorAll<HTMLElement>("[data-saved-remove]");
    const target = buttons[Math.min(index, buttons.length - 1)] ?? document.querySelector<HTMLElement>("#wl-empty a");
    target?.focus();
  }, [saved]);

  if (!hydrated) return <div className="wlist wlist--pending" aria-hidden="true" />;

  if (!saved.length) {
    return (
      <div className="wlist" id="wl-empty">
        <p className="sr-only" role="status">
          {notice}
        </p>
        <EmptyState
          icon={<Bookmark width={28} height={28} strokeWidth={1.8} aria-hidden="true" />}
          title="Nothing saved yet"
          description="Use Save on a product or course to keep it here while you decide. Past papers aren’t saved here: open them from your board."
          action={
            <div className="ph__ctas">
              <Link className="btn btn--primary" href={routes.products()}>
                Browse products
              </Link>
              <Link className="btn btn--outline" href={routes.courses()}>
                Explore courses
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  const groups = groupByBoard(saved, boardSlug ?? "");
  const order = groups.flatMap((group) => group.items);

  function remove(item: SavedItem) {
    refocus.current = order.findIndex((entry) => entry.id === item.id);
    removeSaved(item.id);
    setNotice(`Removed ${item.title} from your wishlist.`);
  }

  return (
    <div className="wlist">
      <div className="wlist__bar">
        <p className="wlist__count">
          <b className="pc-tabular">{saved.length}</b> saved {saved.length === 1 ? "item" : "items"}
        </p>
        <Link className="link-arrow" href={routes.cart()}>
          View cart
        </Link>
      </div>
      <p className="sr-only" role="status">
        {notice}
      </p>
      {groups.map((group) => {
        const headingId = `wl-${group.board}`;
        return (
          <section key={group.board} className="wlist__group" aria-labelledby={headingId}>
            <h2 className="wlist__h2" id={headingId}>
              {group.boardCode || group.board.toUpperCase()}
              {group.board === boardSlug ? (
                <>
                  <span className="sr-only">, </span>
                  <span className="tag tag--accent">Your board</span>
                </>
              ) : null}
            </h2>
            <ul className="clines">
              {group.items.map((item) => {
                const inCart = cartItems.some((line) => line.id === item.id);
                return (
                  <li key={item.id} className="cline cline--saved">
                    <CartArt item={{ ...item, kind: item.kind === "course" ? "course" : "product" }} />
                    <div className="cline__main">
                      <p className="cline__kind">{item.kind === "course" ? "Video course" : "Product"}</p>
                      <p className="cline__title">
                        <Link href={item.href}>{item.title}</Link>
                      </p>
                      <p className="cline__ctx">
                        {item.context}
                        {item.category ? ` · ${item.category}` : ""}
                      </p>
                      {(item.kind === "product" && !purchasable[item.id]) || (item.kind === "course" && !COURSES_ON_SALE) ? (
                        <p className="cline__flag">{PURCHASE_UNAVAILABLE}</p>
                      ) : null}
                      <div className="cline__actions">
                        {inCart ? (
                          <Link className="cline__act" href={routes.cart()}>
                            <Check width={16} height={16} strokeWidth={2} aria-hidden="true" />
                            In your cart
                          </Link>
                        ) : item.kind === "course" && COURSES_ON_SALE ? (
                          <button
                            type="button"
                            className="cline__act"
                            aria-label={`Add ${item.title} to cart`}
                            onClick={() =>
                              addItem({
                                id: item.id,
                                kind: "course",
                                title: item.title,
                                board: item.board,
                                boardCode: item.boardCode,
                                category: item.category,
                                context: item.context,
                                href: item.href,
                                ...(item.code ? { code: item.code } : {}),
                                ...(item.subject ? { subject: item.subject } : {}),
                                ...(item.art ? { art: item.art } : {}),
                              })
                            }
                          >
                            <ShoppingBag width={16} height={16} strokeWidth={2} aria-hidden="true" />
                            Add to cart
                          </button>
                        ) : item.kind === "course" ? (
                          <Link className="cline__act" href={item.href} aria-label={`View ${item.title}`}>
                            <ArrowRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
                            View course
                          </Link>
                        ) : purchasable[item.id] === "configurable" ? (
                          <Link className="cline__act" href={`${item.href}#options`} aria-label={`Choose papers for ${item.title}`}>
                            <SlidersHorizontal width={16} height={16} strokeWidth={2} aria-hidden="true" />
                            Choose papers
                          </Link>
                        ) : (
                          <Link className="cline__act" href={item.href} aria-label={`View ${item.title}`}>
                            <ArrowRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
                            View product
                          </Link>
                        )}
                        <button
                          type="button"
                          className="cline__act cline__act--remove"
                          aria-label={`Remove ${item.title} from wishlist`}
                          data-saved-remove=""
                          onClick={() => remove(item)}
                        >
                          <X width={16} height={16} strokeWidth={2} aria-hidden="true" />
                          Remove
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      {board && !groups.some((group) => group.board === boardSlug) ? (
        <p className="wlist__other">
          Nothing saved for {board.code} yet. <Link href={routes.products()}>Browse products</Link>
        </p>
      ) : null}
    </div>
  );
}
