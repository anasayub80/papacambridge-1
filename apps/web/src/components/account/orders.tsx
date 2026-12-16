"use client";

import { Amount } from "@/components/cart/order-totals";
import { PageHead, SampleFootnote } from "@/components/learner/parts";
import { FacetSelect } from "@/components/my-library/filters";
import {
  filterChoices,
  filterOrders,
  KIND_LABELS,
  LINE_ACCESS_LABELS,
  LINE_ACCESS_TAGS,
  NO_FILTERS,
  parseOrderFilters,
  type OrderFilters,
  type OrderView,
} from "@/lib/account/orders";
import { formatDay } from "@/lib/calendar-date";
import { isPlanOrder, useDemoOrder } from "@/lib/demo-state";
import { STUDENT_PLAN } from "@/data/pricing";
import { routes } from "@/lib/routes";
import { useHydrated } from "@/lib/tab-store";
import { replaceSearchParams } from "@/lib/url-state";
import { EmptyState } from "@papacambridge/ui";
import { ChevronRight, Receipt, Search, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useId, useMemo, useRef, useState } from "react";
import { Row, Rows, SettingsGroup } from "./rows";
import { useOrderHistory } from "./use-orders";

/** An order's total as a sample amount, or the honest line for a record kept without one. */
export function OrderAmount({ order }: { order: OrderView }) {
  return order.total === null ? <span className="ord-row__none">Amount not recorded</span> : <Amount minor={order.total} />;
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/**
 * Orders and receipts (Phase 1B.10C): the sample order history, newest first, with search and
 * filters kept in the address bar. Only values the orders have are offered as filters. The tab's
 * last demo checkout is shown apart: it is not an order and never joins the history.
 */
export function OrderHistory() {
  const search = useSearchParams();
  const [filters, setFilters] = useState<OrderFilters>(() => (search ? parseOrderFilters(search) : NO_FILTERS));
  const orders = useOrderHistory();
  const shown = useMemo(() => filterOrders(orders, filters), [orders, filters]);
  const choices = useMemo(() => filterChoices(orders), [orders]);
  const any = Boolean(filters.q || filters.type || filters.year || filters.status);

  const update = (next: OrderFilters) => {
    setFilters(next);
    replaceSearchParams({ q: next.q.trim() || null, type: next.type, year: next.year, status: next.status });
  };

  return (
    <div className="lpage">
      <PageHead
        title="Orders and receipts"
        lede={
          process.env.PC_FIXTURES === "1"
            ? "Your sample orders, what each one gives you today, and a sample receipt for each."
            : "Your orders, what each one gives you today, and a receipt for each."
        }
      />
      {orders.length ? (
        <>
          <OrderTools filters={filters} onChange={update} choices={choices} any={any} resultText={any ? `${plural(shown.length, "order", "orders")} of ${orders.length}` : plural(orders.length, "order", "orders")} />
          {shown.length ? (
            <ul className="ord-list" aria-label="Orders">
              {shown.map((order) => (
                <li key={order.id}>
                  <OrderRow order={order} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={<Search className="h-6 w-6" strokeWidth={1.75} />}
              title="No orders match"
              description="Try another reference or item, or clear the filters."
              action={
                <button type="button" className="btn btn--outline btn--sm" onClick={() => update(NO_FILTERS)}>
                  Clear filters
                </button>
              }
            />
          )}
        </>
      ) : (
        <EmptyState
          icon={<Receipt className="h-6 w-6" strokeWidth={1.75} />}
          title="No orders yet"
          description="Products and courses you buy would be listed here, each with a receipt. Demo checkouts aren’t orders, so they never appear here."
          action={
            <>
              <Link href={routes.products()} className="btn btn--outline btn--sm">
                Browse products
              </Link>
              <Link href={routes.learnPro()} className="btn btn--neutral btn--sm">
                Your {STUDENT_PLAN}
              </Link>
            </>
          }
        />
      )}
      <LastDemoCheckout />
      <SampleFootnote>
        {process.env.PC_FIXTURES === "1"
          ? "Sample orders for this prototype: nothing was bought or charged, and an order never grants, extends or removes access."
          : "Payments aren’t connected yet, so no order can be placed and nothing is charged."}
      </SampleFootnote>
    </div>
  );
}

function OrderRow({ order }: { order: OrderView }) {
  return (
    <Link className="ord-row" href={routes.learnOrder(order.id)}>
      <span className="ord-row__main">
        <span className="ord-row__top">
          <span className="ord-row__ref">{order.reference}</span>
          <span className="ord-row__date">{formatDay(order.placedOn)}</span>
        </span>
        <span className="ord-row__title">{order.summary}</span>
        <span className="ord-row__meta">
          {order.kinds.map((kind) => KIND_LABELS[kind]).join(" · ")}
          {" · "}
          {plural(order.lines.reduce((sum, line) => sum + line.quantity, 0), "item", "items")}
        </span>
        <span className="ord-row__tags">
          {/* Every sample order is completed: the list shows only what differs, its access (1B.11G). */}
          <span className={LINE_ACCESS_TAGS[order.access]}>{LINE_ACCESS_LABELS[order.access]}</span>
        </span>
      </span>
      <span className="ord-row__end">
        <span className="ord-row__total pc-tabular">
          <OrderAmount order={order} />
        </span>
        <span className="ord-row__view">
          View details<span className="sr-only"> of order {order.reference}</span>
          <ChevronRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
        </span>
      </span>
    </Link>
  );
}

function OrderTools({
  filters,
  onChange,
  choices,
  any,
  resultText,
}: {
  filters: OrderFilters;
  onChange: (next: OrderFilters) => void;
  choices: ReturnType<typeof filterChoices>;
  any: boolean;
  resultText: string;
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="ord-tools">
      <form role="search" className="ord-tools__search" onSubmit={(event) => event.preventDefault()}>
        <label htmlFor={inputId} className="sr-only">
          Search orders
        </label>
        <div className="field ord-field">
          <Search width={18} height={18} strokeWidth={2} aria-hidden="true" />
          <input
            ref={inputRef}
            id={inputId}
            type="search"
            value={filters.q}
            placeholder="Order reference or item"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
            maxLength={80}
            onChange={(event) => onChange({ ...filters, q: event.target.value })}
          />
          {filters.q ? (
            <button
              type="button"
              className="gx__clear"
              aria-label="Clear search"
              onClick={() => {
                onChange({ ...filters, q: "" });
                inputRef.current?.focus();
              }}
            >
              <X width={18} height={18} strokeWidth={2} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </form>
      <div className="ord-tools__selects" role="group" aria-label="Filters">
        {choices.types.length > 1 ? (
          <FacetSelect
            label="Type"
            allLabel="All types"
            value={filters.type ?? undefined}
            options={choices.types.map((kind) => ({ value: kind, label: KIND_LABELS[kind] }))}
            onChange={(value) => onChange({ ...filters, type: (value as OrderFilters["type"]) ?? null })}
          />
        ) : null}
        {choices.years.length > 1 ? (
          <FacetSelect
            label="Year"
            allLabel="Any year"
            value={filters.year ?? undefined}
            options={choices.years.map((year) => ({ value: year, label: year }))}
            onChange={(value) => onChange({ ...filters, year: value ?? null })}
          />
        ) : null}
        {choices.statuses.length > 1 ? (
          <FacetSelect
            label="Access"
            allLabel="Any access"
            value={filters.status ?? undefined}
            options={choices.statuses.map((status) => ({ value: status, label: LINE_ACCESS_LABELS[status] }))}
            onChange={(value) => onChange({ ...filters, status: (value as OrderFilters["status"]) ?? null })}
          />
        ) : null}
      </div>
      <div className="ord-tools__status">
        <p className="ord-count" role="status">
          {resultText}
        </p>
        {any ? (
          <button type="button" className="mlib-clear" onClick={() => onChange(NO_FILTERS)}>
            Clear filters
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** The tab's last demo checkout, apart from the history: not an order, no receipt, nothing granted. */
function LastDemoCheckout() {
  const demo = useDemoOrder();
  const hydrated = useHydrated();
  if (!hydrated || !demo) return null;
  // A Student Plan demo (fixture environment only) has one plan; a cart demo has its lines.
  const plan = isPlanOrder(demo) ? demo.plan : null;
  const count = isPlanOrder(demo) ? 1 : demo.items.length;
  const total = isPlanOrder(demo) ? demo.plan.total : demo.total;
  return (
    <SettingsGroup
      id="ord-demo"
      title="Your last demo checkout"
      tag={<span className="tag tag--amber">Demo · not an order</span>}
      lede="A demo checkout isn’t an order: it isn’t added to this history, has no receipt and gives you nothing."
    >
      <Rows>
        <Row
          label="Demo reference"
          mono
          value={demo.ref}
          note={
            <>
              {formatDay(demo.date)} · {plan ? `${plan.planName} plan${plan.subjects ? ` for ${plan.subjects.length} subjects` : ""}, ${plan.boardCode} ${plan.levelName}` : plural(count, "item", "items")} · demo total{" "}
              <Amount minor={total} />
            </>
          }
          href={routes.checkoutConfirmation()}
        />
      </Rows>
    </SettingsGroup>
  );
}
