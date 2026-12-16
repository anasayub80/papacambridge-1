"use client";

import type { GuardianPurchase } from "@/data/parent/model";
import { planCheckoutFromParams, type PlanCheckoutResult } from "@/lib/plan-checkout";
import { useEffect, useState } from "react";

/*
 * The one price calculation for the Parent / Guardian prototype's plans (1D.3C): the student's own
 * checkout parser (`planCheckoutFromParams`) over the plans page's offer (`planAddonOffer`), which
 * prices with `planQuote`. Nothing is priced here: the same choice costs the same for a parent as for
 * a student. The offer reads the shop's products, so it loads only when a page needs it, as the plans
 * page loads it.
 */

type OfferModule = typeof import("@/lib/plan-addons");

let offer: Promise<OfferModule> | null = null;
/** Once loaded, every later use starts with it, so a page never shows its skeleton twice. */
let ready: OfferModule["planAddonOffer"] | null = null;

/** The plans page's offer, once loaded (null until then). */
export function usePlanOffer(): OfferModule["planAddonOffer"] | null {
  const [loaded, setLoaded] = useState<OfferModule["planAddonOffer"] | null>(() => ready);
  useEffect(() => {
    if (loaded) return;
    let live = true;
    offer ??= import("@/lib/plan-addons");
    offer.then(
      (module) => {
        ready = module.planAddonOffer;
        if (live) setLoaded(() => module.planAddonOffer);
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [loaded]);
  return loaded;
}

/** A plan choice by the plan checkout's own keys, priced and checked as the student's checkout does. */
export function priceChoice(choice: Readonly<Record<string, string>> | URLSearchParams, resolve: OfferModule["planAddonOffer"]): PlanCheckoutResult {
  const get = (key: string) => (choice instanceof URLSearchParams ? choice.get(key) : (choice[key] ?? null));
  return planCheckoutFromParams({ get }, resolve);
}

/** A guardian's own past purchase, priced from its saved choice. */
export function pricePurchase(purchase: GuardianPurchase, resolve: OfferModule["planAddonOffer"]): PlanCheckoutResult {
  return priceChoice(purchase.choice, resolve);
}
