import { formatSampleAmount, SAMPLE_CURRENCY, spokenSampleAmount } from "@/data/commerce";
import { lineQuantity, type PrototypeCartItem } from "@/lib/cart-model";
import { hasProItem, needsReselection, sampleSubtotal } from "@/lib/cart-lines";

export function Amount({ minor }: { minor: number }) {
  return (
    <>
      <span aria-hidden="true">{formatSampleAmount(minor)}</span>
      <span className="sr-only">{spokenSampleAmount(minor)}</span>
    </>
  );
}

/**
 * Item count, subtotal, taxes and total for the cart and the demo checkout. The amounts are sample
 * values in the test currency; taxes and discounts are "Not decided", never computed. There is no
 * discount field: no discount or promotion is decided (PRODUCT.md §2 forbids copying any).
 */
export function OrderTotals({ items, emphasis = "Total" }: { items: readonly PrototypeCartItem[]; emphasis?: string }) {
  const subtotal = sampleSubtotal(items);
  const copies = items.reduce((sum, item) => sum + lineQuantity(item), 0);
  const unpriced = items.filter((item) => needsReselection(item)).length;
  return (
    <dl className="otot">
      <div>
        <dt>Items</dt>
        <dd className="pc-tabular">{copies}</dd>
      </div>
      <div>
        <dt>Subtotal</dt>
        <dd className="pc-tabular">
          <Amount minor={subtotal} />
        </dd>
      </div>
      {unpriced > 0 ? (
        <div>
          <dt>Not in the total</dt>
          <dd>{unpriced === 1 ? "1 Pro line: choose a session" : `${unpriced} lines: choose a session`}</dd>
        </div>
      ) : null}
      <div>
        <dt>Taxes and discounts</dt>
        <dd>Not decided</dd>
      </div>
      <div className="otot__total">
        <dt>
          {emphasis} <span className="tag tag--amber">Sample</span>
        </dt>
        <dd className="pc-tabular">
          <Amount minor={subtotal} />
        </dd>
      </div>
    </dl>
  );
}

/** The fixed disclosure under every total: what the amounts are, and that nothing renews. */
export function SampleAmountsNote({ items }: { items: readonly PrototypeCartItem[] }) {
  return (
    <div className="otot__notes">
      <p>
        Sample amounts in {SAMPLE_CURRENCY}, the currency code reserved for testing. Real prices, currency, taxes and
        discounts are not decided, and nothing is ever charged.
      </p>
      <p>
        {hasProItem(items)
          ? "Every item is a one-time payment. Pro access ends on its session's date and never renews automatically."
          : "Every item is a one-time payment. Nothing renews automatically."}
      </p>
    </div>
  );
}
