import type { BoardSlug } from "./boards";
import type { PredictedVariant } from "./student-plans";

/*
 * Synthetic test fixture: predicted-paper variants and add-on prices are made up.
 *
 * Loaded only with PC_FIXTURES=1 (`predictedVariants`), so the plans page's variant picker and price
 * calculation can be reviewed before the owner approves variant names and add-on prices. The prices
 * use the ISO 4217 test currency XTS, so they can never read as real prices or be added into the
 * plan's US-dollar price. A default build drops this module (`pnpm check:fixtures-bundle`).
 */
export const PLAN_FIXTURE_MARKER = "Synthetic test fixture: predicted-paper variants and add-on prices are made up.";

const SAMPLE = (amount: number) => ({ amount, currency: "XTS" });

/** CAIE papers run in variants 1 to 3; other boards have no sample variants. */
export function PLAN_FIXTURE_VARIANTS(board: BoardSlug, level: string): readonly PredictedVariant[] {
  if (board !== "caie" || !level) return [];
  return [
    { id: "v1", label: "Variant 1", price: SAMPLE(20), sample: PLAN_FIXTURE_MARKER },
    { id: "v2", label: "Variant 2", price: SAMPLE(20), sample: PLAN_FIXTURE_MARKER },
    { id: "v3", label: "Variant 3", price: SAMPLE(20), sample: PLAN_FIXTURE_MARKER },
  ];
}
