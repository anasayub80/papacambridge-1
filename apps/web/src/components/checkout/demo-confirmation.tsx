"use client";

import { CartLine } from "@/components/cart/cart-line";
import { OrderTotals } from "@/components/cart/order-totals";
import { PlanOrderSummary } from "@/components/checkout/checkout-flow";
import { formatDay } from "@/lib/calendar-date";
import { PRICING_PATH, STUDENT_PLANS } from "@/data/pricing";
import { itemKind } from "@/lib/cart-model";
import { useArrivalFocus } from "@/lib/arrival-focus";
import { isPlanOrder, useDemoOrder, type DemoPlanOrder } from "@/lib/demo-state";
import { routes } from "@/lib/routes";
import { useHydrated } from "@/lib/tab-store";
import { EmptyState } from "@papacambridge/ui";
import { ArrowRight, CircleCheck, Library, MonitorPlay, Receipt, Sparkles } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";

const TITLE_ID = "cko-title";


// The parent or guardian invitation notice (Phase 1D.3B, G25): only in builds with the Parent / Guardian
// prototype, written as its literal so a default build drops the module.
const GuardianInvited =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? dynamic(() => import("./guardian-invited").then((module) => module.GuardianInvited))
    : null;

export interface SolvedProductLink {
  readonly title: string;
  readonly count: number;
  readonly listHref: string;
  readonly solveHref: string;
}

const NO_SOLVED_PRODUCTS: Readonly<Record<string, SolvedProductLink>> = {};

/**
 * The demo order confirmation (Phase 1A.7B). Clearly a demonstration: no payment was taken, no
 * order exists, no email was sent and no access was granted. It shows a synthetic reference, the
 * sample items and next steps per item type. It is never added to My Library or to the order
 * history (Phase 1B.10), which show sample purchases only.
 */
export function DemoConfirmation({
  solvedProducts = NO_SOLVED_PRODUCTS,
}: {
  solvedProducts?: Readonly<Record<string, SolvedProductLink>>;
} = {}) {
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

  if (isPlanOrder(order)) return <PlanConfirmation order={order} />;

  const courses = order.items.filter((item) => itemKind(item) === "course");
  // A demo order placed before Pro passes were retired (D1) can still be in this tab.
  const hasPro = order.items.some((item) => itemKind(item) === "pro");
  const hasPacks = order.items.some((item) => itemKind(item) === "product");
  const matchedSolved = [
    ...new Map(
      order.items
        .map((item) => {
          const slug = item.productId ?? item.id.split("~")[0] ?? "";
          const entry = solvedProducts[slug];
          return entry ? ([slug, entry] as const) : null;
        })
        .filter((pair): pair is readonly [string, SolvedProductLink] => pair !== null),
    ).values(),
  ];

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
                    Pro isn&rsquo;t switched on. Exam-session passes are no longer offered: the {STUDENT_PLANS} replace them.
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
            {matchedSolved.map((entry) => (
              <li key={entry.listHref}>
                <CircleCheck width={22} height={22} strokeWidth={1.8} aria-hidden="true" />
                <div>
                  <p className="ocf__step-h">{entry.title} Yearly Solved Past Papers</p>
                  <p>
                    {entry.count} actual solved {entry.count === 1 ? "paper is" : "papers are"} ready to review online right now, either with worked solutions shown or in Solve Online mode.
                  </p>
                  <div className="ocf__links">
                    <Link className="link-arrow" href={entry.listHref}>
                      Open solved papers
                      <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
                    </Link>
                    <Link className="link-arrow" href={entry.solveHref}>
                      Try Solve online
                      <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </li>
            ))}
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

/**
 * A Student Plan demo's confirmation (fixture environment only, Batch 5). It says plainly that no
 * payment was taken and no plan was activated: nothing is written to the account, My Library, the
 * order history or any access state.
 */
function PlanConfirmation({ order }: { order: DemoPlanOrder }) {
  const { plan } = order;
  const variants = plan.lines.filter((line) => line.kind !== "plan").length;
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
          This shows what a Student Plan confirmation could look like. <b>No payment was taken</b> and{" "}
          <b>no Student Plan has been activated</b>: nothing changes in your account.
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
          <PlanOrderSummary plan={plan} />
        </section>

        <section aria-labelledby="ocf-next-h" className="ocf__next">
          <h2 className="pg-h2" id="ocf-next-h">
            What happens next
          </h2>
          <ul className="ocf__steps">
            <li className="ocf__lib">
              <Sparkles width={22} height={22} strokeWidth={1.8} aria-hidden="true" />
              <div>
                <p className="ocf__step-h">No plan is activated</p>
                <p>
                  A demo plan order isn&rsquo;t added to your account, My Library or your order history, and it gives no access
                  to {plan.subjectPlans ? "these plans’ features" : `${plan.planName}’s features`}{variants ? " or to any Predicted Papers variant" : ""}.
                </p>
                <Link className="link-arrow" href={PRICING_PATH}>
                  Back to {STUDENT_PLANS}
                  <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
                </Link>
              </div>
            </li>
            {(process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1") && GuardianInvited ? <GuardianInvited orderRef={order.ref} /> : null}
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
