"use client";

import { useCart } from "@/context/cart-provider";
import { productPageRecommendations } from "@/lib/commerce/recommend";
import {
  isConfigured,
  needsOptions,
  optionsDetail,
  productCartItem,
  subjectLabelOf,
  type StoreProduct,
} from "@/lib/commerce/store-product";
import { routes } from "@/lib/routes";
import { Check, Plus, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { OptionPicker } from "./option-picker";
import { ProductCard } from "./product-card";
import { ProductCover } from "./product-cover";
import { usePurchase } from "./purchase";

/** Both sections read the same rules with the same exclusions, so they never repeat a pack. */
function useRecommendations(pool: readonly StoreProduct[]) {
  const { product, exclude } = usePurchase();
  return useMemo(() => productPageRecommendations(product, pool, { exclude }), [product, pool, exclude]);
}

/**
 * "Complete your revision" (storefront redesign): the pack on this page and up to three packs for
 * the same syllabus, with checkboxes. Recommended packs start unticked: nothing goes into the cart
 * until the shopper ticks it and chooses Add selected. A pack with paper options shows its options
 * once ticked and can't be added until at least one is chosen. No combined price or saving is shown:
 * prices are not decided, and the cart shows sample amounts. Hidden when no pack qualifies.
 */
export function PairingSection({ pool }: { pool: readonly StoreProduct[] }) {
  const { pair } = useRecommendations(pool);
  const purchase = usePurchase();
  const { product: current, markAdded } = purchase;
  const { items, addItem } = useCart();
  const headingId = useId();
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [includeCurrent, setIncludeCurrent] = useState(true);
  const [choices, setChoices] = useState<Readonly<Record<string, readonly string[]>>>({});
  const [errors, setErrors] = useState<readonly string[]>([]);
  const [status, setStatus] = useState("");

  if (pair.length === 0) return null;

  const inCart = (slug: string) => items.some((item) => item.id === slug);
  const currentAddable = !purchase.owned && !purchase.inCart;
  const rows = pair.map((product) => ({ product, added: inCart(product.slug) }));
  const picked = rows.filter((row) => !row.added && selected.includes(row.product.slug)).map((row) => row.product);
  const withCurrent = currentAddable && includeCurrent;
  const count = picked.length + (withCurrent ? 1 : 0);

  const toggle = (slug: string) => {
    setSelected((prev) => (prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]));
    setErrors((prev) => prev.filter((s) => s !== slug));
    setStatus("");
  };

  const addSelected = () => {
    const missing = picked.filter((p) => !isConfigured(p, choices[p.slug] ?? [])).map((p) => p.slug);
    const currentMissing = withCurrent && !purchase.configured;
    setErrors(missing);
    if (currentMissing) purchase.setShowError(true);
    if (missing.length > 0 || currentMissing) {
      const n = missing.length + (currentMissing ? 1 : 0);
      setStatus(`Choose papers for ${n === 1 ? "1 pack" : `${n} packs`} before adding.`);
      return;
    }
    if (withCurrent) purchase.addToCart({ open: false });
    for (const p of picked) addItem(productCartItem(p, choices[p.slug] ?? []), { open: false });
    markAdded([...(withCurrent ? [current.slug] : []), ...picked.map((p) => p.slug)]);
    setSelected([]);
    setStatus(`Added ${count === 1 ? "1 pack" : `${count} packs`} to your cart.`);
  };

  return (
    <section className="spair" aria-labelledby={headingId}>
      <div className="spair__head">
        <h2 id={headingId} className="spair__title">
          Complete your revision
        </h2>
        <p className="spair__sub">
          Other packs for {subjectLabelOf(current)}. Tick the ones you want: nothing is added until you choose Add selected.
        </p>
      </div>

      <div className="spair__body">
        <ol className="spair__visual" aria-hidden="true">
          <li className="spair__vitem">
            <span className="spair__vcover">
              <ProductCover product={current} />
            </span>
          </li>
          {pair.map((product) => (
            <li key={product.slug} className="spair__vitem" data-on={selected.includes(product.slug) || inCart(product.slug) ? "" : undefined}>
              <Plus className="spair__plus" width={20} height={20} strokeWidth={2.2} />
              <span className="spair__vcover">
                <ProductCover product={product} />
              </span>
            </li>
          ))}
        </ol>

        <div className="spair__panel">
          <ul className="spair__list">
            <li className="spair__row">
              {currentAddable ? (
                <label className="spair__check">
                  <input type="checkbox" checked={includeCurrent} onChange={() => setIncludeCurrent((v) => !v)} />
                  <span className="sr-only">Include this pack: {current.title}</span>
                </label>
              ) : (
                <span className="spair__done" aria-hidden="true">
                  <Check width={16} height={16} strokeWidth={2.6} />
                </span>
              )}
              <span className="spair__thumb" aria-hidden="true">
                <ProductCover product={current} />
              </span>
              <span className="spair__text">
                <span className="spair__k">This pack</span>
                <span className="spair__name">{current.title}</span>
                <span className="spair__meta">
                  {purchase.owned
                    ? "Owned (sample purchase)"
                    : purchase.inCart
                      ? "In your cart"
                      : needsOptions(current)
                        ? purchase.configured
                          ? optionsDetail(current, purchase.chosen)
                          : "Choose papers above"
                        : "Price not set"}
                </span>
              </span>
            </li>
            {rows.map(({ product, added }) => {
              const on = selected.includes(product.slug);
              const err = errors.includes(product.slug);
              return (
                <li key={product.slug} className="spair__row">
                  {added ? (
                    <span className="spair__done" aria-hidden="true">
                      <Check width={16} height={16} strokeWidth={2.6} />
                    </span>
                  ) : (
                    <label className="spair__check">
                      <input type="checkbox" checked={on} onChange={() => toggle(product.slug)} />
                      <span className="sr-only">Add {product.title}</span>
                    </label>
                  )}
                  <span className="spair__thumb" aria-hidden="true">
                    <ProductCover product={product} />
                  </span>
                  <span className="spair__text">
                    <span className="spair__k">{product.typeTitle}</span>
                    <Link className="spair__name spair__link" href={routes.product(product.slug)}>
                      {product.title}
                    </Link>
                    <span className="spair__meta">{added ? "In your cart" : "Price not set"}</span>
                  </span>
                  {on && !added && needsOptions(product) ? (
                    <div className="spair__opts">
                      <OptionPicker
                        compact
                        legend={`${product.optionsLabel} for ${product.typeTitle}`}
                        product={product}
                        chosen={choices[product.slug] ?? []}
                        onChange={(next) => {
                          setChoices((prev) => ({ ...prev, [product.slug]: next }));
                          if (next.length > 0) setErrors((prev) => prev.filter((s) => s !== product.slug));
                        }}
                        error={err ? `Choose at least one ${product.optionsLabel.toLowerCase().replace(/s$/, "")}.` : null}
                      />
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>

          <div className="spair__sum">
            <p className="spair__count pc-tabular">
              <strong>{count === 0 ? "Nothing selected" : count === 1 ? "1 pack selected" : `${count} packs selected`}</strong>
              <span>Total: price not set. The cart shows sample amounts.</span>
            </p>
            <button type="button" className="btn btn--primary spair__add" onClick={addSelected} disabled={count === 0}>
              <ShoppingBag width={18} height={18} strokeWidth={2} aria-hidden="true" />
              {count > 1 ? `Add ${count} to cart` : "Add selected to cart"}
            </button>
          </div>
          <p className="spair__status" role="status">
            {status}
            {status.startsWith("Added") ? (
              <>
                {" "}
                <Link href={routes.cart()}>View cart</Link>
              </>
            ) : null}
          </p>
        </div>
      </div>
    </section>
  );
}

/** Related products: the rest of the same syllabus, then the same category for related subjects. */
export function RelatedSection({ pool }: { pool: readonly StoreProduct[] }) {
  const { product } = usePurchase();
  const { related, relatedSameSyllabus } = useRecommendations(pool);
  const headingId = useId();
  if (related.length === 0) return null;
  const label = subjectLabelOf(product);
  const allHref = product.subject.code
    ? routes.products({ code: product.subject.code })
    : routes.products({ board: product.board, qualification: product.qualification.slug, subject: product.subject.key });
  return (
    <section className="srel" aria-labelledby={headingId}>
      <div className="srel__head">
        <h2 id={headingId} className="srel__title">
          {relatedSameSyllabus ? `More for ${label}` : `More for ${label} and related subjects`}
        </h2>
        <Link className="link-arrow" href={allHref}>
          View all for {label}
        </Link>
      </div>
      <ul className="sgrid sgrid--related">
        {related.map((p) => (
          <li key={p.slug}>
            <ProductCard product={p} />
          </li>
        ))}
      </ul>
    </section>
  );
}
