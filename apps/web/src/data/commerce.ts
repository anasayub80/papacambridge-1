/*
 * Prototype commerce settings (Phase 1A.7): sample amounts and cart rules for the cart, the demo
 * checkout and the demo confirmation. EVERYTHING HERE IS SYNTHETIC and reversible.
 *
 * Not decided (docs/PRODUCT.md §4): every price and currency, taxes, discounts, how pack options
 * affect a price, course access length, Pro session packages and their prices, refunds, physical
 * products and their fulfilment. Product, course and Pro pages keep saying "Price not set"; only the cart and
 * the demo checkout show these sample amounts, so the order summary can be reviewed. They are in
 * XTS, the ISO 4217 code reserved for testing, so no amount reads as a real price in a real
 * currency. There is no tax, discount or conversion logic, and nothing is ever charged.
 */

/** ISO 4217 "XTS": reserved for testing. Change here (and only here) if the owner prefers another label. */
export const SAMPLE_CURRENCY = "XTS";

/** Flat sample amounts in minor units. Every pack and every course shows the same amount on purpose,
 *  so no amount reads as a decided price. */
export const SAMPLE_AMOUNTS = {
  pack: 1000,
  printedCopy: 1000,
  course: 2500,
} as const;

/**
 * Sample amount per Pro session package (by package id), in minor units. Pro is never priced by
 * the month or by how long is left. Every package shows the same amount on purpose, so no package
 * reads as cheaper, dearer or discounted; a package without an entry has no amount and can't be
 * ordered in the demo. A real configured price would come from the package (`price`), not here.
 */
export const PRO_SAMPLE_AMOUNTS: Readonly<Record<string, number>> = {
  "pro-2026-06": 1500,
  "pro-2026-11": 1500,
  "pro-2027-06": 1500,
  "pro-2027-11": 1500,
  "pro-2028-06": 1500,
};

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

export function formatSampleAmount(minor: number): string {
  const value = (minor / 100).toFixed(2);
  return `${SAMPLE_CURRENCY} ${value}`;
}

/** Spoken form for screen readers: "10.00 XTS sample amount" reads better than the code first. */
export function spokenSampleAmount(minor: number): string {
  return `${(minor / 100).toFixed(2)} ${SAMPLE_CURRENCY}, sample amount`;
}

/**
 * A pack variation's price (minor units of its currency): "XTS 11.50" for the test currency the
 * fixtures use, "$12.50" style otherwise. The one formatter for product prices.
 */
export function formatMoney(money: { readonly amount: number; readonly currency: string }): string {
  if (money.currency === SAMPLE_CURRENCY) return formatSampleAmount(money.amount);
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: money.currency, currencyDisplay: "narrowSymbol" }).format(money.amount / 100);
}

/** Spoken form of `formatMoney`: "11.50 XTS, test currency". */
export function spokenMoney(money: { readonly amount: number; readonly currency: string }): string {
  return money.currency === SAMPLE_CURRENCY ? spokenSampleAmount(money.amount) : formatMoney(money);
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
