import { BenefitLinksProvider } from "@/components/pricing/benefit-links";
import { PlanComparisonTable } from "@/components/pricing/plan-comparison";
import { PLAN_HERO_ID, PlanConfigurator, PlanHeroTitle, PlanTitleWords } from "@/components/pricing/plan-configurator";
import { PricingFaq } from "@/components/pricing/pricing-faq";
import { benefitPageLinks } from "@/data/features/registry";
import { planComparison } from "@/data/plan-comparison";
import { listNames, STUDENT_PLANS } from "@/data/pricing";
import { STUDENT_PLAN_TIERS } from "@/data/student-plans";
import type { Metadata } from "next";
import { Suspense } from "react";
// The shop's options control (`.cfg`) in step 2's products.
import "../products/store.css";
import "./pricing.css";

const NAMES = listNames(STUDENT_PLAN_TIERS.map((tier) => tier.name));

export const metadata: Metadata = {
  title: "Pricing",
  // Every plan is a one-time payment (owner, 16 Dec 2026).
  description: `${STUDENT_PLANS} for one subject at your exam board and level: ${NAMES}, each a one-time payment with no automatic renewal. Choose a plan, set it up for your subject, then add any optional add-ons.`,
};

/*
 * The plans page (owner briefs, 14 Dec 2026): the hero (its title names the level, "IGCSE plans"), then on a pale band the three-step journey,
 * 1 Student Plan (board and level from the header, then Go, Plus, Pro and Ultra) → 2 Add-ons (Predicted
 * Paper variants only, owner 15 Dec 2026, beside a live preview of the plan and its price) → 3 Review &
 * checkout, then "Compare Student Plans" (owner brief, 15 Dec 2026), then the questions band (the owner
 * removed the free-resources card, 14 Dec 2026). Every figure and benefit comes from
 * `data/student-plans.ts`. The comparison is worked out here, on the server, so it is in the page's HTML.
 * UI only: nothing can be bought.
 */
export default function PricingPage() {
  const comparison = planComparison();
  return (
    // Each benefit's name opens its feature landing page (feature landing pages brief, Phase 6).
    <BenefitLinksProvider links={benefitPageLinks()}>
      <div className="prc">
        <section className="prc-hero" aria-labelledby={PLAN_HERO_ID}>
          <div className="wrap">
            {/* Names the level the plans below are for (owner, 15 Dec 2026): "Both AS & A Level plans". */}
            <h1 id={PLAN_HERO_ID} className="prc-hero__title" tabIndex={-1}>
              <Suspense fallback={<PlanTitleWords />}>
                <PlanHeroTitle />
              </Suspense>
            </h1>
            <p className="prc-hero__sub">Choose the Student Plan that is right for your exams: {NAMES}.</p>
          </div>
        </section>
        <section className="spc-band prc-hero__plans" id="plans" aria-label={STUDENT_PLANS}>
          <div className="wrap">
            {/* The board is only known in the browser, so the server sends a placeholder where the plans go. The
                plans keep one screen of height in every state, like the shop, courses and search (QA-11), so the
                comparison below starts under the fold and never moves into or out of view when the plans replace
                the placeholder (QA-42). A plain element: a board-reading wrapper here makes React hydrate the
                plans with the browser's board and fail to match the server's placeholder. */}
            <div className="spc-plans-view">
              <Suspense fallback={<div className="pcfg pcfg--pending" aria-hidden="true" />}>
                <PlanConfigurator />
              </Suspense>
            </div>
          </div>
        </section>
        {/* The comparison sits on the page's own background, like the other sections, not on the plans band (owner, 15 Dec 2026). */}
        <div className="spc-cmp-band">
          <div className="wrap">
            <PlanComparisonTable comparison={comparison} />
          </div>
        </div>

        <PricingFaq />
      </div>
    </BenefitLinksProvider>
  );
}
