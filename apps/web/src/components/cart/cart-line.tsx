"use client";

import { CART_RULES, formatUsd, spokenSampleAmount } from "@/data/commerce";
import { itemKind, lineQuantity, type PrototypeCartItem } from "@/lib/cart-model";
import { PURCHASE_UNAVAILABLE } from "@/lib/commerce/availability";
import { accessText, contextText, editHref, kindLabel, lineSampleAmount, reselectReason, unavailableLine, wholeSubjectNow } from "@/lib/cart-lines";
import { Bookmark, Minus, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { CartArt } from "./cart-art";

export type CartLineVariant = "page" | "drawer" | "summary";

export interface CartLineProps {
  item: PrototypeCartItem;
  variant?: CartLineVariant;
  /** Prototype scenario: the demo account already owns this item. */
  owned?: boolean;
  onRemove?: () => void;
  onSaveForLater?: () => void;
  onQuantity?: (quantity: number) => void;
  /** Closes the drawer when a link inside it is followed. */
  onNavigate?: () => void;
  /** Keeps ids unique when the same line is rendered twice (checkout's phone and desktop summaries). */
  idScope?: string;
}

/**
 * One cart line, shared by the cart page, the drawer, the demo checkout and the demo confirmation:
 * artwork, kind, title, board context, the chosen options group by group (a pack's variation
 * summary), access and a sample amount. Actions only where they make sense: Edit options for packs
 * with options, reopening the page with this line's choices (Change session for Pro), quantity
 * for printed copies only, Save for later for packs and courses, and Remove. A Pro line that can't
 * be ordered (saved with a duration, or its session is no longer on sale) says why, has no amount
 * and offers Choose session instead; so does a pack saved before its options changed (Edit options).
 */
export function CartLine({ item, variant = "page", owned = false, onRemove, onSaveForLater, onQuantity, onNavigate, idScope }: CartLineProps) {
  const kind = itemKind(item);
  const amount = lineSampleAmount(item);
  const quantity = lineQuantity(item);
  const edit = variant === "summary" ? null : editHref(item);
  const context = contextText(item);
  const titleId = `cline-${idScope ?? variant}-${item.id}`.replace(/[^a-zA-Z0-9_-]/g, "-");
  const printed = item.format === "printed";
  const reselect = reselectReason(item);
  // Saved by paper before the product covered the whole subject: it has no options left to edit.
  const addAgain = wholeSubjectNow(item);

  return (
    <li className={`cline cline--${variant}${owned || reselect ? " cline--owned" : ""}`} data-kind={kind} data-stale={reselect ? "" : undefined}>
      <CartArt item={item} size={variant === "page" ? "md" : "sm"} />
      <div className="cline__main">
        <p className="cline__kind">{kindLabel(item)}</p>
        <p className="cline__title" id={titleId}>
          {item.href && variant !== "summary" ? (
            <Link href={item.href} onClick={onNavigate}>
              {item.title}
            </Link>
          ) : (
            item.title
          )}
        </p>
        {context ? <p className="cline__ctx">{context}</p> : null}
        <dl className="cline__facts">
          {item.summary?.length ? (
            item.summary.map((line) => (
              <div key={line.label}>
                <dt>{line.label}</dt>
                <dd>{line.value}</dd>
              </div>
            ))
          ) : item.detail ? (
            <div>
              <dt>{item.optionsLabel ?? "Options"}</dt>
              <dd>{item.detail}</dd>
            </div>
          ) : null}
          <div data-fact="access">
            <dt>{kind === "pro" ? "Access" : kind === "course" ? "Access" : "Format"}</dt>
            <dd>{accessText(item)}</dd>
          </div>
          {printed && variant === "summary" ? (
            <div>
              <dt>Quantity</dt>
              <dd className="pc-tabular">{quantity}</dd>
            </div>
          ) : null}
        </dl>
        {reselect ? (
          <p className="cline__flag" id={`${titleId}-stale`}>
            {reselect}
          </p>
        ) : null}
        {owned ? (
          <p className="cline__flag">
            {CART_RULES.ownedItems === "block-checkout"
              ? "Already in the demo account’s library (a sample purchase or test scenario). Remove it to place the demo order."
              : "Already in the demo account’s library (a sample purchase or test scenario)."}
          </p>
        ) : null}

        {variant !== "summary" ? (
          <div className="cline__actions">
            {printed && onQuantity ? (
              <span className="qty" role="group" aria-label={`Quantity for ${item.title}`}>
                <button
                  type="button"
                  className="qty__btn"
                  aria-label="Decrease quantity"
                  aria-disabled={quantity <= 1}
                  onClick={() => quantity > 1 && onQuantity(quantity - 1)}
                >
                  <Minus width={16} height={16} strokeWidth={2.2} aria-hidden="true" />
                </button>
                <output className="qty__n pc-tabular" aria-live="polite">
                  {quantity}
                </output>
                <button
                  type="button"
                  className="qty__btn"
                  aria-label="Increase quantity"
                  aria-disabled={quantity >= CART_RULES.maxPrintedQuantity}
                  onClick={() => quantity < CART_RULES.maxPrintedQuantity && onQuantity(quantity + 1)}
                >
                  <Plus width={16} height={16} strokeWidth={2.2} aria-hidden="true" />
                </button>
              </span>
            ) : null}
            {edit ? (
              <Link
                className={`cline__act${reselect ? " cline__act--strong" : ""}`}
                href={edit}
                onClick={onNavigate}
                aria-describedby={titleId}
              >
                <Pencil width={15} height={15} strokeWidth={2} aria-hidden="true" />
                {addAgain ? "Add again" : "Edit options"}
              </Link>
            ) : null}
            {onSaveForLater && kind !== "pro" && !printed && variant === "page" ? (
              <button type="button" className="cline__act" onClick={onSaveForLater} aria-describedby={titleId}>
                <Bookmark width={15} height={15} strokeWidth={2} aria-hidden="true" />
                Save for later
              </button>
            ) : null}
            {onRemove ? (
              <button
                type="button"
                className="cline__act cline__act--remove"
                aria-label={`Remove ${item.title} from cart`}
                data-cart-remove
                onClick={onRemove}
              >
                <Trash2 width={15} height={15} strokeWidth={2} aria-hidden="true" />
                <span aria-hidden="true">Remove</span>
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
      {amount === null ? (
        <p className="cline__price cline__price--none">
          <span>No amount</span>
          <small>{unavailableLine(item)?.label ?? (reselect ? (addAgain ? "Add it again first" : "Choose options first") : PURCHASE_UNAVAILABLE)}</small>
        </p>
      ) : (
        <p className="cline__price">
          <span className="pc-tabular" aria-hidden="true">
            {formatUsd(amount)}
          </span>
          <span className="sr-only">
            {printed && quantity > 1 ? `${quantity} copies, ${spokenSampleAmount(amount)}` : spokenSampleAmount(amount)}
          </span>
          <small aria-hidden="true">{printed && quantity > 1 ? `${quantity} × ${formatUsd(amount / quantity)} · sample` : "Sample price"}</small>
        </p>
      )}
    </li>
  );
}
