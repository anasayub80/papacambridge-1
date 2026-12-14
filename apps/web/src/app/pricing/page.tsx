import { FreeResourcesCard } from "@/components/pricing/free-resources-card";
import { PlanConfigurator } from "@/components/pricing/plan-configurator";
import { PricingFaq } from "@/components/pricing/pricing-faq";
import { listNames, STUDENT_PLANS } from "@/data/pricing";
import { STUDENT_PLAN_TIERS } from "@/data/student-plans";
import type { Metadata } from "next";
import { Suspense } from "react";
import "./pricing.css";

const NAMES = listNames(STUDENT_PLAN_TIERS.map((tier) => tier.name));

export const metadata: Metadata = {
  title: "Pricing",
  description: `${STUDENT_PLANS} for your exam board and level: ${NAMES}, each a one-time payment with no automatic renewal, with Predicted Papers as an add-on or, with Ultra, included.`,
};

/*
 * The plans page (owner brief, 14 Dec 2026): level-based Go, Plus, Pro and Ultra, chosen in order,
 * board (the header's) → level → plan → Predicted Papers → purchase summary. The page keeps the
 * reference pricing page's hero, free-resources card, plan cards and questions band; the old
 * three-plan feature showcase, benefits and comparison table are retired with Basic, Pro and Premium
 * because no plan's inclusions are confirmed. Every figure comes from `data/student-plans.ts`.
 * UI only: nothing can be bought.
 */
export default function PricingPage() {
  return (
    <div className="prc">
      <section className="prc-hero" aria-labelledby="prc-heading">
        <div className="wrap">
          <h1 id="prc-heading" className="prc-hero__title">
            Get more out of <span className="prc-accent">every subject</span>
          </h1>
          <p className="prc-hero__sub">
            {NAMES}: {STUDENT_PLANS} for your level, each a one-time payment.
          </p>
          <FreeResourcesCard />

          <section className="prc-hero__plans" id="plans" aria-label={STUDENT_PLANS}>
            <Suspense fallback={<div className="pcfg pcfg--pending" aria-hidden="true" />}>
              <PlanConfigurator />
            </Suspense>
          </section>
        </div>
      </section>

      <PricingFaq />
    </div>
  );
}
