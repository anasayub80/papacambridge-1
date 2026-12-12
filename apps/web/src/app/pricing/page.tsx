import { FeatureShowcase } from "@/components/pricing/feature-showcase";
import { FreeResourcesCard } from "@/components/pricing/free-resources-card";
import { PlanBenefits } from "@/components/pricing/plan-benefits";
import { PlanCards } from "@/components/pricing/plan-cards";
import { PlanCompare } from "@/components/pricing/plan-compare";
import { PricingFaq } from "@/components/pricing/pricing-faq";
import {
  listNames,
  planHref,
  PRICING_COVERAGE,
  PRICING_TIERS,
  priceLabel,
  sharedAccessDay,
  startingPrice,
} from "@/data/pricing";
import { ArrowRight, ChevronRight, ClipboardList, FileStack, NotebookText, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import "./pricing.css";

const ACCESS_DAY = sharedAccessDay();
const FROM = startingPrice();

export const metadata: Metadata = {
  title: "Pricing",
  description: `${listNames(PRICING_TIERS.map((tier) => `${tier.name} ${priceLabel(tier.price)}`))}, each a one-time payment. Every plan includes all 7 subjects${
    ACCESS_DAY ? `, with full access until ${ACCESS_DAY}` : ""
  }.`,
};

/** One icon per plan in the closing list, for what that plan adds. */
const PLAN_ICONS: readonly LucideIcon[] = [NotebookText, FileStack, ClipboardList];

/*
 * The pricing page (owner brief, 12 Dec 2026), adapted from the reference pricing page in its order:
 * centred headline and starting price, the featured introductory card (here: free resources, not a
 * trial), the plans bar and cards, the feature showcase, the plan benefits, the comparison table, the
 * questions band and the closing call to action. Every commercial fact comes from `data/pricing.ts`.
 * UI only: nothing can be bought, and `/pro`, the cart and checkout are unchanged.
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
            {FROM ? `Starting at ${FROM}. ` : null}
            {PRICING_COVERAGE}.
          </p>
          <FreeResourcesCard />

          <section className="prc-hero__plans" id="plans" aria-labelledby="prc-plans-heading">
            <h2 id="prc-plans-heading" className="sr-only">
              Student Plans
            </h2>
            <PlanCards />
          </section>
        </div>
      </section>

      <div className="wrap">
        <FeatureShowcase />
        <PlanBenefits />

        <section className="prc-compare" id="compare" aria-labelledby="prc-compare-heading">
          <h2 id="prc-compare-heading" className="prc-sec__title">
            Compare every plan
          </h2>
          <PlanCompare />
        </section>
      </div>

      <PricingFaq />

      <section className="band prc-cta" aria-labelledby="prc-cta-heading">
        <div className="wrap">
          <div className="runs__grid reveal">
            <div className="runs__copy">
              <h2 id="prc-cta-heading">Choose your Student Plan.</h2>
              <p>Find the right preparation package for your upcoming examinations.</p>
              <div className="ph__ctas">
                <a className="btn btn--primary" href="#plans">
                  See the plans
                  <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
                </a>
                <a className="btn btn--outline" href="#compare">
                  Compare every plan
                </a>
              </div>
            </div>
            <ul className="runs__list" aria-label="Student Plans">
              {PRICING_TIERS.map((tier, index) => {
                const Icon = PLAN_ICONS[index] ?? NotebookText;
                return (
                  <li key={tier.id}>
                    <a className="runs__row" href={planHref(tier.id).replace(/^[^#]*/, "")}>
                      <Icon className="runs__ic" width={22} height={22} strokeWidth={1.8} aria-hidden="true" />
                      <span className="runs__txt">
                        <b>
                          {tier.name} <span className="prc-cta__price">{priceLabel(tier.price)}</span>
                        </b>
                        <small>{tier.description}</small>
                      </span>
                      <ChevronRight className="runs__go" width={20} height={20} strokeWidth={2} aria-hidden="true" />
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
