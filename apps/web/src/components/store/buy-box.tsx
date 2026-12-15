"use client";

import { SaveButton } from "@/components/wishlist/save-button";
import type { ProductAiMarking } from "@/data/products";
import { useCart } from "@/context/cart-provider";
import { PURCHASE_UNAVAILABLE } from "@/lib/commerce/availability";
import { groupById, priceSummary, valueById, variationSummary, type OptionValue, type Variation } from "@/lib/commerce/configuration";
import { productSavedItem, subjectLabelOf } from "@/lib/commerce/store-product";
import { routes } from "@/lib/routes";
import { Check, FileText, Library, PackageCheck, ShieldCheck, ShoppingBag, Sparkles, Zap } from "lucide-react";
import Link from "next/link";
import { Configurator, missingText } from "./configurator";
import { MoneyText, PriceSummaryText } from "./price";
import { OPTIONS_ID, usePurchase } from "./purchase";

/**
 * The product page's purchase column: category, title, board and subject, the price (the starting
 * price until the choice is complete, then the exact variation's), a one-line description, the
 * pack's own options, the package detail and a summary of the choice, then Add to cart and Buy now
 * (or Update cart item / In your cart / Owned) with Save beside them, and short facts about delivery
 * and access. A pack without confirmed purchase options says so and can only be saved.
 */
export function BuyBox({
  description,
  subjectHref,
  categoryHref,
  plansHref,
  aiMarking = null,
}: {
  description: string;
  subjectHref: string;
  categoryHref: string;
  plansHref: string;
  /** The Answer Online papers this product's options include AI marking for (owner brief §4, 14 Dec 2026); null: none. */
  aiMarking?: ProductAiMarking | null;
}) {
  const purchase = usePurchase();
  const { product, config, selection, choose, notice, resolution, missing, variation, orderable, inCart, productLines, editing, changed, ownership, showMissing } =
    purchase;
  const { openCart } = useCart();
  const resolved = resolution?.status === "resolved" ? resolution : null;
  const packageGroup = config?.groups.find((group) => group.attribute === "package");
  const chosenPackage: OptionValue | undefined = packageGroup ? valueById(packageGroup, selection[packageGroup.id]?.[0] ?? "") : undefined;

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
      <div className="sbuy__price" aria-live="polite">
        {!config ? (
          <span className="sbuy__amount">{PURCHASE_UNAVAILABLE}</span>
        ) : resolved ? (
          resolved.purchasable && resolved.variation.price ? (
            <MoneyText className="sbuy__amount pc-tabular" money={resolved.variation.price} />
          ) : (
            <span className="sbuy__amount">{blockedText(resolved.blocked)}</span>
          )
        ) : (
          <PriceSummaryText className="sbuy__amount pc-tabular" price={priceSummary(config)} />
        )}
        {resolved?.variation.availability === "preorder" && resolved.purchasable ? <span className="tag tag--accent">Pre-order</span> : null}
        <span className="tag tag--amber">Sample product</span>
      </div>
      <p className="sbuy__lede">{description}</p>

      {ownership === "product" ? (
        <OwnedNote title="You already own this product" text="A sample purchase on the demo account. It is in My Library, so it can’t be added again." />
      ) : !config ? (
        <>
          <p className="sbuy__na">
            Its purchase options and price haven&rsquo;t been confirmed yet, so this product can&rsquo;t be bought. Save it to find it again later.
          </p>
          <div className="sbuy__actions" id="buy-actions">
            <SaveButton item={productSavedItem(product)} />
          </div>
        </>
      ) : (
        <>
          {editing ? (
            <div className="sbuy__editing" role="note">
              <p>
                <strong>Editing a cart item.</strong> {editing.detail ? `Was: ${editing.detail}.` : "Its options were never chosen."} Saving
                changes only this item.
              </p>
              <button type="button" className="sbuy__link" onClick={purchase.cancelEdit}>
                Stop editing
              </button>
            </div>
          ) : null}
          {ownership === "earlier" ? (
            <p className="sbuy__state">
              You bought a version of this product before its options were recorded (see{" "}
              <Link href={routes.learnLibrary("products")}>My Library</Link>). You can still buy other options.
            </p>
          ) : null}

          <Configurator id={OPTIONS_ID} config={config} selection={selection} onChoose={choose} missing={showMissing ? missing.map((g) => g.id) : []} />

          <p className="sbuy__notice" role="status">
            {notice}
          </p>
          {missing.length > 0 && !showMissing ? <p className="sbuy__hint">{missingText(missing)}</p> : null}
          {resolution?.status === "no-match" ? (
            <p className="sbuy__hint">This combination isn&rsquo;t offered. Change one of your choices.</p>
          ) : null}

          {packageGroup && chosenPackage ? (
            <PackageDetail
              name={chosenPackage.label}
              includes={variation?.includes ?? chosenPackage.includes ?? []}
              scope={scopeText(product, config, selection, packageGroup.id)}
            />
          ) : null}
          {resolved ? <SelectionSummary variation={resolved.variation} aiMarking={aiMarking} /> : null}

          {ownership === "variation" ? (
            <OwnedNote title="You already own this option" text="It is in My Library. Choose different options to buy another version." />
          ) : (
            <div className="sbuy__actions" id="buy-actions">
              {inCart && !editing ? (
                <button type="button" className="btn btn--primary sbuy__main" onClick={openCart}>
                  <Check width={18} height={18} strokeWidth={2.4} aria-hidden="true" />
                  In your cart · View cart
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn--primary sbuy__main"
                  aria-disabled={!orderable || (editing !== null && !changed) || undefined}
                  onClick={() => {
                    if (editing && !changed) return;
                    purchase.addToCart();
                  }}
                >
                  <ShoppingBag width={18} height={18} strokeWidth={2} aria-hidden="true" />
                  {editing ? "Update cart item" : "Add to cart"}
                </button>
              )}
              {!editing && orderable && !inCart ? (
                <button type="button" className="btn btn--outline sbuy__buy" onClick={purchase.buyNow}>
                  <Zap width={18} height={18} strokeWidth={2} aria-hidden="true" />
                  Buy now
                </button>
              ) : null}
              <SaveButton item={productSavedItem(product)} />
            </div>
          )}
          {resolved && !resolved.purchasable ? <p className="sbuy__state">{blockedHelp(resolved.blocked)}</p> : null}
          {productLines.length > 0 && !editing ? (
            <p className="sbuy__state">
              In your cart: {productLines.length === 1 ? "1 version of this product" : `${productLines.length} versions of this product`}.{" "}
              <Link href={routes.cart()}>Review the cart</Link>
            </p>
          ) : null}
        </>
      )}

      <ul className="sbuy__facts">
        {aiMarking ? (
          <li>
            <Sparkles width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
            <span>
              AI marking included: when your chosen papers include{" "}
              {aiMarking.papers.map((paper, index) => (
                <span key={paper.id}>
                  {index > 0 ? ", " : ""}
                  <Link href={paper.href}>{paper.label}</Link>
                </span>
              ))}{" "}
              on Answer Online, AI Mark Answer gives an AI estimate against its mark scheme, with nothing else to buy or switch on.
            </span>
          </li>
        ) : null}
        <li>
          <FileText width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
          <span>{config?.delivery ?? "Digital product. Price, file format and delivery are not confirmed yet."}</span>
        </li>
        <li>
          <Library width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
          {/* Predicted Papers are also part of the Student Plans: every plan includes one variant, more are
              bought separately (owner's final update, 15 Dec 2026). Nothing else is confirmed. */}
          {product.type === "predicted-papers" ? (
            <span>
              Student Plans:{" "}
              <Link href={plansHref} aria-label="Also with a Student Plan: compare the Student Plans">
                also available with a plan
              </Link>
              . Buying this product on its own never includes a Student Plan.
            </span>
          ) : (
            <span>
              Student Plans:{" "}
              <Link href={plansHref} aria-label="Not included: compare the Student Plans">
                Not included
              </Link>
              . Products and their packages are sold separately and never include a Student Plan.
            </span>
          )}
        </li>
        <li>
          <ShieldCheck width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
          <span>
            Demo checkout only: no payment is taken.
            {config?.source.kind === "fixture" ? " Options and prices here are test data: the prices are samples in US dollars." : ""} The cart and wishlist keep
            sample items in this tab only.
          </span>
        </li>
      </ul>
    </div>
  );
}

function OwnedNote({ title, text }: { title: string; text: string }) {
  return (
    <div className="sbuy__owned" role="note">
      <Check width={20} height={20} strokeWidth={2.4} aria-hidden="true" />
      <div>
        <p className="sbuy__owned-h">{title}</p>
        <p>{text}</p>
        <Link className="link-arrow" href={routes.learnLibrary("products")}>
          Open My Library
        </Link>
      </div>
    </div>
  );
}

export const blockedText = (blocked: "price-missing" | "unavailable" | "discontinued" | undefined) =>
  blocked === "discontinued" ? "No longer offered" : blocked === "unavailable" ? "Unavailable" : "Price not available";

const blockedHelp = (blocked: "price-missing" | "unavailable" | "discontinued" | undefined) =>
  blocked === "discontinued"
    ? "This option is no longer offered, so it can’t be bought. Choose different options."
    : blocked === "unavailable"
      ? "This option isn’t available right now, so it can’t be bought. Choose different options."
      : "This option has no confirmed price yet, so it can’t be bought.";

/** "Mathematics 0580 Solved Past Papers · Yearly solved · Latest 3 years · Paper 1": always this pack's own subject. */
function scopeText(
  product: { readonly typeTitle: string; readonly subject: { readonly name: string; readonly code?: string } },
  config: NonNullable<ReturnType<typeof usePurchase>["config"]>,
  selection: Readonly<Record<string, readonly string[]>>,
  skip: string,
): string {
  const parts = config.groups
    .filter((group) => group.id !== skip)
    .flatMap((group) => {
      const ids = selection[group.id] ?? [];
      return group.values.filter((value) => ids.includes(value.id)).map((value) => value.short ?? value.label);
    });
  return [`${subjectLabelOf(product)} ${product.typeTitle}`, ...parts].join(" · ");
}

function PackageDetail({ name, includes, scope }: { name: string; includes: readonly string[]; scope: string }) {
  return (
    <section className="spkg" aria-label={`${name} package`}>
      <p className="spkg__h">
        <PackageCheck width={18} height={18} strokeWidth={2} aria-hidden="true" />
        {name} package includes
      </p>
      <ul className="spkg__list">
        {includes.map((line) => (
          <li key={line}>
            <Check width={16} height={16} strokeWidth={2.4} aria-hidden="true" />
            {line}
          </li>
        ))}
      </ul>
      <p className="spkg__scope">For {scope}</p>
      <p className="spkg__note">A package is a version of this product only. It is not a Student Plan and doesn&rsquo;t include one.</p>
    </section>
  );
}

function SelectionSummary({ variation, aiMarking }: { variation: Variation; aiMarking: ProductAiMarking | null }) {
  const { config } = usePurchase();
  if (!config) return null;
  const lines = variationSummary(config, variation);
  const includes = variation.includes ?? (config.groups.some((g) => g.attribute === "package") ? [] : (config.includes ?? []));
  return (
    <section className="ssum" aria-label="Your selection">
      <p className="ssum__h">Your selection</p>
      {lines.length > 0 ? (
        <dl className="ssum__list">
          {lines.map((line) => (
            <div key={line.groupId}>
              <dt>{groupById(config, line.groupId)?.label ?? line.label}</dt>
              <dd>{line.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {includes.length > 0 ? <p className="ssum__line">Includes: {includes.join("; ")}.</p> : null}
      {variation.coverage ? <p className="ssum__line">Covers: {variation.coverage}</p> : null}
      {aiMarking ? (
        <p className="ssum__line">
          {aiMarking.byVariation[variation.id]
            ? `AI marking: included on Answer Online for ${aiMarking.byVariation[variation.id]!.join(", ")}.`
            : "AI marking: not included with these papers (none of them is on Answer Online)."}
        </p>
      ) : null}
      {variation.availabilityNote ? <p className="ssum__line">{variation.availabilityNote}</p> : null}
    </section>
  );
}
