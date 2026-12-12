import {
  accessDay,
  accessLabel,
  featuresAddedBy,
  groupedFeatures,
  PRICING_AVAILABILITY,
  PRICING_COVERAGE,
  PRICING_PAYMENT,
  PRICING_TIERS,
  priceLabel,
  pricingCurrency,
  sharedAccessDay,
  TIER_ORDER,
  tierById,
  tierRank,
  type PricingFeature,
  type PricingTier,
} from "@/data/pricing";
import { CalendarCheck, Check, CircleDollarSign, Sparkle } from "lucide-react";
import Link from "next/link";
import { Fragment, type CSSProperties } from "react";

/*
 * The plans bar, the plan cards and the line under them, adapted from the reference pricing page's
 * plan cards (same anatomy, sizes and spacing; PapaCambridge tokens only). Each card: eyebrow, name,
 * description, the price with how it is paid, a spec line, the action, "Included in every plan" with
 * the feature groups every plan shares, then what each higher plan adds. Every card spans the same grid
 * rows (subgrid), so prices, buttons and feature groups line up across the cards. All text and values
 * come from `data/pricing.ts`.
 */

/** The reference's dashed circle with a tick: marks a feature section's heading. */
function CircleCheck() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" className="prc-card__circle">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.6" strokeDasharray="3 2.2" />
      <path d="M8 12.3l2.7 2.7L16 9.6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function FeatureList({ features }: { features: readonly PricingFeature[] }) {
  return (
    <ul>
      {features.map((feature) => (
        <li key={feature.id}>
          <Check width={18} height={18} strokeWidth={2.2} aria-hidden="true" />
          <span>
            <b>{feature.label}</b>
            {feature.qualifier ? `, ${feature.qualifier}` : null}
          </span>
        </li>
      ))}
    </ul>
  );
}

const BASE_TIER = TIER_ORDER[0]!;
/** The groups every plan shares: one grid row each on every card. */
const CORE_GROUPS = groupedFeatures((feature) => feature.from === BASE_TIER);
/** Eyebrow, name, description, price box, spec, button, base heading, core groups, extras. */
const CARD_ROWS = 7 + CORE_GROUPS.length + 1;

/** "One-time payment · no automatic renewal", each half kept whole so a narrow card wraps at the dot. */
function PaymentLine() {
  return (
    <span>
      {PRICING_PAYMENT.split(" · ").map((part, index, parts) => (
        <Fragment key={part}>
          {index > 0 ? " " : null}
          <span className="prc-nowrap">
            {part}
            {index < parts.length - 1 ? " ·" : null}
          </span>
        </Fragment>
      ))}
    </span>
  );
}

function PlanCard({ tier, delay }: { tier: PricingTier; delay: string }) {
  const nameId = `prc-plan-${tier.id}`;
  // Higher plans list what each plan above Basic adds, up to their own.
  const extras = TIER_ORDER.filter((id) => id !== BASE_TIER && tierRank(id) <= tierRank(tier.id)).map((id) => ({
    tier: tierById(id),
    features: featuresAddedBy(id),
  }));
  const day = accessDay(tier);
  return (
    <article
      id={`plan-${tier.id}`}
      className={`prc-card reveal${delay}`}
      data-featured={tier.featured ? "" : undefined}
      aria-labelledby={nameId}
      style={{ "--prc-rows": CARD_ROWS } as CSSProperties}
    >
      <p className="prc-card__eyebrow">{tier.eyebrow}</p>
      <h3 id={nameId} className="prc-card__name">
        {tier.name}
        {tier.badge ? <span className="prc-card__badge">{tier.badge}</span> : null}
      </h3>
      <p className="prc-card__desc">{tier.description}</p>
      <div className="prc-card__pricebox">
        <p className="prc-card__price" data-unset={tier.price.amount === null ? "" : undefined}>
          <span className="prc-card__amount">{priceLabel(tier.price)}</span>
          {tier.price.amount !== null ? <span className="prc-card__per">one-time</span> : null}
        </p>
        <p className="prc-card__billed">
          <PaymentLine />
        </p>
      </div>
      <p className="prc-card__spec">
        {PRICING_COVERAGE} ·{" "}
        {day ? (
          <span className="prc-nowrap prc-card__period">Access until {day}</span>
        ) : (
          <span className="prc-card__period">{accessLabel(tier)}</span>
        )}
      </p>
      {tier.ctaHref ? (
        <Link className={`prc-btn${tier.featured ? "" : " prc-btn--outline"}`} href={tier.ctaHref}>
          Choose {tier.name}
        </Link>
      ) : (
        <button type="button" className="prc-btn prc-btn--off" disabled>
          Not on sale yet
        </button>
      )}
      <p className="prc-card__base">
        <CircleCheck />
        Included in every plan
      </p>
      {CORE_GROUPS.map(({ group, features }) => (
        <div className="prc-card__group" key={group.id}>
          <p className="prc-card__gtitle">
            <Sparkle width={18} height={18} strokeWidth={1.9} fill="currentColor" aria-hidden="true" />
            {group.title}
          </p>
          <FeatureList features={features} />
        </div>
      ))}
      {extras.length ? (
        <div className="prc-card__extras">
          {extras.map(({ tier: from, features }) => (
            <div className="prc-card__extra" key={from.id}>
              <p className="prc-card__base">
                <CircleCheck />
                Added in {from.name}
              </p>
              <FeatureList features={features} />
            </div>
          ))}
        </div>
      ) : (
        <div aria-hidden="true" />
      )}
    </article>
  );
}

/**
 * The plans bar (in the reference's three places: a note, the centre control, the currency), the
 * cards and the line under them. Plans are one-time passes, so the centre shows the access date where
 * the reference has its billing-period switch.
 */
export function PlanCards({ tiers = PRICING_TIERS }: { tiers?: readonly PricingTier[] }) {
  const currency = pricingCurrency(tiers);
  const day = sharedAccessDay(tiers);
  return (
    <>
      <div className="prc-plans__bar">
        <p className="prc-plans__note">
          <span className="prc-live" aria-hidden="true" />
          {PRICING_COVERAGE}
        </p>
        {day ? (
          <p className="prc-plans__access">
            <CalendarCheck width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
            Access until {day}
          </p>
        ) : null}
        {currency ? (
          <p className="prc-plans__region">
            <CircleDollarSign width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
            Prices in {currency}
          </p>
        ) : null}
      </div>

      <div className="prc-plans" data-count={tiers.length}>
        {tiers.map((tier, index) => (
          <PlanCard key={tier.id} tier={tier} delay={index % 3 === 1 ? " d1" : index % 3 === 2 ? " d2" : ""} />
        ))}
      </div>
      <p className="prc-plans__foot">
        {currency ? `All prices are in ${currency}. ` : null}
        Every plan is a one-time payment{day ? ` with full access until ${day}` : null} and no automatic renewal.{" "}
        {tiers.some((tier) => tier.ctaHref) ? null : PRICING_AVAILABILITY}
      </p>
    </>
  );
}
