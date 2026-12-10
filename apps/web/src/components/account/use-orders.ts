"use client";

import { useLearner } from "@/components/learner/learner-context";
import { sampleOrderHistory, type OrderView } from "@/lib/account/orders";
import { useMemo } from "react";

/** The signed-in demo account's sample orders, newest first (see lib/account/orders.ts). */
export function useOrderHistory(): OrderView[] {
  const { owner, activity, accessState } = useLearner();
  return useMemo(() => sampleOrderHistory({ owner, samplePurchases: activity === "sample", accessState }), [owner, activity, accessState]);
}
