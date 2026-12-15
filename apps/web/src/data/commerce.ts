import { PRICING_CURRENCY } from "./pricing";

/*
 * Prototype commerce settings (Phase 1A.7; US dollars since Phase 1A.QA Batch 5, 15 Dec 2026): sample
 * amounts, cart rules and the one money formatter for the cart, the demo checkout, the confirmation,
 * product pages, orders and receipts. EVERYTHING HERE IS SYNTHETIC and reversible.
 *
 * Prices are in US dollars (owner, Batch 5). Not decided (docs/PRODUCT.md): every product, course,
 * printed-copy and Predicted Papers add-on price, taxes, discounts, course access length, refunds,
 * physical products and their fulfilment. So every amount shown here is a sample in US dollars,
 * labelled "Sample" on screen and "sample price" to screen readers; only the Student Plan prices are
 * confirmed (data/student-plans.ts). There is no tax, discount or conversion logic, and nothing is
 * ever charged.
 */

/** The commerce currency (owner, Batch 5): the Student Plans' currency too. */
export const COMMERCE_CURRENCY = PRICING_CURRENCY;

/**
 * The ISO test currency the prototype used before Batch 5. Read only: a cart, demo order or sample
 * snapshot saved with it in this tab is shown in US dollars with the same amount (no conversion).
 */
export const LEGACY_SAMPLE_CURRENCY = "XTS";

/**
 * No product, course or printed-copy price is confirmed, so every commerce amount is a sample (the
 * fixture environment is the only place one exists). When confirmed prices arrive, they must say so
 * per price instead of this flag.
 */
export const COMMERCE_AMOUNTS_ARE_SAMPLES = true;

/** Flat sample amounts in minor units. Every pack and every course shows the same amount on purpose,
 *  so no amount reads as a decided price. The cart uses the course and printed-copy amounts only in
 *  the fixture environment (lib/cart-lines.ts, Batch 4B D2): an ordinary build shows none. */
export const SAMPLE_AMOUNTS = {
  pack: 1000,
  printedCopy: 1000,
  course: 2500,
} as const;

/**
 * Cart rules for prototype states, not business decisions. Each is a reversible default the owner
 * can change; the UI reads them from here.
 */
export const CART_RULES = {
  /** Digital packs, courses and Pro are one line each: adding again updates that line, never a copy. */
  digitalQuantity: 1,
  /** Printed copies (only from the cart's prototype scenario) may have a quantity, up to this. */
  maxPrintedQuantity: 5,
  /** One Pro line at a time: choosing another session package replaces it. */
  singleProLine: true,
  /** Items the demo account "already owns" stay in the cart with a notice and block the demo order. */
  ownedItems: "block-checkout" as "block-checkout" | "warn-only",
  /** Lines kept at most (storage guard). */
  maxLines: 50,
} as const;

/** A currency code as shown now: the legacy test currency reads as US dollars (same amount). */
export function currentCurrency(code: string): string {
  return code === LEGACY_SAMPLE_CURRENCY ? COMMERCE_CURRENCY : code;
}

const USD = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** "$10.00" from 1000 cents: every cart, checkout, order and receipt amount, always with cents. */
export function formatUsd(minor: number): string {
  return USD.format(minor / 100);
}

/** "10 US dollars", "11 US dollars and 50 cents": what screen readers say, naming the currency. */
export function spokenUsd(minor: number): string {
  const whole = Math.floor(Math.abs(minor) / 100);
  const cents = Math.abs(minor) % 100;
  const centsText = `${cents} cent${cents === 1 ? "" : "s"}`;
  if (whole === 0 && cents) return `${cents} US cent${cents === 1 ? "" : "s"}`;
  const dollars = `${whole.toLocaleString("en-US")} US dollar${whole === 1 ? "" : "s"}`;
  return cents ? `${dollars} and ${centsText}` : dollars;
}

/** Spoken form of a sample amount: "10 US dollars, sample price". */
export function spokenSampleAmount(minor: number): string {
  return `${spokenUsd(minor)}, sample price`;
}

/**
 * A price in minor units of its currency: "$11.50" in US dollars (and for the legacy test currency),
 * the currency's own symbol otherwise. The one formatter for product, cart and order prices.
 */
export function formatMoney(money: { readonly amount: number; readonly currency: string }): string {
  const currency = currentCurrency(money.currency);
  if (currency === COMMERCE_CURRENCY) return formatUsd(money.amount);
  return new Intl.NumberFormat("en-US", { style: "currency", currency, currencyDisplay: "narrowSymbol" }).format(money.amount / 100);
}

/** Spoken form of `formatMoney`: "11 US dollars and 50 cents, sample price". */
export function spokenMoney(money: { readonly amount: number; readonly currency: string }): string {
  if (currentCurrency(money.currency) !== COMMERCE_CURRENCY) return formatMoney(money);
  return COMMERCE_AMOUNTS_ARE_SAMPLES ? spokenSampleAmount(money.amount) : spokenUsd(money.amount);
}

/** Example-only email domains (RFC 2606 / 6761): the demo forms accept nothing else. */
const EXAMPLE_DOMAIN = /@(example\.(com|org|net)|[a-z0-9-]+\.(test|example))$/i;

export function isDemoEmail(value: string): boolean {
  const email = value.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && EXAMPLE_DOMAIN.test(email) && email.length <= 120;
}

export function isEmailShaped(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

/** Error text for an email field in a demo form, or null when it is acceptable. */
export function demoEmailError(value: string): string | null {
  if (!value.trim()) return "Enter an email address.";
  if (!isEmailShaped(value)) return "Enter an email address in the format name@example.com.";
  if (!isDemoEmail(value)) return "This demo only accepts example addresses, such as student@example.com. Please don't use a real email.";
  return null;
}

/** The demo's minimum password length; the real rule is not decided. */
export const DEMO_PASSWORD_MIN = 8;
