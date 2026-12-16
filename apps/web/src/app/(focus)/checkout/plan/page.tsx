import { CheckoutFlow } from "@/components/checkout/checkout-flow";
import { PRICING_PATH } from "@/data/pricing";
import { planAddonOffer } from "@/lib/plan-addons";
import { planCheckoutFromParams, planCheckoutHref, planReviewHref } from "@/lib/plan-checkout";
import { EmptyState } from "@papacambridge/ui";
import { Receipt } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

export const metadata: Metadata = {
  title: "Demo checkout: Student Plan",
  description: "Prototype checkout for a Student Plan. No payment is taken and no plan is activated.",
  robots: { index: false, follow: false },
};

/**
 * The Student Plan demo checkout (Phase 1A.QA Batch 5). FIXTURE ENVIRONMENT ONLY: an ordinary build
 * has no such page (404), and its plans page keeps "can't be bought online yet". The choice comes
 * from the URL and is priced by `planQuote` (lib/plan-checkout.ts); nothing is charged or activated.
 */
export default async function PlanCheckoutPage({ searchParams }: PageProps<"/checkout/plan">) {
  if (process.env.PC_FIXTURES !== "1") notFound();
  const params = await searchParams;
  const read = (key: string) => {
    const value = params[key];
    return typeof value === "string" ? value : null;
  };
  // One order may hold the plan for several subjects (owner brief "Multi-Subject Student Plans", 16 Dec 2026).
  const result = planCheckoutFromParams({ get: read }, planAddonOffer, { multiSubject: true });
  if (!result.ok) {
    return (
      <div className="wrap fs__page">
        <div className="cko-empty">
          <h1 className="cko__h1">Checkout</h1>
          <EmptyState
            icon={<Receipt className="h-6 w-6" strokeWidth={1.75} />}
            title="No plan to check out"
            description={`${result.reason} Your choice is made on the plans page.`}
            action={
              <Link href={PRICING_PATH} className="btn btn--outline btn--sm">
                See Student Plans
              </Link>
            }
          />
        </div>
      </div>
    );
  }
  const { snapshot, selection, more } = result;
  const choice = { board: snapshot.board, level: snapshot.level, plan: snapshot.planId, selection, more };
  return (
    <div className="wrap fs__page">
      <CheckoutFlow plan={{ snapshot, changeHref: planReviewHref(snapshot, selection, more), here: planCheckoutHref(choice) }} />
    </div>
  );
}
