import { formatUsd, spokenSampleAmount } from "@/data/commerce";
import { lineQuantity, type PrototypeCartItem } from "@/lib/cart-model";
import { hasPricedLine, needsReselection, sampleSubtotal } from "@/lib/cart-lines";

/** A sample amount: "$10.00" on screen, "10 US dollars, sample price" to screen readers. */
export function Amount({ minor }: { minor: number }) {
  return (
    <>
      <span aria-hidden="true">{formatUsd(minor)}</span>
      <span className="sr-only">{spokenSampleAmount(minor)}</span>
    </>
  );
}

/**
 * Item count, subtotal, taxes and total for the cart, the demo checkout and its confirmation. The
 * amounts are sample prices in US dollars; taxes and discounts are "Not decided", never computed.
 * There is no discount field: no discount or promotion is decided (PRODUCT.md §2 forbids copying
 * any). When no line can be bought, there is no amount to add up, so no "$0.00" total is shown
 * (Batch 5): the summary says so instead.
 */
export function OrderTotals({ items, emphasis = "Total" }: { items: readonly PrototypeCartItem[]; emphasis?: string }) {
  const subtotal = sampleSubtotal(items);
  const copies = items.reduce((sum, item) => sum + lineQuantity(item), 0);
  const unpriced = items.filter((item) => needsReselection(item)).length;
  const priced = hasPricedLine(items);
  return (
    <dl className="otot">
      <div>
        <dt>Items</dt>
        <dd className="pc-tabular">{copies}</dd>
      </div>
      {priced ? (
        <div>
          <dt>Subtotal</dt>
          <dd className="pc-tabular">
            <Amount minor={subtotal} />
          </dd>
        </div>
      ) : null}
      {unpriced > 0 ? (
        <div>
          <dt>Not in the total</dt>
          <dd>{unpriced === 1 ? "1 line that can’t be bought as it is" : `${unpriced} lines that can’t be bought as they are`}</dd>
        </div>
      ) : null}
      <div>
        <dt>Taxes and discounts</dt>
        <dd>Not decided</dd>
      </div>
      {priced ? (
        <div className="otot__total">
          <dt>
            {emphasis} <span className="tag tag--amber">Sample</span>
          </dt>
          <dd className="pc-tabular">
            <Amount minor={subtotal} />
          </dd>
        </div>
      ) : (
        <div className="otot__total otot__total--none">
          <dt>{emphasis}</dt>
          <dd>No amount: nothing here can be bought yet</dd>
        </div>
      )}
    </dl>
  );
}

/**
 * The fixed disclosure under every total: what the amounts are, and that nothing renews. With no
 * priced line (an ordinary build has none), it says why there is no amount instead.
 */
export function SampleAmountsNote({ priced = true }: { priced?: boolean }) {
  return (
    <div className="otot__notes">
      {priced ? (
        <p>
          Prices are sample amounts in US dollars for this demo: product and course prices aren&rsquo;t confirmed yet.
          Taxes and discounts aren&rsquo;t decided, and nothing is ever charged.
        </p>
      ) : (
        <p>
          Product and course prices aren&rsquo;t confirmed yet, so nothing here has a price. Taxes and discounts aren&rsquo;t
          decided, and nothing is ever charged.
        </p>
      )}
      <p>Every item is a one-time payment. Nothing renews automatically.</p>
    </div>
  );
}
