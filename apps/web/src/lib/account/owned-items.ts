"use client";

import { OWNED_COURSES, OWNED_PRODUCTS, type OwnedStatus } from "@/data/library-fixtures";
import type { EntitlementState, ProductEntitlement } from "@/lib/access/ai-marking-access";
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
  const purchases = useSamplePurchases();
  return useMemo(() => (purchases ? [...new Set([...scenario, ...SAMPLE_OWNED_IDS])] : scenario), [purchases, scenario]);
}

/** Whether this tab's signed-in demo account holds My Library's sample purchases (PC_FIXTURES only). */
function useSamplePurchases(): boolean {
  const account = useDemoAccount();
  const fixtures = useTabStore(learnerFixturesStore, parseFixtures);
  const identities = useTabStore(demoIdentitiesStore, parseIdentities);
  const signedIn = isSignedIn(account);
  const sample = process.env.PC_FIXTURES === "1" && signedIn && account !== null && resolveOwner(account.email, identities) === SAMPLE_OWNER;
  return signedIn && (fixtures.activity ?? (sample ? "sample" : "none")) === "sample";
}

const ENTITLEMENT_OF: Readonly<Record<OwnedStatus, EntitlementState>> = {
  available: "active",
  expired: "expired",
  // What happens to a withdrawn product's access is not decided: it opens nothing (fails closed).
  withdrawn: "revoked",
};

/**
 * My Library's sample purchases as the entitlement records AI marking reads (owner brief §4, 14 Dec
 * 2026): each study pack, its state and, for packs that hold whole papers, the papers it covers.
 */
export const SAMPLE_ENTITLEMENTS: readonly ProductEntitlement[] = OWNED_PRODUCTS.flatMap((item) =>
  item.type
    ? [{ productSlug: item.productSlug, title: item.title, type: item.type, subjectKey: item.subjectKey, coverage: item.paperCoverage ?? null, state: ENTITLEMENT_OF[item.status] }]
    : [],
);

const NO_ENTITLEMENTS: readonly ProductEntitlement[] = [];

/**
 * The signed-in student's product entitlements: My Library's sample purchases for the sample
 * student (PC_FIXTURES only). Nobody else holds any in the prototype: real ones come from orders
 * on the server. The cart's "already owned" scenario names products, not what they cover, so it
 * opens no AI marking.
 */
export function useProductEntitlements(): readonly ProductEntitlement[] {
  return useSamplePurchases() ? SAMPLE_ENTITLEMENTS : NO_ENTITLEMENTS;
}
