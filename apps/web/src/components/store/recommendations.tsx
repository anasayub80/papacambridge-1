"use client";

import { useCart, type PrototypeCartItem } from "@/context/cart-provider";
import { formatMoney, spokenMoney } from "@/data/commerce";
import { PURCHASE_UNAVAILABLE } from "@/lib/commerce/availability";
import { priceSummary, variationSummary, type Money, type OptionGroup, type ProductConfiguration } from "@/lib/commerce/configuration";
import { productPageRecommendations } from "@/lib/commerce/recommend";
import {
  applyChoice,
  carryOver,
  initialSelection,
  missingGroups,
  resolveSelection,
  type Resolution,
  type Selection,
} from "@/lib/commerce/selection";
import {
  configuredCartItem,
  isOrderable,
  lineProductId,
  simpleCartItem,
  subjectLabelOf,
  type ConfiguredProduct,
} from "@/lib/commerce/store-product";
import { routes } from "@/lib/routes";
import { Check, Plus, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { blockedText } from "./buy-box";
import { clearedText, Configurator, focusOptions, listText } from "./configurator";
import { MoneyText, PriceSummaryText } from "./price";
import { ProductCard } from "./product-card";
import { ProductCover } from "./product-cover";
import { OPTIONS_ID, usePageCover, usePurchase } from "./purchase";

/**
 * Both sections read the same rules with the same exclusions, so they never repeat a pack. The
 * pairing offers only packs that can be ordered; when none of the syllabus's packs can be (no
 * options published yet, as in an ordinary build), it still lists them, to open and save (owner,
 * 12 Dec 2026: keep "Complete your revision" visible).
 */
function useRecommendations(pool: readonly ConfiguredProduct[]) {
  const { product, exclude } = usePurchase();
  return useMemo(() => {
    const orderable = productPageRecommendations(product, pool, { exclude, isPairable: isOrderable });
    return orderable.pair.length > 0 ? orderable : productPageRecommendations(product, pool, { exclude });
  }, [product, pool, exclude]);
}

/** One recommended pack's state: what it resolves to, and the line it would add. */
interface RowState {
  readonly product: ConfiguredProduct;
  readonly config: ProductConfiguration | null;
  readonly selection: Selection;
  readonly resolution: Resolution | null;
  /** The line to add, once everything needed is chosen and it can be bought. */
  readonly line: PrototypeCartItem | null;
}

function rowState(product: ConfiguredProduct, selection: Selection | undefined): RowState {
  const config = product.configuration;
  if (product.purchase.kind === "simple") {
    return { product, config, selection: {}, resolution: null, line: simpleCartItem(product) };
  }
  if (!config) return { product, config, selection: {}, resolution: null, line: null };
  const chosen = selection ?? initialSelection(config);
  const resolution = resolveSelection(config, chosen);
  const line =
    resolution.status === "resolved" && resolution.purchasable ? configuredCartItem(product, config, resolution.variation) : null;
  return { product, config, selection: chosen, resolution, line };
}

/** Sums amounts of one currency; null when the currencies differ (never converted). */
function total(prices: readonly Money[]): Money | null {
  if (prices.length === 0) return null;
  const currency = prices[0]!.currency;
  if (prices.some((money) => money.currency !== currency)) return null;
  return { amount: prices.reduce((sum, money) => sum + money.amount, 0), currency };
}

const packs = (n: number) => (n === 1 ? "1 product" : `${n} products`);

/**
 * "Complete your revision" (storefront redesign; variations since 12 Dec 2026): the pack on this
 * page and up to three other packs for the same syllabus that can be ordered. Recommended packs
 * start unticked. A ticked pack with options shows its own configurator: each pack is configured
 * on its own, and "Use the same choices" copies matching choices from this pack (the same session,
 * variant, level or package, only where that pack offers it) for the shopper to check. The total
 * adds the exact prices of the packs whose options are complete; nothing goes into the cart until
 * every ticked pack is complete and the shopper chooses Add. Hidden when no pack qualifies.
 */
export function PairingSection({ pool }: { pool: readonly ConfiguredProduct[] }) {
  const { pair } = useRecommendations(pool);
  const purchase = usePurchase();
  const { product: current, markAdded } = purchase;
  // This pack's covers follow its options, as the gallery's do (a solved pack's chosen type).
  const currentCover = usePageCover(current);
  const { items, addItem } = useCart();
  const headingId = useId();
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [includeCurrent, setIncludeCurrent] = useState(true);
  const [selections, setSelections] = useState<Readonly<Record<string, Selection>>>({});
  const [notices, setNotices] = useState<Readonly<Record<string, string>>>({});
  const [flagged, setFlagged] = useState<Readonly<Record<string, readonly string[]>>>({});
  const [status, setStatus] = useState("");

  if (pair.length === 0) return null;

  const inCart = (slug: string) => items.some((item) => lineProductId(item) === slug);
  const currentOwned = purchase.ownership === "product" || purchase.ownership === "variation";
  const currentBlocked = purchase.resolution?.status === "resolved" && !purchase.resolution.purchasable;
  const currentAddable = Boolean(purchase.config) && !currentOwned && !purchase.inCart && !purchase.editing && !currentBlocked;
  const rows = pair.map((product) => ({ ...rowState(product, selections[product.slug]), added: inCart(product.slug) }));
  /** Nothing here can be ordered yet: the packs are listed to open and save, with nothing to tick. */
  const viewOnly = !isOrderable(current) && !pair.some(isOrderable);
  const picked = rows.filter((row) => !row.added && selected.includes(row.product.slug));
  const withCurrent = currentAddable && includeCurrent;
  const count = picked.length + (withCurrent ? 1 : 0);

  const currentPrice = withCurrent && purchase.orderable && purchase.variation?.price ? purchase.variation.price : null;
  const prices = [...(currentPrice ? [currentPrice] : []), ...picked.flatMap((row) => (row.line?.price ? [row.line.price] : []))];
  const incomplete = (withCurrent && !currentPrice ? 1 : 0) + picked.filter((row) => !row.line).length;
  const sum = total(prices);

  const toggle = (slug: string) => {
    setSelected((prev) => (prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]));
    setFlagged((prev) => ({ ...prev, [slug]: [] }));
    setStatus("");
  };

  const choose = (row: RowState) => (group: OptionGroup, valueIds: readonly string[]) => {
    if (!row.config) return;
    const result = applyChoice(row.config, row.selection, group.id, valueIds);
    setSelections((prev) => ({ ...prev, [row.product.slug]: result.selection }));
    setNotices((prev) => ({
      ...prev,
      [row.product.slug]: clearedText(result.cleared, group, group.values.filter((value) => valueIds.includes(value.id))),
    }));
    setFlagged((prev) => ({ ...prev, [row.product.slug]: (prev[row.product.slug] ?? []).filter((id) => id !== group.id) }));
  };

  const applySame = (row: RowState) => {
    if (!row.config || !purchase.config) return;
    const result = carryOver({ config: purchase.config, selection: purchase.selection }, row.config, row.selection);
    setSelections((prev) => ({ ...prev, [row.product.slug]: result.selection }));
    const left = missingGroups(row.config, result.selection);
    setNotices((prev) => ({
      ...prev,
      [row.product.slug]:
        result.applied.length > 0
          ? `Used the same ${listText(result.applied.map((group) => group.label.toLowerCase()))}.${left.length ? ` Still to choose: ${listText(left.map((group) => group.label.toLowerCase()))}.` : " Check the choices before adding."}`
          : "None of this product’s choices match this product’s options. Choose them below.",
    }));
  };

  const addSelected = () => {
    const problems = picked.filter((row) => !row.line);
    const nextFlags: Record<string, readonly string[]> = {};
    for (const row of problems) {
      nextFlags[row.product.slug] =
        row.config && row.resolution?.status === "incomplete" ? row.resolution.missing.map((group) => group.id) : [];
    }
    setFlagged((prev) => ({ ...prev, ...nextFlags }));
    const currentMissing = withCurrent && !purchase.orderable;
    if (currentMissing) purchase.setShowMissing(true);
    if (problems.length > 0 || currentMissing) {
      const n = problems.length + (currentMissing ? 1 : 0);
      setStatus(`Finish the options for ${packs(n)} before adding. Nothing was added.`);
      const first = problems[0];
      if (first) focusOptions(`pair-${first.product.slug}`, nextFlags[first.product.slug]);
      else focusOptions(OPTIONS_ID, purchase.missing.map((group) => group.id));
      return;
    }
    if (withCurrent) purchase.addToCart({ open: false });
    for (const row of picked) if (row.line) addItem(row.line, { open: false });
    markAdded([...(withCurrent ? [current.slug] : []), ...picked.map((row) => row.product.slug)]);
    setSelected([]);
    setStatus(`Added ${packs(count)} to your cart.`);
  };

  const currentMeta = currentOwned
    ? "Owned (sample purchase)"
    : purchase.inCart
      ? "In your cart"
      : purchase.editing
        ? "Editing a cart item above"
        : !purchase.config
          ? PURCHASE_UNAVAILABLE
          : purchase.missing.length > 0
            ? "Choose the options above"
            : purchase.resolution?.status === "no-match"
              ? "This combination isn’t offered"
              : purchase.resolution?.status === "resolved" && !purchase.resolution.purchasable
                ? blockedText(purchase.resolution.blocked)
                : null;

  return (
    <section className="spair" aria-labelledby={headingId}>
      <div className="spair__head">
        <h2 id={headingId} className="spair__title">
          Complete your revision
        </h2>
        <p className="spair__sub">
          {viewOnly
            ? `Other products for ${subjectLabelOf(current)}. Their options and prices aren’t published yet, so they can’t be bought: open one to save it for later.`
            : `Other products for ${subjectLabelOf(current)}. Tick the ones you want and choose their options: nothing is added until you choose Add selected.`}
        </p>
      </div>

      <div className="spair__body">
        <ol className="spair__visual" aria-hidden="true">
          <li className="spair__vitem">
            <span className="spair__vcover">
              <ProductCover product={currentCover} />
            </span>
          </li>
          {pair.map((product) => (
            <li
              key={product.slug}
              className="spair__vitem"
              data-on={viewOnly || selected.includes(product.slug) || inCart(product.slug) ? "" : undefined}
            >
              <Plus className="spair__plus" width={20} height={20} strokeWidth={2.2} />
              <span className="spair__vcover">
                <ProductCover product={product} />
              </span>
            </li>
          ))}
        </ol>

        <div className="spair__panel">
          <ul className="spair__list" data-view-only={viewOnly ? "" : undefined}>
            <li className="spair__row">
              {currentAddable ? (
                <label className="spair__check">
                  <input type="checkbox" checked={includeCurrent} onChange={() => setIncludeCurrent((v) => !v)} />
                  <span className="sr-only">Include this product: {current.title}</span>
                </label>
              ) : (
                <span className={currentOwned || purchase.inCart ? "spair__done" : undefined} aria-hidden="true">
                  {currentOwned || purchase.inCart ? <Check width={16} height={16} strokeWidth={2.6} /> : null}
                </span>
              )}
              <span className="spair__thumb" aria-hidden="true">
                <ProductCover product={currentCover} />
              </span>
              <span className="spair__text">
                <span className="spair__k">This product</span>
                <span className="spair__name">{current.title}</span>
                <span className="spair__meta">
                  {currentMeta ?? (
                    <>
                      {purchase.variation && purchase.config
                        ? `${variationSummary(purchase.config, purchase.variation)
                            .map((line) => line.value)
                            .join(" · ")} · `
                        : null}
                      {purchase.variation?.price ? <MoneyText money={purchase.variation.price} /> : null}
                    </>
                  )}
                </span>
              </span>
            </li>
            {rows.map((row) => {
              const { product, config, resolution, added } = row;
              const on = selected.includes(product.slug);
              const configurable = product.purchase.kind === "configurable" && config;
              const canCarry =
                configurable && purchase.config
                  ? carryOver({ config: purchase.config, selection: purchase.selection }, config, row.selection).applied.length > 0
                  : false;
              return (
                <li key={product.slug} className="spair__row">
                  {added ? (
                    <span className="spair__done" aria-hidden="true">
                      <Check width={16} height={16} strokeWidth={2.6} />
                    </span>
                  ) : isOrderable(product) ? (
                    <label className="spair__check">
                      <input type="checkbox" checked={on} onChange={() => toggle(product.slug)} />
                      <span className="sr-only">Add {product.title}</span>
                    </label>
                  ) : (
                    <span aria-hidden="true" />
                  )}
                  <span className="spair__thumb" aria-hidden="true">
                    <ProductCover product={product} />
                  </span>
                  <span className="spair__text">
                    <span className="spair__k">{product.typeTitle}</span>
                    <Link className="spair__name spair__link" href={routes.product(product.slug)}>
                      {product.title}
                    </Link>
                    <span className="spair__meta pc-tabular">
                      {added ? (
                        "In your cart"
                      ) : !isOrderable(product) ? (
                        PURCHASE_UNAVAILABLE
                      ) : row.line?.price ? (
                        <>
                          {on && configurable && row.line.detail ? `${row.line.detail} · ` : null}
                          <MoneyText money={row.line.price} />
                        </>
                      ) : resolution?.status === "resolved" ? (
                        blockedText(resolution.blocked)
                      ) : (
                        <PriceSummaryText price={config ? priceSummary(config) : product.purchase.price} />
                      )}
                    </span>
                  </span>
                  {on && !added && configurable ? (
                    <div className="spair__opts">
                      {canCarry ? (
                        <button type="button" className="btn btn--outline btn--sm spair__same" onClick={() => applySame(row)}>
                          Use the same choices as this product
                        </button>
                      ) : null}
                      <Configurator
                        compact
                        id={`pair-${product.slug}`}
                        labelPrefix={product.typeTitle}
                        config={config}
                        selection={row.selection}
                        onChoose={choose(row)}
                        missing={flagged[product.slug] ?? []}
                      />
                      {resolution?.status === "no-match" ? (
                        <p className="cfg__err">This combination isn’t offered. Change one of the choices.</p>
                      ) : null}
                      <p className="spair__note" role="status">
                        {notices[product.slug] ?? ""}
                      </p>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>

          <div className="spair__sum" hidden={viewOnly}>
            <p className="spair__count pc-tabular">
              <strong>{count === 0 ? "Nothing selected" : `${packs(count)} selected`}</strong>
              <span>
                {count === 0 ? null : sum && incomplete === 0 ? (
                  <>
                    Total{" "}
                    <span aria-hidden="true">{formatMoney(sum)}</span>
                    <span className="sr-only">{spokenMoney(sum)}</span>
                  </>
                ) : sum ? (
                  <>
                    So far <span aria-hidden="true">{formatMoney(sum)}</span>
                    <span className="sr-only">{spokenMoney(sum)}</span> · {packs(incomplete)} still {incomplete === 1 ? "needs" : "need"} options
                  </>
                ) : prices.length > 1 ? (
                  "Prices are in different currencies, so no total is shown."
                ) : (
                  "Choose the options to see the total."
                )}
              </span>
            </p>
            <button type="button" className="btn btn--primary spair__add" onClick={addSelected} disabled={count === 0}>
              <ShoppingBag width={18} height={18} strokeWidth={2} aria-hidden="true" />
              {count > 1 ? `Add ${count} to cart` : "Add selected to cart"}
            </button>
          </div>
          <p className="spair__status" role="status" hidden={viewOnly}>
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
export function RelatedSection({ pool }: { pool: readonly ConfiguredProduct[] }) {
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
