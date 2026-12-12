"use client";

import { OWNED_COURSES, OWNED_PRODUCTS } from "@/data/library-fixtures";
import { isSignedIn, useDemoAccount, useDemoOwned } from "@/lib/demo-state";
import { learnerFixturesStore, parseFixtures } from "@/lib/learner-fixtures";
import { demoIdentitiesStore, parseIdentities, resolveOwner, SAMPLE_OWNER } from "@/lib/owner";
import { useTabStore } from "@/lib/tab-store";
import { useMemo } from "react";

const NONE: readonly string[] = [];

/** Cart ids (catalog slugs) of the study packs and courses My Library's sample purchases hold today. */
export const SAMPLE_OWNED_IDS: readonly string[] = [
  ...OWNED_PRODUCTS.filter((item) => item.status === "available").map((item) => item.productSlug),
  ...OWNED_COURSES.map((item) => item.courseSlug),
];

/**
 * What the cart and demo checkout treat as already owned (Phase 1B.10C): the cart's own test
 * scenario, plus, for a signed-in demo account whose My Library shows the sample purchases, those
 * purchases, so the cart never offers again what the library already holds. Light on purpose: the
 * public header loads it, so it reads the tab stores directly rather than the portal's session.
 */
export function useOwnedIds(): readonly string[] {
  const reviewerScenario = useDemoOwned();
  // The cart's "already owned" scenario and the sample purchases exist only with PC_FIXTURES=1.
  const scenario = process.env.PC_FIXTURES === "1" ? reviewerScenario : NONE;
  const account = useDemoAccount();
  const fixtures = useTabStore(learnerFixturesStore, parseFixtures);
  const identities = useTabStore(demoIdentitiesStore, parseIdentities);
  const signedIn = isSignedIn(account);
  const sample = process.env.PC_FIXTURES === "1" && signedIn && account !== null && resolveOwner(account.email, identities) === SAMPLE_OWNER;
  const purchases = signedIn && (fixtures.activity ?? (sample ? "sample" : "none")) === "sample";
  return useMemo(() => (purchases ? [...new Set([...scenario, ...SAMPLE_OWNED_IDS])] : scenario), [purchases, scenario]);
}
