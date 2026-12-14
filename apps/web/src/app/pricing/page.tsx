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
  description: `${STUDENT_PLANS} for your exam board and level: ${NAMES}. Go is free with an account; Plus, Pro and Ultra are one-time payments with no automatic renewal. Choose a plan, then optional add-ons.`,
};

/*
 * The plans page (owner briefs, 14 Dec 2026): the hero, then on a pale band the three-step journey,
 * 1 Student Plan (board from the header, level, then Go, Plus, Pro and Ultra) → 2 Add-ons (AI Pro pass,
 * AI credits, Predicted Paper variants, beside a live preview of the plan and its price) → 3 Review &
 * checkout, then the questions band (the owner removed the free-resources card, 14 Dec 2026). Every
 * figure and benefit comes from `data/student-plans.ts`. UI only: nothing can be bought.
 */
export default function PricingPage() {
  return (
    <div className="prc">
      <section className="prc-hero" aria-labelledby="prc-heading">
        <div className="wrap">
          <h1 id="prc-heading" className="prc-hero__title">
            Get more out of <span className="prc-accent">every subject</span>
          </h1>
          <p className="prc-hero__sub">Choose the Student Plan that is right for your exams: {NAMES}.</p>
        </div>
      </section>
      <section className="spc-band prc-hero__plans" id="plans" aria-label={STUDENT_PLANS}>
        <div className="wrap">
          <Suspense fallback={<div className="pcfg pcfg--pending" aria-hidden="true" />}>
            <PlanConfigurator />
          </Suspense>
        </div>
      </section>

      <PricingFaq />
    </div>
  );
}
