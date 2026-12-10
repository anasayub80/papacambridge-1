"use client";

import { Amount } from "@/components/cart/order-totals";
import { useLearner } from "@/components/learner/learner-context";
import { PageHead, SampleFootnote } from "@/components/learner/parts";
import { SAMPLE_CURRENCY } from "@/data/commerce";
import { displayAccountId } from "@/lib/account/identity";
import { KIND_LABELS, LINE_ACCESS_LABELS, LINE_ACCESS_TAGS, type OrderLineView, type OrderView } from "@/lib/account/orders";
import { formatDay } from "@/lib/calendar-date";
import { routes } from "@/lib/routes";
import { EmptyState } from "@papacambridge/ui";
import { ArrowRight, Receipt } from "lucide-react";
import Link from "next/link";
import { AccountNote, Row, Rows, SettingsGroup } from "./rows";
import { useOrderHistory } from "./use-orders";

/** The account's order with this id, or null when it isn't one of this account's sample orders. */
export function useAccountOrder(orderId: string): OrderView | null {
  return useOrderHistory().find((order) => order.id === orderId) ?? null;
}

/** For an order id that exists but isn't this account's (another account, or another sample state). */
export function OrderNotHere({ what = "order" }: { what?: string }) {
  return (
    <div className="lpage">
      <PageHead title={what === "receipt" ? "Sample receipt" : "Order"} />
      <EmptyState
        icon={<Receipt className="h-6 w-6" strokeWidth={1.75} />}
        title={`This ${what} isn’t in your account`}
        description="It may belong to another demo account, or the sample state in this tab doesn’t include it."
        action={
          <Link href={routes.learnOrders()} className="btn btn--outline btn--sm">
            All orders
          </Link>
        }
      />
    </div>
  );
}

/**
 * One sample order (Phase 1B.10C): its references, the items as ordered (variation, exam context,
 * quantity and the recorded amount), what each gives today, the totals from the stored snapshot,
 * and its sample receipt. A record kept without amounts says so instead of showing a total.
 */
export function OrderDetail({ orderId }: { orderId: string }) {
  const order = useAccountOrder(orderId);
  const { owner } = useLearner();
  if (!order) return <OrderNotHere />;
  const items = order.lines.reduce((sum, line) => sum + line.quantity, 0);

  return (
    <div className="lpage">
      <PageHead
        title={`Order ${order.reference}`}
        lede={`Placed ${formatDay(order.placedOn)} · Completed`}
        actions={
          <Link className="btn btn--outline btn--sm" href={routes.learnReceipt(order.id)}>
            <Receipt width={16} height={16} strokeWidth={2} aria-hidden="true" />
            Sample receipt
          </Link>
        }
      />

      <SettingsGroup id="ord-facts" title="Order" tag={<span className="tag tag--amber">Sample</span>}>
        <Rows>
          <Row label="Order reference" value={order.reference} mono />
          <Row label="Order ID" value={order.id} mono note="Stays the same for this order." />
          <Row label="Placed" value={formatDay(order.placedOn)} />
          <Row label="Status" value="Completed" note="The only status sample orders have. Pending, failed, refunded and cancelled orders are not decided." />
          <Row label="Account ID" value={displayAccountId(owner)} mono note="A synthetic id: never your email address." />
          <Row label="Receipt" value={order.receipt} mono href={routes.learnReceipt(order.id)} />
        </Rows>
      </SettingsGroup>

      <section className="acc-group" aria-labelledby="ord-items">
        <div className="acc-group__head">
          <div className="acc-group__text">
            <h2 className="acc-group__title" id="ord-items">
              {items === 1 ? "Item" : `Items (${items})`}
            </h2>
            <p className="acc-group__lede">As they were ordered, and what each gives you today.</p>
          </div>
        </div>
        <ul className="ord-lines">
          {order.lines.map((line, index) => (
            <li key={`${line.title}-${index}`}>
              <OrderLine line={line} />
            </li>
          ))}
        </ul>
      </section>

      <section className="acc-group" aria-labelledby="ord-totals">
        <div className="acc-group__head">
          <div className="acc-group__text">
            <h2 className="acc-group__title" id="ord-totals">
              Totals
            </h2>
          </div>
        </div>
        {order.amountsRecorded && order.subtotal !== null && order.total !== null ? (
          <>
            <dl className="otot ord-totals">
              <div>
                <dt>Items</dt>
                <dd className="pc-tabular">{items}</dd>
              </div>
              <div>
                <dt>Subtotal</dt>
                <dd className="pc-tabular">
                  <Amount minor={order.subtotal} />
                </dd>
              </div>
              <div>
                <dt>Discounts</dt>
                <dd>None</dd>
              </div>
              <div>
                <dt>Taxes</dt>
                <dd>Not decided</dd>
              </div>
              <div className="otot__total">
                <dt>
                  Total <span className="tag tag--amber">Sample</span>
                </dt>
                <dd className="pc-tabular">
                  <Amount minor={order.total} />
                </dd>
              </div>
            </dl>
            <AccountNote>
              Sample amounts in {order.currency ?? SAMPLE_CURRENCY}, the currency code reserved for testing, as recorded when the order
              was placed: today&rsquo;s sample amounts can differ. One-time payment; nothing renews automatically.
            </AccountNote>
          </>
        ) : (
          <AccountNote>
            This sample order was recorded before amounts were kept, so it has no amount or total. Nothing is worked out from
            today&rsquo;s sample amounts.
          </AccountNote>
        )}
      </section>

      <SettingsGroup id="ord-help" title="Questions about this order?">
        <Rows>
          <Row label="Orders and receipts help" value="Answers in the help centre" href={routes.help("orders")} />
        </Rows>
      </SettingsGroup>

      <p className="acc-back-to">
        <Link className="link-arrow" href={routes.learnOrders()}>
          All orders
          <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
        </Link>
      </p>
      <SampleFootnote>A sample order: nothing was bought or charged, and it grants nothing.</SampleFootnote>
    </div>
  );
}

function OrderLine({ line }: { line: OrderLineView }) {
  const facts = [line.category, line.context, line.variation, line.session].filter(Boolean) as string[];
  return (
    <div className="ord-line">
      <div className="ord-line__main">
        <p className="ord-line__kind">{KIND_LABELS[line.kind]}</p>
        <p className="ord-line__title">{line.title}</p>
        <p className="ord-line__facts">{facts.join(" · ")}</p>
        <p className="ord-line__access">
          <span className={LINE_ACCESS_TAGS[line.access]}>{LINE_ACCESS_LABELS[line.access]}</span> <span>{line.accessText}</span>
        </p>
        {line.open || line.related ? (
          <p className="ord-line__links">
            {line.open ? (
              <Link className="acc-linkbtn" href={line.open.href}>
                {line.open.label}
              </Link>
            ) : null}
            {line.related ? (
              <Link className="acc-linkbtn" href={line.related.href}>
                {line.related.label}
              </Link>
            ) : null}
          </p>
        ) : null}
      </div>
      <div className="ord-line__end pc-tabular">
        <span className="ord-line__qty">Qty {line.quantity}</span>
        <span className="ord-line__amount">{line.amount === null ? "Not recorded" : <Amount minor={line.amount} />}</span>
      </div>
    </div>
  );
}
