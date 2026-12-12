import { PrototypeNote } from "@/components/discovery/page-intro";
import { PlanCards } from "@/components/pricing/plan-cards";
import { PlanCompare } from "@/components/pricing/plan-compare";
import { PlanHighlights } from "@/components/pricing/plan-highlights";
import {
  PRICING_OPEN_QUESTIONS,
  PRICING_TIERS,
  priceLabel,
  pricingCurrency,
  sharedAccessDay,
} from "@/data/pricing";
import { CalendarCheck, CircleHelp } from "lucide-react";
import type { Metadata } from "next";
import "./pricing.css";

/** "Basic, Pro and Premium", or the given parts joined the same way. */
function list(parts: readonly string[]): string {
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : (parts[0] ?? "");
}

const ACCESS_DAY = sharedAccessDay();

export const metadata: Metadata = {
  title: "Pricing",
  description: `${list(PRICING_TIERS.map((tier) => `${tier.name} ${priceLabel(tier.price)}`))}, each a one-time payment. Every plan includes all 7 subjects${
    ACCESS_DAY ? `, with full access until ${ACCESS_DAY}` : ""
  }.`,
};

/*
 * The pricing page (owner, 12 Dec 2026): the reference pricing page's layout (centred headline, plans
 * bar, plan cards, benefit tabs, comparison table) with PapaCambridge's tokens. UI only: nothing can
 * be bought, and the existing /pro page, cart and checkout are unchanged. Every fact comes from
 * `data/pricing.ts`.
 */
export default function PricingPage() {
  const currency = pricingCurrency();
  return (
    <div className="prc">
      <section className="prc-hero" aria-labelledby="prc-heading">
        <div className="wrap">
          <p className="eyebrow prc-hero__eyebrow">Pricing</p>
          <h1 id="prc-heading" className="prc-hero__title">
            Every subject, <span className="prc-accent">one plan</span>
          </h1>
          <p className="prc-hero__sub">
            {list(PRICING_TIERS.map((tier) => tier.name))} each include all 7 subjects
            {ACCESS_DAY ? (
              <>
                , with full access until <span className="prc-nowrap">{ACCESS_DAY}</span>
              </>
            ) : null}
            . Choose how much past-paper practice you want with them.
          </p>

          <section className="prc-hero__plans" id="plans" aria-labelledby="prc-plans-heading">
            <h2 id="prc-plans-heading" className="sr-only">
              Plans
            </h2>
            <div className="prc-plans__bar">
              <p className="prc-plans__note">
                <span className="prc-live" aria-hidden="true" />
                All 7 subjects included in every plan
              </p>
              {ACCESS_DAY ? (
                <p className="prc-plans__note">
                  <CalendarCheck width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
                  Full access until {ACCESS_DAY}
                </p>
              ) : null}
              {currency ? <p className="prc-plans__note prc-plans__region">Prices in {currency}</p> : null}
            </div>
            <PlanCards />
            <p className="prc-plans__foot">Nothing can be bought on this page yet. Taxes and checkout are not decided.</p>
          </section>
        </div>
      </section>

      <div className="wrap">
        <section className="prc-sec" aria-labelledby="prc-adds-heading">
          <h2 id="prc-adds-heading" className="prc-sec__title">
            What each plan <span className="prc-accent">adds</span>
          </h2>
          <p className="prc-sec__sub">Each plan includes everything in the one before it.</p>
          <PlanHighlights />
        </section>

        <section className="prc-sec" id="compare" aria-labelledby="prc-compare-heading">
          <h2 id="prc-compare-heading" className="prc-sec__title">
            Compare every plan
          </h2>
          <PlanCompare />
        </section>

        <section className="prc-sec prc-open" aria-labelledby="prc-open-heading">
          <h2 id="prc-open-heading" className="prc-open__title">
            Not decided yet
          </h2>
          <ul>
            {PRICING_OPEN_QUESTIONS.map((line) => (
              <li key={line}>
                <CircleHelp width={20} height={20} strokeWidth={1.8} aria-hidden="true" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="wrap prc-foot">
        <PrototypeNote>
          Prototype: prices, the access date and what each plan includes are final; plan descriptions are drafts, and
          no plan can be bought yet. Today&rsquo;s Pro pass and its rules are unchanged.
        </PrototypeNote>
      </div>
    </div>
  );
}
