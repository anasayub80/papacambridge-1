"use client";

import { Amount } from "@/components/cart/order-totals";
import { useLearner } from "@/components/learner/learner-context";
import { SAMPLE_CURRENCY } from "@/data/commerce";
import { displayAccountId } from "@/lib/account/identity";
import { KIND_LABELS } from "@/lib/account/orders";
import { formatDay } from "@/lib/calendar-date";
import { routes } from "@/lib/routes";
import { ChevronLeft, Printer } from "lucide-react";
import Link from "next/link";
import { useAccountOrder, OrderNotHere } from "./order-detail";

/** Said on every sample receipt, on screen and on paper. */
export const RECEIPT_DISCLAIMER = "Sample receipt — not proof of payment.";

/**
 * A sample receipt (Phase 1B.10D), from the order's stored snapshot: references, the sample date,
 * items and quantities, subtotal, discounts, total and currency, under a watermark and the fixed
 * disclaimer. It names no seller, legal name, address, tax number, VAT or payment method, and it
 * is not a tax invoice. Printing uses the browser's own print, with the portal's chrome hidden.
 */
export function SampleReceipt({ orderId }: { orderId: string }) {
  const order = useAccountOrder(orderId);
  const { owner, account } = useLearner();
  if (!order) return <OrderNotHere what="receipt" />;
  const recorded = order.amountsRecorded && order.subtotal !== null && order.total !== null;

  return (
    <div className="lpage rcpt-page">
      <div className="rcpt-tools">
        <Link className="acc-back rcpt-tools__back" href={routes.learnOrder(order.id)}>
          <ChevronLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
          Order {order.reference}
        </Link>
        <button type="button" className="btn btn--outline btn--sm" onClick={() => window.print()}>
          <Printer width={16} height={16} strokeWidth={2} aria-hidden="true" />
          Print sample receipt
        </button>
      </div>

      <article className="rcpt" aria-labelledby="rcpt-title">
        <span className="rcpt__mark" aria-hidden="true">
          Sample
        </span>
        <p className="rcpt__banner" role="note">
          <b>{RECEIPT_DISCLAIMER}</b> Nothing was charged and no payment method was used.
        </p>
        <header className="rcpt__head">
          <p className="rcpt__brand">PapaCambridge</p>
          <h1 className="rcpt__title" id="rcpt-title">
            Sample receipt
          </h1>
        </header>

        <dl className="rcpt__facts">
          <div>
            <dt>Receipt reference</dt>
            <dd className="pc-tabular">{order.receipt}</dd>
          </div>
          <div>
            <dt>Order reference</dt>
            <dd className="pc-tabular">{order.reference}</dd>
          </div>
          <div>
            <dt>Date (sample)</dt>
            <dd>{formatDay(order.placedOn)}</dd>
          </div>
          <div>
            <dt>Account</dt>
            <dd>
              {account.name} · {account.email}
              <span className="rcpt__sub pc-tabular">Account ID {displayAccountId(owner)}</span>
            </dd>
          </div>
        </dl>

        <table className="rcpt__items">
          <caption className="sr-only">Items</caption>
          <thead>
            <tr>
              <th scope="col">Item</th>
              <th scope="col" className="rcpt__num">
                Qty
              </th>
              <th scope="col" className="rcpt__num">
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {order.lines.map((line, index) => (
              <tr key={`${line.title}-${index}`}>
                <td>
                  <span className="rcpt__item">{line.title}</span>
                  <span className="rcpt__sub">
                    {[KIND_LABELS[line.kind], line.variation, line.session].filter(Boolean).join(" · ")}
                  </span>
                </td>
                <td className="rcpt__num pc-tabular">{line.quantity}</td>
                <td className="rcpt__num pc-tabular">{line.amount === null ? "Not recorded" : <Amount minor={line.amount} />}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {recorded ? (
          <dl className="rcpt__totals">
            <div>
              <dt>Subtotal</dt>
              <dd className="pc-tabular">
                <Amount minor={order.subtotal!} />
              </dd>
            </div>
            <div>
              <dt>Discounts</dt>
              <dd>None</dd>
            </div>
            <div>
              <dt>Taxes</dt>
              <dd>Not decided · none shown</dd>
            </div>
            <div className="rcpt__total">
              <dt>Total ({order.currency ?? SAMPLE_CURRENCY})</dt>
              <dd className="pc-tabular">
                <Amount minor={order.total!} />
              </dd>
            </div>
          </dl>
        ) : (
          <p className="rcpt__none">No amounts were recorded for this sample order, so this receipt shows no total.</p>
        )}

        <footer className="rcpt__foot">
          <p>
            <b>{RECEIPT_DISCLAIMER}</b>
          </p>
          <p>
            Amounts are sample values in {SAMPLE_CURRENCY}, the ISO currency code reserved for testing. This is not a tax invoice: no
            seller details, tax number or payment details are shown because none exist in this prototype.
          </p>
        </footer>
      </article>
    </div>
  );
}
