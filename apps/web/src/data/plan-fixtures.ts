import type { BoardSlug } from "./boards";
import type { CreditPack, PredictedVariant } from "./student-plans";

/*
 * Synthetic test fixture: predicted-paper variants and add-on prices are made up.
 *
 * Loaded only with PC_FIXTURES=1 (`predictedVariants`, `creditPacks`), so the plans page's add-on pickers and price
 * calculation can be reviewed before the owner approves variant names and add-on prices. The prices
 * are sample amounts in US dollars (Batch 5, 15 Dec 2026): the page labels each one "Sample" and a
 * total that includes one "Demo total". A default build drops this module (`pnpm check:fixtures-bundle`).
 */
export const PLAN_FIXTURE_MARKER = "Synthetic test fixture: predicted-paper variants and add-on prices are made up.";

const SAMPLE = (amount: number) => ({ amount, currency: "USD" });

/** CAIE papers run in variants 1 to 3; other boards have no sample variants. */
export function PLAN_FIXTURE_VARIANTS(board: BoardSlug, level: string): readonly PredictedVariant[] {
  if (board !== "caie" || !level) return [];
  return [
    { id: "v1", label: "Variant 1", price: SAMPLE(20), sample: PLAN_FIXTURE_MARKER },
    { id: "v2", label: "Variant 2", price: SAMPLE(20), sample: PLAN_FIXTURE_MARKER },
    { id: "v3", label: "Variant 3", price: SAMPLE(20), sample: PLAN_FIXTURE_MARKER },
  ];
}

/** Two sample AI credit options (internally "packs"), so the add-ons step and its summary can be reviewed. */
export const PLAN_FIXTURE_CREDIT_PACKS: readonly CreditPack[] = [
  { id: "c1", label: "Sample credits A", price: SAMPLE(5), sample: PLAN_FIXTURE_MARKER },
  { id: "c2", label: "Sample credits B", price: SAMPLE(15), sample: PLAN_FIXTURE_MARKER },
];
