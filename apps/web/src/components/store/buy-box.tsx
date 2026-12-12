"use client";

import { SaveButton } from "@/components/wishlist/save-button";
import { useCart } from "@/context/cart-provider";
import { optionsDetail, productSavedItem, subjectLabelOf } from "@/lib/commerce/store-product";
import { routes } from "@/lib/routes";
import { Check, FileText, Library, ShieldCheck, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useRef } from "react";
import { OptionPicker } from "./option-picker";
import { usePurchase } from "./purchase";

/**
 * The product page's purchase column: category, title, board and subject, price line, a one-line
 * description, the paper options, then Add to cart (or Update cart / View cart / Owned) with Save
 * beside it, and three short facts about access. Unknowns are said once, in one line, rather than
 * as a box of "Not set" fields.
 */
export function BuyBox({
  description,
  subjectHref,
  categoryHref,
  plansHref,
}: {
  description: string;
  subjectHref: string;
  categoryHref: string;
  plansHref: string;
}) {
  const purchase = usePurchase();
  const { product, chosen, setChosen, inCart, changed, owned, showError, addToCart } = purchase;
  const { openCart } = useCart();
  const firstOption = useRef<HTMLInputElement>(null);
  const hasOptions = product.options.length > 0;
  const noun = product.optionsLabel.toLowerCase();
  const detail = optionsDetail(product, chosen);

  const add = () => {
    if (!addToCart()) firstOption.current?.focus();
  };

  return (
    <div className="sbuy">
      <p className="sbuy__cat">
        <Link href={categoryHref}>{product.typeTitle}</Link>
      </p>
      <h1 className="sbuy__title">{product.title}</h1>
      <p className="sbuy__ctx">
        <Link href={subjectHref}>
          {product.boardCode} {product.qualification.name} · {subjectLabelOf(product)}
        </Link>
      </p>
      <div className="sbuy__price">
        <span className="sbuy__amount">Price not set</span>
        <span className="tag tag--amber">Sample product</span>
      </div>
      <p className="sbuy__lede">{description}</p>

      {owned ? (
        <div className="sbuy__owned" role="note">
          <Check width={20} height={20} strokeWidth={2.4} aria-hidden="true" />
          <div>
            <p className="sbuy__owned-h">You already own this pack</p>
            <p>A sample purchase on the demo account. It is in My Library, so it can&rsquo;t be added again.</p>
            <Link className="link-arrow" href={routes.learnLibrary("products")}>
              Open My Library
            </Link>
          </div>
        </div>
      ) : (
        <>
          {hasOptions ? (
            <OptionPicker
              id="options"
              legend={`Choose ${noun}`}
              product={product}
              chosen={chosen}
              onChange={setChosen}
              firstRef={firstOption}
              error={showError ? `Choose at least one ${noun.replace(/s$/, "")} to add this pack.` : null}
            />
          ) : null}

          <div className="sbuy__actions" id="buy-actions">
            {inCart && !changed ? (
              <button type="button" className="btn btn--primary sbuy__main" onClick={openCart}>
                <Check width={18} height={18} strokeWidth={2.4} aria-hidden="true" />
                In your cart · View cart
              </button>
            ) : (
              <button type="button" className="btn btn--primary sbuy__main" onClick={add}>
                <ShoppingBag width={18} height={18} strokeWidth={2} aria-hidden="true" />
                {inCart ? "Update cart" : "Add to cart"}
              </button>
            )}
            <SaveButton item={productSavedItem(product)} />
          </div>
          {inCart && detail ? (
            <p className="sbuy__state" role="status">
              {changed ? "Your changes aren’t in the cart yet: choose Update cart to keep them." : `In your cart: ${detail}.`}
            </p>
          ) : null}
        </>
      )}

      <ul className="sbuy__facts">
        <li>
          <FileText width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
          <span>Digital study pack. Price, file format and delivery are not decided yet.</span>
        </li>
        <li>
          <Library width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
          <span>
            Student Plans:{" "}
            <Link href={plansHref} aria-label="Not included: compare the Student Plans">
              Not included
            </Link>
            . Study packs are sold separately.
          </span>
        </li>
        <li>
          <ShieldCheck width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
          <span>Demo checkout only: no payment is taken. The cart and wishlist keep sample items in this tab only.</span>
        </li>
      </ul>
    </div>
  );
}
