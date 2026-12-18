import type { FreeLimit, FreeMeterId } from "./free-limits";

/*
 * Sample free limits: made up for review, not approved.
 *
 * Loaded only with PC_FIXTURES=1 (`freeLimit` reads them behind the literal check), so reviewers can
 * reach every free-access state on the sample subjects: within the limit, the limit reached, a
 * bought product that lifts it. The numbers are small on purpose and decide nothing. A default
 * build drops this module (`pnpm check:fixtures-bundle`).
 */
export const FREE_LIMIT_FIXTURE_MARKER = "Sample limit for review, not approved";

export const SAMPLE_FREE_LIMITS: Readonly<Record<FreeMeterId, FreeLimit | null>> = {
  "past-papers": { items: 3, per: "subject", resets: null, sample: FREE_LIMIT_FIXTURE_MARKER },
  // Nothing of Yearly or Topical Solved Past Papers is free in the prototype, so there is nothing to limit.
  "yearly-solved-papers": null,
  "topical-solved-papers": null,
  "topical-papers": { items: 2, per: "subject", resets: null, sample: FREE_LIMIT_FIXTURE_MARKER },
};
