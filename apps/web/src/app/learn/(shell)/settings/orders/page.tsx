import { OrderHistory } from "@/components/account/orders";
import { ContentSkeleton } from "@/components/learner/session-gate";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Orders and receipts" };

/** Order history (Phase 1B.10C): its search and filters are kept in the URL. */
export default function OrdersPage() {
  return (
    <Suspense fallback={<ContentSkeleton label="Loading your orders" />}>
      <OrderHistory />
    </Suspense>
  );
}
