import { formatMoney, spokenMoney } from "@/data/commerce";
import type { Money, PriceSummary } from "@/lib/commerce/configuration";
import { PURCHASE_UNAVAILABLE } from "@/lib/commerce/availability";
import type { PurchaseSummary } from "@/lib/commerce/store-product";

/*
 * Price wording for the storefront (board-specific variations, 12 Dec 2026). "From" only when a
 * cheaper orderable variation really exists; one price for all is shown exactly; no confirmed price
 * says so. The fixtures use the XTS test currency, which reads as a test amount on purpose.
 */

export function priceText(price: PriceSummary): string {
  switch (price.kind) {
    case "from":
      return `From ${formatMoney(price.money)}`;
    case "exact":
      return formatMoney(price.money);
    default:
      return "Price not available";
  }
}

export function spokenPrice(price: PriceSummary): string {
  switch (price.kind) {
    case "from":
      return `From ${spokenMoney(price.money)}`;
    case "exact":
      return spokenMoney(price.money);
    default:
      return "Price not available";
  }
}

/** A card's or suggestion's price line: a product that can't be bought says so instead of a price (D3). */
export function purchasePriceText(purchase: PurchaseSummary): string {
  if (purchase.kind === "unavailable") return PURCHASE_UNAVAILABLE;
  return priceText(purchase.price);
}

/** Visible amount with its spoken form for screen readers. */
export function MoneyText({ money, className }: { money: Money; className?: string }) {
  return (
    <span className={className}>
      <span aria-hidden="true">{formatMoney(money)}</span>
      <span className="sr-only">{spokenMoney(money)}</span>
    </span>
  );
}

export function PriceSummaryText({ price, className }: { price: PriceSummary; className?: string }) {
  return (
    <span className={className}>
      <span aria-hidden="true">{priceText(price)}</span>
      <span className="sr-only">{spokenPrice(price)}</span>
    </span>
  );
}
