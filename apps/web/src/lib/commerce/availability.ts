/**
 * The one wording for anything that can't be bought yet: a product, a pairing, a course, a cart
 * suggestion (Batch 4B, owner decision D3, 15 Dec 2026). Whether a feature exists yet is worded
 * separately ("Not available yet").
 */
export const PURCHASE_UNAVAILABLE = "Not available to buy yet";

/**
 * Courses can be bought only in the fixture environment (`PC_FIXTURES=1`), at a synthetic sample
 * amount: an ordinary build has no confirmed course price (Batch 4B, owner decision D2). Kept here,
 * not in the cart's modules, so server pages can read it without loading client code.
 */
export const COURSES_ON_SALE = process.env.PC_FIXTURES === "1";
