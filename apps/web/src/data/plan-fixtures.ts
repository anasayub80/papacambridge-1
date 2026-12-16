import type { CreditPack } from "./student-plans";

/*
 * Synthetic test fixture: predicted-paper variants and add-on prices are made up.
 *
 * Loaded only with PC_FIXTURES=1 (`creditPacks`). Predicted Papers variants come from the shop's own
 * fixture options since 16 Dec 2026 (data/product-configuration-fixtures.ts), so none are listed here. The prices
 * are sample amounts in US dollars (Batch 5, 15 Dec 2026): the page labels each one "Sample" and a
 * total that includes one "Demo total". A default build drops this module (`pnpm check:fixtures-bundle`).
 */
export const PLAN_FIXTURE_MARKER = "Synthetic test fixture: predicted-paper variants and add-on prices are made up.";

const SAMPLE = (amount: number) => ({ amount, currency: "USD" });

/** Two sample AI credit options (internally "packs"), so the add-ons step and its summary can be reviewed. */
export const PLAN_FIXTURE_CREDIT_PACKS: readonly CreditPack[] = [
  { id: "c1", label: "Sample credits A", price: SAMPLE(5), sample: PLAN_FIXTURE_MARKER },
  { id: "c2", label: "Sample credits B", price: SAMPLE(15), sample: PLAN_FIXTURE_MARKER },
];
