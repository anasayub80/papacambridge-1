"use client";

import { CartLine } from "@/components/cart/cart-line";
import { OrderTotals } from "@/components/cart/order-totals";
import { formatDay } from "@/lib/calendar-date";
import { proLineState } from "@/lib/cart-lines";
import { itemKind } from "@/lib/cart-model";
import { useArrivalFocus } from "@/lib/arrival-focus";
import { useDemoOrder } from "@/lib/demo-state";
import { routes } from "@/lib/routes";
import { useHydrated } from "@/lib/tab-store";
import { EmptyState } from "@papacambridge/ui";
import { ArrowRight, CircleCheck, Library, MonitorPlay, Receipt } from "lucide-react";
import Link from "next/link";

const TITLE_ID = "cko-title";

/**
 * The demo order confirmation (Phase 1A.7B). Clearly a demonstration: no payment was taken, no
 * order exists, no email was sent and no access was granted. It shows a synthetic reference, the
 * sample items and next steps per item type. It is never added to My Library or to the order
 * history (Phase 1B.10), which show sample purchases only.
 */
export function DemoConfirmation() {
  const order = useDemoOrder();
  const hydrated = useHydrated();
  useArrivalFocus(TITLE_ID, hydrated);

  if (!hydrated) return <div className="cko cko--pending" aria-hidden="true" />;

  if (!order) {
    return (
      <div className="cko-empty">
        <h1 className="cko__h1" id={TITLE_ID} tabIndex={-1}>
          Demo confirmation
        </h1>
        <EmptyState
          icon={<Receipt className="h-6 w-6" strokeWidth={1.75} />}
          title="No demo order to show"
          description="Demo orders are kept in this tab only. Place a demo order from the checkout to see this page."
          action={
            <>
              <Link href={routes.cart()} className="btn btn--outline btn--sm">
                Go to your cart
              </Link>
              <Link href={routes.products()} className="btn btn--neutral btn--sm">
                Browse products
              </Link>
            </>
          }
        />
      </div>
    );
  }

  const courses = order.items.filter((item) => itemKind(item) === "course");
  const hasPro = order.items.some((item) => itemKind(item) === "pro");
  const proState = order.items.map((item) => proLineState(item, order.date)).find((state) => state?.status === "ok" || state?.status === "not-on-sale");
  const proPackage = proState && "pkg" in proState ? proState.pkg : null;
  const hasPacks = order.items.some((item) => itemKind(item) === "product");

  return (
    <div className="ocf">
      <div className="ocf__head">
        <p className="ocf__tags">
          <span className="tag tag--amber">Demo order · not a real purchase</span>
        </p>
        <CircleCheck className="ocf__icon" width={44} height={44} strokeWidth={1.6} aria-hidden="true" />
        <h1 className="cko__h1" id={TITLE_ID} tabIndex={-1}>
          Demo order complete
        </h1>
        <p className="cko__lede">
          This shows what a confirmation could look like. <b>No payment was taken</b>, no order was created, no email was
          sent and no access was granted.
        </p>
        <dl className="ocf__ref">
          <div>
            <dt>Demo reference</dt>
            <dd className="pc-tabular">{order.ref}</dd>
          </div>
          <div>
            <dt>Date</dt>
            <dd>{formatDay(order.date)} (sample)</dd>
          </div>
        </dl>
      </div>

      <div className="ocf__grid">
        <section aria-labelledby="ocf-items-h" className="ocf__items">
          <h2 className="pg-h2" id="ocf-items-h">
            In this demo order
          </h2>
          <ul className="clines clines--summary">
            {order.items.map((item) => (
              <CartLine key={item.id} item={item} variant="summary" />
            ))}
          </ul>
          <OrderTotals items={order.items} emphasis="Demo total" />
        </section>

        <section aria-labelledby="ocf-next-h" className="ocf__next">
          <h2 className="pg-h2" id="ocf-next-h">
            What happens next
          </h2>
          <ul className="ocf__steps">
            <li className="ocf__lib">
              <Library width={22} height={22} strokeWidth={1.8} aria-hidden="true" />
              <div>
                <p className="ocf__step-h">Your library and orders</p>
                <p>
                  A demo order isn&rsquo;t added to My Library or to your order history, and it has no receipt. The learner
                  area&rsquo;s library and orders show sample purchases only.
                </p>
                <div className="ocf__links">
                  <Link className="link-arrow" href={routes.learnLibrary()}>
                    Open My Library
                    <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
                  </Link>
                  <Link className="link-arrow" href={routes.learnOrders()}>
                    Orders and receipts
                    <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </li>
            {courses.map((course) => (
              <li key={course.id}>
                <MonitorPlay width={22} height={22} strokeWidth={1.8} aria-hidden="true" />
                <div>
                  <p className="ocf__step-h">{course.title}</p>
                  <p>Real course access isn&rsquo;t granted. You can try the lesson player prototype with sample clips.</p>
                  <Link className="link-arrow" href={routes.coursePlayer(course.id)}>
                    Try the lesson player prototype
                    <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
                  </Link>
                </div>
              </li>
            ))}
            {hasPro ? (
              <li>
                <CircleCheck width={22} height={22} strokeWidth={1.8} aria-hidden="true" />
                <div>
                  <p className="ocf__step-h">PapaCambridge Pro</p>
                  <p>
                    {proPackage
                      ? `${proPackage.name}: access would run until ${formatDay(proPackage.accessUntil)}, that day included, and never renew. `
                      : ""}
                    Pro isn&rsquo;t switched on.
                    {process.env.PC_FIXTURES === "1" ? " See how active, ending and expired access would look." : ""}
                  </p>
                  {process.env.PC_FIXTURES === "1" ? (
                    <Link className="link-arrow" href={routes.proAccess()}>
                      Pro access states (prototype)
                      <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
                    </Link>
                  ) : null}
                </div>
              </li>
            ) : null}
            {hasPacks ? (
              <li>
                <Receipt width={22} height={22} strokeWidth={1.8} aria-hidden="true" />
                <div>
                  <p className="ocf__step-h">Products</p>
                  <p>How products are delivered (library, download or print) is not decided, so nothing is delivered.</p>
                </div>
              </li>
            ) : null}
          </ul>

          <div className="ocf__more">
            <h2 className="ocf__more-h">Continue exploring</h2>
            <div className="ph__ctas">
              <Link className="btn btn--primary" href={routes.boards()}>
                Past papers by board
              </Link>
              <Link className="btn btn--outline" href={routes.products()}>
                Products
              </Link>
              <Link className="btn btn--outline" href={routes.courses()}>
                Courses
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
